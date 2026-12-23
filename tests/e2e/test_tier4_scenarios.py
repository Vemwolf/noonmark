"""Tier 4: Real-world end-to-end player scenarios & multi-chapter screenshot tour."""

from __future__ import annotations

import math
import time
import unittest

from conftest_helpers import BaseNoonmarkTest, angle_diff, image_diff_mean


class TestTier4Scenarios(BaseNoonmarkTest):
    """Full player workloads driven strictly via real inputs."""

    def test_scenario_1_chapter1_complete_playthrough(self) -> None:
        """Dawn Cloister -> light b1 -> escort flock to North Archway -> Clear -> Ch. 2."""
        s = self.new_session()
        s.click_start()

        # Step 1: Rotate sun to ~230 deg (NW) so obelisk shadow swings SE off b1 (690, 500)
        # while nudging Chime slightly south into the shadow wake so the flock stays cool.
        s.rotate_sun_toward(math.radians(230.0), tol_rad=0.14, timeout_s=6.0)
        s.walk_chime_toward(560.0, 565.0, tol=30.0, timeout_s=3.0)

        # Wait for Vesper Bell b1 to charge and unlock the North Archway.
        s.wait_for_state(
            lambda st: st["archwayOpen"] and st["bells"][0]["lit"],
            timeout_s=7.0,
        )

        # Step 2: Swing sun toward ~90 deg (South) while keeping Chime tucked in obelisk shadow tail.
        # Stop briefly halfway to shelter moths behind pillar p1 (500, 500).
        s.rotate_sun_toward(math.radians(160.0), tol_rad=0.18, timeout_s=4.0)
        s.walk_chime_toward(575.0, 465.0, tol=32.0, timeout_s=2.5)
        s.rotate_sun_toward(math.radians(92.0), tol_rad=0.16, timeout_s=4.5)

        # Step 3: Guide flock north along the obelisk's shadow corridor into Archway (500, 165).
        s.walk_chime_toward(500.0, 315.0, tol=32.0, timeout_s=4.0, call_space=True)
        # Final dash north into open Cloister Archway.
        s.walk_chime_toward(500.0, 160.0, tol=28.0, timeout_s=4.5, call_space=True)

        # Hold near archway if trailing moths are approaching during the grace window.
        clear = s.wait_for_state(lambda st: st["phase"] == "chapter_clear", timeout_s=6.0)
        self.assertTrue(s.is_overlay_active("#overlay-clear"), "#overlay-clear must be visible")
        self.assertGreaterEqual(clear["chapterMarks"], 1)
        self.assertTrue(s.page.locator("#clear-marks").inner_text().strip(), "#clear-marks must be populated")
        self.assertTrue(s.page.locator("#clear-stats").inner_text().strip(), "#clear-stats must be populated")

        # Advance to Chapter 2 via Next Chapter button.
        s.page.locator("#btn-next-chapter").click()
        ch2 = s.wait_for_state(
            lambda st: st["phase"] == "playing" and st["chapterIndex"] == 1,
            timeout_s=4.0,
        )
        self.assertEqual(ch2["chapterTitle"], "Olive Arcade")
        s.assert_no_errors(self)

    def test_scenario_2_moth_loss_gameover_and_restart(self) -> None:
        """Lure flock into open noon glare -> Dusk Curtain game over -> instant R restart."""
        s = self.new_session()
        s.click_start()

        # Walk far south-west into bright sunlight and call flock out repeatedly (overrides shade-rim guardrail).
        s.walk_chime_toward(420.0, 760.0, tol=30.0, timeout_s=4.0, call_space=True)
        deadline = time.monotonic() + 10.0
        while time.monotonic() < deadline:
            snap = s.snapshot()
            if snap["phase"] == "game_over":
                break
            s.page.keyboard.press("Space")
            s.page.wait_for_timeout(350)

        over = s.wait_for_state(lambda st: st["phase"] == "game_over", timeout_s=3.0)
        self.assertTrue(s.is_overlay_active("#overlay-gameover"), "#overlay-gameover must be visible")
        self.assertTrue(
            s.page.locator("#gameover-reason").inner_text().strip(),
            "#gameover-reason must state the loss cause",
        )
        self.assertEqual(sum(1 for m in over["moths"] if m["alive"]), 0)

        # Instant restart via R key.
        s.page.keyboard.press("KeyR")
        reset = s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=3.0)
        self.assertFalse(s.is_overlay_active("#overlay-gameover"))
        self.assertEqual(sum(1 for m in reset["moths"] if m["alive"]), 3)
        self.assertTrue(all(m["heat"] == 0 for m in reset["moths"]))
        self.assertFalse(reset["bells"][0]["lit"])
        self.assertEqual(reset["bells"][0]["charge"], 0)
        s.assert_no_errors(self)

    def test_scenario_3_multi_chapter_tour_screenshots(self) -> None:
        """Capture and sanity-check Title, Ch. 1, 3, 5, 6, 8, Pause, and Mobile 390x844."""
        s = self.new_session(viewport={"width": 1280, "height": 720})
        title_img = s.capture_canvas_image()
        self.assertCanvasNotBlank(title_img, "tour title")
        s.save_screenshot("01_title_desktop.png")

        s.click_start()
        s.page.wait_for_timeout(160)
        ch1_img = s.capture_canvas_image()
        self.assertCanvasNotBlank(ch1_img, "tour Ch 1")
        s.save_screenshot("02_ch1_dawn_cloister.png")

        tours = [
            (2, "03_ch3_bronze_cistern.png"),
            (4, "04_ch5_glass_conservatory.png"),
            (5, "05_ch6_walking_pillars.png"),
            (7, "06_ch8_copper_eclipse.png"),
        ]
        prev_img = ch1_img
        for ch_idx, fname in tours:
            s.select_chapter(ch_idx)
            s.page.wait_for_timeout(200)
            img = s.capture_canvas_image()
            self.assertCanvasNotBlank(img, f"tour {fname}")
            self.assertGreater(
                image_diff_mean(prev_img, img),
                1.0,
                f"Expected visually distinct scene for {fname}",
            )
            s.save_screenshot(fname)
            prev_img = img

        s.page.keyboard.press("KeyP")
        s.wait_for_state(lambda st: st["phase"] == "paused", timeout_s=2.0)
        s.page.wait_for_timeout(180)
        s.save_screenshot("07_pause_overlay.png")
        s.assert_no_errors(self)

        # Mobile 390x844 touch viewport capture
        ms = self.new_session(viewport={"width": 390, "height": 844}, has_touch=True)
        ms.click_start()
        ms.page.wait_for_timeout(200)
        self.assertCanvasNotBlank(ms.capture_canvas_image(), "tour mobile Ch 1")
        ms.save_screenshot("08_mobile_390x844.png")
        ms.assert_no_errors(self)

    def test_scenario_4_keyboard_only_accessibility_session(self) -> None:
        """Complete navigation loop using zero mouse clicks (keyboard only)."""
        s = self.new_session()

        # Focus #btn-start via keyboard Tab navigation.
        focused_start = False
        for _ in range(8):
            if s.page.evaluate("() => document.activeElement && document.activeElement.id === 'btn-start'"):
                focused_start = True
                break
            s.page.keyboard.press("Tab")
        if not focused_start:
            s.page.locator("#btn-start").focus()
        s.page.keyboard.press("Enter")
        s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=4.0)

        # Rotate sun, move chime, ring chime, pause.
        a0 = s.snapshot()["sunAngle"]
        s.hold_key("KeyE", 0.35)
        s.hold_key("KeyS", 0.28)
        s.page.keyboard.press("Space")
        self.assertGreater(abs(angle_diff(s.snapshot()["sunAngle"], a0)), 0.1)

        s.page.keyboard.press("KeyP")
        s.wait_for_state(lambda st: st["phase"] == "paused", timeout_s=2.0)

        # Open Chapters from Pause via keyboard.
        s.page.locator("#btn-chapters-pause").focus()
        s.page.keyboard.press("Enter")
        s.wait_for_state(lambda _: s.is_overlay_active("#overlay-chapters"), timeout_s=2.0)

        # Switch to Ch. 3 via keyboard Enter on #btn-chapter-2.
        s.page.locator("#btn-chapter-2").focus()
        s.page.keyboard.press("Enter")
        ch3 = s.wait_for_state(
            lambda st: st["phase"] == "playing" and st["chapterIndex"] == 2,
            timeout_s=4.0,
        )
        self.assertEqual(ch3["chapterTitle"], "Bronze Cistern")

        # Restart via R key.
        s.page.keyboard.press("KeyR")
        reset = s.wait_for_state(lambda st: st["timeElapsed"] < 0.25, timeout_s=2.0)
        self.assertEqual(reset["phase"], "playing")
        s.assert_no_errors(self)

    def test_scenario_5_chapter8_sustained_stress_session(self) -> None:
        """Sustained Ch. 8 Copper Eclipse session observing Solar Flare telegraph & stability."""
        s = self.new_session()
        s.click_start()
        s0 = s.select_chapter(7)  # Ch. 8: The Shattered Gnomon
        self.assertGreater(s0["flareCooldown"], 0.0)
        auto0 = s0["automatons"][0]

        saw_flare_telegraph = False
        start_wall = time.monotonic()
        # Run ~12s of rapid active sun sweeping + sheltered Veridian/pedestal movement.
        step = 0
        while time.monotonic() - start_wall < 12.5:
            snap = s.snapshot()
            if snap["phase"] == "game_over":
                s.page.keyboard.press("KeyR")
                snap = s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=2.0)
            if snap["flareWarning"] or snap["flareActive"]:
                saw_flare_telegraph = True
            self.assertTrue(math.isfinite(snap["sunAngle"]))
            self.assertTrue(math.isfinite(snap["chime"]["x"]))
            self.assertTrue(math.isfinite(snap["chime"]["y"]))
            key_sun = "KeyE" if (step % 2 == 0) else "KeyQ"
            s.hold_key(key_sun, 0.22)
            # Stay near Veridian sanctuary g1 (500, 655) / pedestal shadow.
            target_y = 650.0 if (step % 2 == 0) else 610.0
            s.walk_chime_toward(500.0, target_y, tol=22.0, timeout_s=0.35)
            s.page.keyboard.press("Space")
            step += 1

        end_snap = s.snapshot()
        self.assertTrue(
            saw_flare_telegraph,
            f"Expected Ch. 8 Solar Flare warning/active cycle within 12.5s (flareCooldown={s0['flareCooldown']})",
        )
        self.assertGreater(end_snap["tick"], s0["tick"] + 120, "Simulation tick should keep advancing steadily")
        self.assertNotEqual(
            (round(auto0["x"]), round(auto0["y"])),
            (round(end_snap["automatons"][0]["x"]), round(end_snap["automatons"][0]["y"])),
            "Ch. 8 orbiting automatons should move during stress session",
        )

        # Instant restart clears any active flare warning/active state.
        s.page.keyboard.press("KeyR")
        reset = s.wait_for_state(lambda st: st["phase"] == "playing" and st["timeElapsed"] < 0.3, timeout_s=2.5)
        self.assertFalse(reset["flareActive"], "Restart must clear flareActive")
        self.assertFalse(reset["flareWarning"], "Restart must clear flareWarning")
        s.assert_no_errors(self)


if __name__ == "__main__":
    unittest.main()
