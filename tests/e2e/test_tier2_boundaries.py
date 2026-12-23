"""Tier 2: Boundary conditions, edge cases, invariants, and error resilience."""

from __future__ import annotations

import math
import unittest

from conftest_helpers import (
    BaseNoonmarkTest,
    COURTYARD_R,
    EXPECTED_CHAPTER_TITLES,
    WORLD_CX,
    WORLD_CY,
    dist,
)


class TestTier2Boundaries(BaseNoonmarkTest):
    """Boundary value analysis, clamping, idle invariants, viewports, and resilience."""

    def test_chime_courtyard_boundary_clamp(self) -> None:
        s = self.new_session()
        s.click_start()

        for key in ("KeyD", "KeyS", "KeyA", "KeyW"):
            s.hold_key(key, 1.8)
            ch = s.snapshot()["chime"]
            self.assertTrue(math.isfinite(ch["x"]) and math.isfinite(ch["y"]), "Chime coords must stay finite")
            r = dist(ch["x"], ch["y"], WORLD_CX, WORLD_CY)
            self.assertLessEqual(
                r,
                COURTYARD_R + 0.5,
                f"Chime escaped courtyard radius after holding {key}: r={r:.2f} > {COURTYARD_R}",
            )
        s.assert_no_errors(self)

    def test_sun_angle_wrap_around_continuity(self) -> None:
        s = self.new_session()
        s.click_start()

        rot0 = s.snapshot()["sunRotations"]
        saw_low = False
        saw_high = False
        for _ in range(36):
            s.hold_key("KeyE", 0.14)
            snap = s.snapshot()
            ang = snap["sunAngle"]
            self.assertTrue(math.isfinite(ang), "sunAngle must remain finite")
            self.assertGreaterEqual(ang, 0.0, f"sunAngle wrapped below 0: {ang}")
            self.assertLess(ang, 2.0 * math.pi + 1e-4, f"sunAngle exceeded 2pi: {ang}")
            if ang < 1.0:
                saw_low = True
            if ang > 5.0:
                saw_high = True

        self.assertTrue(saw_low and saw_high, "Expected sun sweep to cross 0 <-> 2pi boundary")
        self.assertGreater(
            s.snapshot()["sunRotations"],
            rot0 + 0.5,
            "sunRotations metric should accumulate continuously across wrap-around",
        )
        s.assert_no_errors(self)

    def test_readonly_game_state_integrity(self) -> None:
        s = self.new_session()
        s.click_start()
        before = s.snapshot()
        s.page.evaluate(
            """() => {
                try { window.__GAME_STATE__ = { phase: 'victory' }; } catch (_) {}
                try { window.__GAME_STATE__.phase = 'victory'; } catch (_) {}
                try { window.__GAME_STATE__.score = 999999; } catch (_) {}
                try { window.__GAME_STATE__.moths[0].heat = 0.99; } catch (_) {}
            }"""
        )
        after = s.snapshot()
        self.assertEqual(after["phase"], "playing")
        self.assertEqual(after["score"], before["score"])
        self.assertLess(after["moths"][0]["heat"], 0.5)
        s.assert_no_errors(self)

    def test_zero_input_idle_safety_all_chapters(self) -> None:
        s = self.new_session()
        s.click_start()
        for ch_idx in range(8):
            snap0 = s.select_chapter(ch_idx)
            # Frame-1 shade invariant: every moth spawns safely in shade.
            for moth in snap0["moths"]:
                self.assertTrue(moth["alive"], f"Ch {ch_idx+1} {moth['id']} must spawn alive")
                self.assertTrue(
                    moth["inShade"],
                    f"Ch {ch_idx+1} ({EXPECTED_CHAPTER_TITLES[ch_idx]}) {moth['id']} must spawn inShade",
                )
            # Idle for 3.0s with zero inputs.
            s.page.wait_for_timeout(3000)
            snap1 = s.snapshot()
            self.assertEqual(
                snap1["phase"],
                "playing",
                f"Ch {ch_idx+1} auto-exited phase during 3s idle (got {snap1['phase']})",
            )
            self.assertFalse(
                snap1["archwayOpen"],
                f"Ch {ch_idx+1} must NOT auto-open archway during 3s idle",
            )
            self.assertEqual(
                sum(1 for m in snap1["moths"] if m["alive"]),
                3,
                f"Ch {ch_idx+1} lost moth(s) during 3s zero-input idle",
            )
        s.assert_no_errors(self)

    def test_rapid_spam_inputs_stability(self) -> None:
        s = self.new_session()
        s.click_start()
        keys = ["Space", "KeyR", "KeyP", "Escape", "KeyM", "KeyP", "Space", "KeyR"]
        for _ in range(4):
            for k in keys:
                s.page.keyboard.press(k)
                s.page.wait_for_timeout(20)
        s.page.wait_for_timeout(120)

        # Ensure game remains in a valid interactive state and can recover cleanly.
        snap = s.snapshot()
        self.assertIn(snap["phase"], ("playing", "paused"))
        if snap["phase"] == "paused":
            s.page.keyboard.press("KeyP")
            snap = s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=2.0)
        self.assertEqual(snap["phase"], "playing")
        self.assertEqual(sum(1 for m in snap["moths"] if m["alive"]), 3)
        s.assert_no_errors(self)

    def test_blur_and_visibilitychange_auto_pause(self) -> None:
        s = self.new_session()
        s.click_start()

        s.page.evaluate("() => window.dispatchEvent(new Event('blur'))")
        s.wait_for_state(lambda st: st["phase"] == "paused" and st["paused"], timeout_s=2.0)

        s.page.locator("#btn-resume").click()
        s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=2.0)

        s.page.evaluate(
            """() => {
                Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
                document.dispatchEvent(new Event('visibilitychange'));
            }"""
        )
        s.wait_for_state(lambda st: st["phase"] == "paused" and st["paused"], timeout_s=2.0)
        s.assert_no_errors(self)

    def test_blocked_localstorage_graceful_fallback(self) -> None:
        block_storage_script = """
            const throwErr = () => { throw new DOMException('Blocked', 'SecurityError'); };
            Object.defineProperty(window, 'localStorage', {
                configurable: true,
                get() {
                    return {
                        getItem: throwErr,
                        setItem: throwErr,
                        removeItem: throwErr,
                        clear: throwErr,
                        key: () => null,
                        length: 0,
                    };
                },
            });
        """
        s = self.new_session(init_script=block_storage_script)
        snap = s.click_start()
        self.assertEqual(snap["phase"], "playing")
        s.page.keyboard.press("KeyM")
        s.wait_for_state(lambda st: st["muted"] is True, timeout_s=2.0)
        s.page.keyboard.press("KeyR")
        s.wait_for_state(lambda st: st["timeElapsed"] < 0.3, timeout_s=2.0)
        s.select_chapter(2)
        s.assert_no_errors(self)

    def test_responsive_viewports_desktop_compact_mobile(self) -> None:
        cases = [
            ({"width": 1280, "height": 720}, False, False, "desktop"),
            ({"width": 800, "height": 600}, False, False, "compact"),
            ({"width": 390, "height": 844}, True, True, "mobile"),
        ]
        for vp, has_touch, expect_touch_bar, label in cases:
            with self.subTest(viewport=label):
                s = self.new_session(viewport=vp, has_touch=has_touch)
                s.click_start()
                box = s.canvas_box()
                self.assertGreater(box["width"], 200, f"{label} canvas too narrow")
                self.assertGreater(box["height"], 200, f"{label} canvas too short")
                self.assertCanvasNotBlank(s.capture_canvas_image(), f"{label} canvas")

                overflow = s.page.evaluate(
                    "() => document.documentElement.scrollWidth - window.innerWidth"
                )
                self.assertLessEqual(
                    overflow, 1, f"{label} horizontal overflow detected: {overflow}px"
                )

                # Verify HUD action buttons stay inside viewport bounds & don't overlap each other.
                hud_rects = s.page.evaluate(
                    """() => {
                        const ids = ['#btn-restart', '#btn-mute', '#btn-pause', '#btn-chapters'];
                        return ids.map(id => {
                            const el = document.querySelector(id);
                            if (!el) return null;
                            const r = el.getBoundingClientRect();
                            return { id, x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
                        }).filter(Boolean);
                    }"""
                )
                for r in hud_rects:
                    self.assertGreaterEqual(r["x"], -1, f"{label} {r['id']} clips left edge")
                    self.assertLessEqual(r["right"], vp["width"] + 1, f"{label} {r['id']} clips right edge")
                    self.assertGreaterEqual(r["y"], -1, f"{label} {r['id']} clips top edge")
                    self.assertLessEqual(r["bottom"], vp["height"] + 1, f"{label} {r['id']} clips bottom edge")

                for i in range(len(hud_rects)):
                    for j in range(i + 1, len(hud_rects)):
                        a, b = hud_rects[i], hud_rects[j]
                        overlaps = not (
                            a["right"] <= b["x"] + 1
                            or b["right"] <= a["x"] + 1
                            or a["bottom"] <= b["y"] + 1
                            or b["bottom"] <= a["y"] + 1
                        )
                        self.assertFalse(overlaps, f"{label} HUD overlap: {a['id']} vs {b['id']}")

                if expect_touch_bar:
                    self.assertTrue(
                        s.page.locator("#touch-controls").is_visible(),
                        "Mobile 390x844 touch viewport must display #touch-controls",
                    )
                    for tid in ("#btn-touch-sun-ccw", "#btn-touch-sun-cw", "#btn-touch-action"):
                        self.assertTrue(
                            s.page.locator(tid).is_visible(),
                            f"Touch control {tid} must be visible on mobile",
                        )
                s.assert_no_errors(self)

    def test_all_eight_chapters_load_with_expected_entities(self) -> None:
        s = self.new_session()
        s.click_start()

        for idx, expected_title in enumerate(EXPECTED_CHAPTER_TITLES):
            snap = s.select_chapter(idx)
            self.assertEqual(snap["chapterCount"], 8)
            self.assertEqual(snap["chapterIndex"], idx)
            self.assertEqual(snap["chapterTitle"], expected_title)
            self.assertEqual(len(snap["moths"]), 3)
            self.assertGreaterEqual(len(snap["bells"]), 1)
            self.assertCanvasNotBlank(s.capture_canvas_image(), f"Ch {idx+1} {expected_title}")

            if idx == 2:  # Ch. 3 Bronze Cistern
                self.assertGreaterEqual(len(snap["mirrors"]), 1)
                self.assertTrue(any(b["beamOnly"] for b in snap["bells"]))
            elif idx == 3:  # Ch. 4 Wax Seal Court
                self.assertGreaterEqual(len(snap["mirrors"]), 2)
                self.assertGreaterEqual(len(snap["waxSeals"]), 1)
            elif idx == 4:  # Ch. 5 Glass Conservatory
                self.assertGreaterEqual(len(snap["mirrors"]), 2)
                self.assertTrue(all(b["beamOnly"] for b in snap["bells"]))
            elif idx == 5:  # Ch. 6 Walking Pillars
                self.assertEqual(len(snap["automatons"]), 2)
                self.assertGreaterEqual(len(snap["mirrors"]), 1)
            elif idx == 6:  # Ch. 7 Vesper Belfry
                self.assertEqual(len(snap["shutters"]), 2)
                self.assertGreaterEqual(len(snap["waxSeals"]), 1)
                self.assertEqual(len(snap["automatons"]), 1)
                self.assertEqual(len(snap["bells"]), 3)
            elif idx == 7:  # Ch. 8 The Shattered Gnomon
                self.assertEqual(len(snap["automatons"]), 2)
                self.assertEqual(len(snap["mirrors"]), 3)
                self.assertEqual(len(snap["bells"]), 3)
                self.assertTrue(all(b["beamOnly"] for b in snap["bells"]))
                self.assertGreater(snap["flareCooldown"], 0.0)
        s.assert_no_errors(self)


if __name__ == "__main__":
    unittest.main()
