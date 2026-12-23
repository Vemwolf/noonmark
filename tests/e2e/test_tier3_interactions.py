"""Tier 3: Pairwise cross-feature interactions, persistence, and file:// parity."""

from __future__ import annotations

import math
import unittest

from conftest_helpers import BaseNoonmarkTest, angle_diff, dist


class TestTier3Interactions(BaseNoonmarkTest):
    """Cross-feature combinations driven through real user interactions."""

    def test_sun_rotation_with_simultaneous_chime_movement(self) -> None:
        s = self.new_session()
        s.click_start()
        s0 = s.snapshot()
        img0 = s.capture_canvas_image()

        s.hold_keys(["KeyE", "KeyS", "KeyD"], 0.65)
        s1 = s.snapshot()
        img1 = s.capture_canvas_image()

        self.assertGreater(
            abs(angle_diff(s1["sunAngle"], s0["sunAngle"])),
            0.25,
            "Sun should rotate while Chime moves simultaneously",
        )
        self.assertGreater(
            dist(s0["chime"]["x"], s0["chime"]["y"], s1["chime"]["x"], s1["chime"]["y"]),
            25.0,
            "Chime should move while Horizon Ring rotates simultaneously",
        )
        self.assertEqual(sum(1 for m in s1["moths"] if m["alive"]), 3)
        self.assertCanvasChanged(img0, img1, min_mean=0.4, label="simultaneous sun+chime")
        s.assert_no_errors(self)

    def test_pause_clears_held_keys_no_drift(self) -> None:
        s = self.new_session()
        s.click_start()

        s.page.keyboard.down("KeyD")
        s.page.keyboard.down("KeyE")
        s.page.wait_for_timeout(200)
        s.page.keyboard.press("KeyP")
        s.wait_for_state(lambda st: st["phase"] == "paused", timeout_s=2.0)

        # Release keys while paused.
        s.page.keyboard.up("KeyE")
        s.page.keyboard.up("KeyD")
        s.page.wait_for_timeout(150)

        s.page.locator("#btn-resume").click()
        after_resume = s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=2.0)
        s.page.wait_for_timeout(400)
        later = s.snapshot()

        self.assertLess(
            dist(
                after_resume["chime"]["x"],
                after_resume["chime"]["y"],
                later["chime"]["x"],
                later["chime"]["y"],
            ),
            4.0,
            "Chime drifted after pause/release/resume (stuck key!)",
        )
        self.assertLess(
            abs(angle_diff(later["sunAngle"], after_resume["sunAngle"])),
            0.05,
            "Sun angle drifted after pause/release/resume (stuck key!)",
        )
        s.assert_no_errors(self)

    def test_mute_persists_across_restart_and_chapter_switch(self) -> None:
        s = self.new_session()
        s.click_start()
        if not s.snapshot()["muted"]:
            s.page.locator("#btn-mute").click()
            s.wait_for_state(lambda st: st["muted"] is True, timeout_s=2.0)

        s.page.keyboard.press("KeyR")
        s.wait_for_state(lambda st: st["timeElapsed"] < 0.25, timeout_s=2.0)
        self.assertTrue(s.snapshot()["muted"], "Mute must persist across restart")

        s.select_chapter(3)
        self.assertTrue(s.snapshot()["muted"], "Mute must persist across chapter switch")

        s.page.keyboard.press("KeyM")
        s.wait_for_state(lambda st: st["muted"] is False, timeout_s=2.0)
        s.assert_no_errors(self)

    def test_chapter2_olive_shade_and_bell_exposure(self) -> None:
        s = self.new_session()
        s.click_start()
        snap0 = s.select_chapter(1)  # Ch. 2: Olive Arcade
        self.assertEqual(len(snap0["bells"]), 2)

        # b2 starts shaded under olive canopy c2 at 225 deg.
        s.page.wait_for_timeout(450)
        self.assertLess(
            s.snapshot()["bells"][1]["charge"],
            0.05,
            "Ch. 2 b2 should begin shaded beneath canopy c2",
        )

        # Rotate sun away from 225 deg to ~300 deg (5.236 rad) to expose b2 while keeping moths cool.
        s.rotate_sun_toward(math.radians(300.0), tol_rad=0.14, timeout_s=6.0)
        exposed = s.wait_for_state(
            lambda st: st["bells"][1]["charge"] > 0.2 or st["bells"][1]["lit"],
            timeout_s=5.0,
        )
        self.assertTrue(
            exposed["bells"][1]["charge"] > 0.2 or exposed["bells"][1]["lit"],
            "Rotating sun should expose Ch. 2 b2 and charge it",
        )
        s.assert_no_errors(self)

    def test_chapter6_automaton_and_mirror_interaction(self) -> None:
        s = self.new_session()
        s.click_start()
        s0 = s.select_chapter(5)  # Ch. 6: Walking Pillars
        auto0 = s0["automatons"][0]
        mirror0 = s0["mirrors"][0]
        img0 = s.capture_canvas_image()

        # Rotate sun while automatons patrol.
        s.hold_key("KeyE", 0.5)
        mx, my = s.world_to_screen(mirror0["x"], mirror0["y"])
        s.page.mouse.click(mx, my)
        s.page.wait_for_timeout(450)
        s1 = s.snapshot()

        auto1 = s1["automatons"][0]
        moved = dist(auto0["x"], auto0["y"], auto1["x"], auto1["y"])
        self.assertGreater(moved, 25.0, f"Ch. 6 automaton should patrol along track (moved={moved:.1f}px)")
        self.assertGreater(abs(angle_diff(s1["sunAngle"], s0["sunAngle"])), 0.15)
        self.assertCanvasChanged(img0, s.capture_canvas_image(), min_mean=0.4, label="Ch. 6 sun+automaton+mirror")
        s.assert_no_errors(self)

    def test_chapter7_shutter_toggle_and_seal_interaction(self) -> None:
        s = self.new_session()
        s.click_start()
        s0 = s.select_chapter(6)  # Ch. 7: Vesper Belfry
        self.assertEqual(len(s0["shutters"]), 2)
        self.assertGreaterEqual(len(s0["waxSeals"]), 1)
        self.assertTrue(s0["waxSeals"][0]["beamOnly"], "Ch. 7 wax seal must be beamOnly")

        sh0 = s0["shutters"][0]
        start_pos = sh0["pos"]

        # Click shutter s1 directly to toggle its rail track position.
        sx, sy = s.world_to_screen(sh0["x"], sh0["y"])
        s.page.mouse.click(sx, sy)
        s.page.wait_for_timeout(160)
        if abs(s.snapshot()["shutters"][0]["pos"] - start_pos) < 0.05:
            # Fallback to walking Chime within 90px of s1 and pressing Space.
            s.walk_chime_toward(sh0["x"], sh0["y"] + 40.0, tol=55.0, timeout_s=4.5)
            s.page.keyboard.press("Space")

        toggled = s.wait_for_state(
            lambda st: abs(st["shutters"][0]["pos"] - start_pos) > 0.25,
            timeout_s=3.5,
        )
        self.assertGreater(abs(toggled["shutters"][0]["pos"] - start_pos), 0.25)

        # Rotate sun while shutter slides & verify beamOnly wax seal didn't auto-melt unbounced.
        s.hold_key("KeyQ", 0.45)
        self.assertFalse(s.snapshot()["waxSeals"][0]["melted"])
        s.assert_no_errors(self)

    def test_localstorage_persistence_across_reload(self) -> None:
        s = self.new_session()
        s.click_start()
        if not s.snapshot()["muted"]:
            s.page.locator("#btn-mute").click()
            s.wait_for_state(lambda st: st["muted"] is True, timeout_s=2.0)

        saved_raw = s.page.evaluate("() => window.localStorage.getItem('noonmark_save_v1')")
        self.assertIsNotNone(saved_raw, "Expected noonmark_save_v1 key written to localStorage")

        s.page.reload(wait_until="domcontentloaded")
        s.wait_ready()
        self.assertTrue(
            s.snapshot()["muted"],
            "Muted preference must persist after full page reload",
        )
        s.assert_no_errors(self)

    def test_file_url_gameplay_parity(self) -> None:
        s = self.new_session(navigate="file")
        snap = s.click_start()
        self.assertEqual(snap["phase"], "playing")

        a0 = snap["sunAngle"]
        c0 = dict(snap["chime"])
        s.hold_key("KeyE", 0.35)
        s.hold_key("KeyS", 0.3)
        s1 = s.snapshot()
        self.assertGreater(abs(angle_diff(s1["sunAngle"], a0)), 0.15)
        self.assertGreater(s1["chime"]["y"], c0["y"] + 10.0)

        s.page.keyboard.press("KeyP")
        s.wait_for_state(lambda st: st["phase"] == "paused", timeout_s=2.0)
        s.page.locator("#btn-resume").click()
        s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=2.0)

        s.page.keyboard.press("KeyR")
        reset = s.wait_for_state(lambda st: st["timeElapsed"] < 0.25, timeout_s=2.0)
        self.assertEqual(reset["phase"], "playing")
        s.assert_no_errors(self)


if __name__ == "__main__":
    unittest.main()
