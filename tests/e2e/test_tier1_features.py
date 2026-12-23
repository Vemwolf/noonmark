"""Tier 1: Isolated happy-path feature coverage and visual anti-cliché checks."""

from __future__ import annotations

import math
import unittest

from conftest_helpers import (
    BaseNoonmarkTest,
    EXPECTED_CHAPTER_TITLES,
    angle_diff,
    dist,
    image_diff_mean,
)


class TestTier1Features(BaseNoonmarkTest):
    """Happy-path verification for every core NOONMARK feature."""

    def test_title_diorama_http_load(self) -> None:
        s = self.new_session(navigate="http")
        snap = s.snapshot()
        self.assertEqual(snap["phase"], "title")
        self.assertTrue(s.is_overlay_active("#overlay-title"))

        # Exactly one <h1> displaying NOONMARK
        h1_count = s.page.locator("h1").count()
        self.assertEqual(h1_count, 1, f"Expected single <h1>, found {h1_count}")
        self.assertIn("NOONMARK", s.page.locator("h1").first.inner_text().upper())

        img_a = s.capture_canvas_image()
        self.assertCanvasNotBlank(img_a, "title diorama")

        # Title diorama should gently animate over time.
        s.page.wait_for_timeout(650)
        img_b = s.capture_canvas_image()
        self.assertCanvasNotBlank(img_b, "title diorama later frame")
        self.assertGreater(
            image_diff_mean(img_a, img_b),
            0.02,
            "Expected live animated title diorama to update frames",
        )
        s.assert_no_errors(self)

    def test_title_diorama_file_url_load(self) -> None:
        s = self.new_session(navigate="file")
        snap = s.snapshot()
        self.assertEqual(snap["phase"], "title")
        self.assertTrue(s.is_overlay_active("#overlay-title"))
        self.assertEqual(s.page.locator("h1").count(), 1)
        self.assertCanvasNotBlank(s.capture_canvas_image(), "file:// title diorama")
        s.assert_no_errors(self)

    def test_start_game_canvas_and_dpr(self) -> None:
        s = self.new_session(viewport={"width": 1280, "height": 720}, device_scale_factor=2.0)
        snap = s.click_start()
        self.assertEqual(snap["phase"], "playing")
        self.assertEqual(snap["chapterIndex"], 0)
        self.assertEqual(snap["chapterTitle"], EXPECTED_CHAPTER_TITLES[0])
        self.assertFalse(s.is_overlay_active("#overlay-title"))

        for hud_id in ("#hud", "#hud-chapter", "#hud-moths", "#hud-bells", "#hud-time"):
            self.assertTrue(
                s.page.locator(hud_id).is_visible(), f"HUD element {hud_id} must be visible"
            )

        box = s.canvas_box()
        self.assertGreaterEqual(box["width"], 640)
        self.assertGreaterEqual(box["height"], 480)
        self.assertLessEqual(snap["dpr"], 2.0)
        self.assertGreaterEqual(snap["dpr"], 1.0)
        self.assertCanvasNotBlank(s.capture_canvas_image(), "playing canvas DPR=2")
        s.assert_no_errors(self)

    def test_sun_rotation_keyboard_aliases(self) -> None:
        s = self.new_session()
        s.click_start()

        for ccw_key, cw_key in (("KeyQ", "KeyE"), ("BracketLeft", "BracketRight"), ("KeyZ", "KeyX")):
            img_before = s.capture_canvas_image()
            a0 = s.snapshot()["sunAngle"]
            s.hold_key(ccw_key, 0.38)
            a1 = s.snapshot()["sunAngle"]
            img_after = s.capture_canvas_image()
            d_ccw = angle_diff(a1, a0)
            self.assertGreater(
                abs(d_ccw), 0.15, f"{ccw_key} should rotate sunAngle (delta={d_ccw:.3f})"
            )
            self.assertCanvasChanged(img_before, img_after, min_mean=0.25, label=ccw_key)

            s.hold_key(cw_key, 0.38)
            a2 = s.snapshot()["sunAngle"]
            d_cw = angle_diff(a2, a1)
            self.assertGreater(
                abs(d_cw), 0.15, f"{cw_key} should rotate sunAngle (delta={d_cw:.3f})"
            )
            self.assertLess(
                d_ccw * d_cw,
                0.0,
                f"{ccw_key} ({d_ccw:.3f}) and {cw_key} ({d_cw:.3f}) must rotate in opposite directions",
            )
        s.assert_no_errors(self)

    def test_sun_rotation_mouse_wheel(self) -> None:
        s = self.new_session()
        s.click_start()
        cx, cy, _ = s.screen_center()
        s.page.mouse.move(cx, cy)

        a0 = s.snapshot()["sunAngle"]
        img0 = s.capture_canvas_image()
        for _ in range(4):
            s.page.mouse.wheel(0, 120)
            s.page.wait_for_timeout(45)
        s.page.wait_for_timeout(180)
        a1 = s.snapshot()["sunAngle"]
        img1 = s.capture_canvas_image()
        d1 = angle_diff(a1, a0)
        self.assertGreater(abs(d1), 0.12, f"Wheel down should rotate sun (delta={d1:.3f})")
        self.assertCanvasChanged(img0, img1, min_mean=0.2, label="mouse wheel rotation")

        for _ in range(4):
            s.page.mouse.wheel(0, -120)
            s.page.wait_for_timeout(45)
        s.page.wait_for_timeout(180)
        a2 = s.snapshot()["sunAngle"]
        d2 = angle_diff(a2, a1)
        self.assertLess(
            d1 * d2, 0.0, f"Opposite scroll directions must oppose ({d1:.3f} vs {d2:.3f})"
        )
        s.assert_no_errors(self)

    def test_sun_rotation_ring_drag(self) -> None:
        s = self.new_session()
        s.click_start()
        a0 = s.snapshot()["sunAngle"]
        img0 = s.capture_canvas_image()

        # Drag outer brass Horizon Ring along southern arc (away from top corner HUD).
        s.drag_horizon_ring(start_rad=0.15, end_rad=1.25, steps=18, radius_frac=0.42)
        a1 = s.snapshot()["sunAngle"]
        img1 = s.capture_canvas_image()

        delta = abs(angle_diff(a1, a0))
        self.assertGreater(delta, 0.25, f"Dragging Horizon Ring should rotate sun (delta={delta:.3f})")
        self.assertCanvasChanged(img0, img1, min_mean=0.4, label="Horizon Ring drag")
        s.assert_no_errors(self)

    def test_chime_movement_wasd_and_arrows(self) -> None:
        s = self.new_session()
        s.click_start()

        # Keep all 8 WASD + Arrow cardinal checks in open travertine east of Ch. 1 pillar p1 (x>548)
        c0 = s.snapshot()["chime"]
        s.hold_key("KeyD", 0.35)
        c1 = s.snapshot()["chime"]
        self.assertGreater(c1["x"], c0["x"] + 15.0, "KeyD should move Chime east (+x)")

        s.hold_key("KeyS", 0.35)
        c2 = s.snapshot()["chime"]
        self.assertGreater(c2["y"], c1["y"] + 15.0, "KeyS should move Chime south (+y)")

        s.hold_key("ArrowUp", 0.35)
        c3 = s.snapshot()["chime"]
        self.assertLess(c3["y"], c2["y"] - 15.0, "ArrowUp should move Chime north (-y)")

        s.hold_key("ArrowLeft", 0.25)
        c4 = s.snapshot()["chime"]
        self.assertLess(c4["x"], c3["x"] - 15.0, "ArrowLeft should move Chime west (-x)")

        s.hold_key("KeyW", 0.25)
        c5 = s.snapshot()["chime"]
        self.assertLess(c5["y"], c4["y"] - 15.0, "KeyW should move Chime north (-y)")

        s.hold_key("ArrowDown", 0.25)
        c6 = s.snapshot()["chime"]
        self.assertGreater(c6["y"], c5["y"] + 15.0, "ArrowDown should move Chime south (+y)")

        s.hold_key("ArrowRight", 0.2)
        c7 = s.snapshot()["chime"]
        self.assertGreater(c7["x"], c6["x"] + 15.0, "ArrowRight should move Chime east (+x)")

        s.hold_key("KeyA", 0.2)
        c8 = s.snapshot()["chime"]
        self.assertLess(c8["x"], c7["x"] - 15.0, "KeyA should move Chime west (-x)")
        s.assert_no_errors(self)

    def test_chime_movement_flagstone_click(self) -> None:
        s = self.new_session()
        s.click_start()
        c0 = s.snapshot()["chime"]

        # Open dry travertine south-east of Ch. 1 central pillar
        target_wx, target_wy = 660.0, 625.0
        sx, sy = s.world_to_screen(target_wx, target_wy)
        s.page.mouse.click(sx, sy)
        s.page.wait_for_timeout(550)
        c1 = s.snapshot()["chime"]

        moved = dist(c0["x"], c0["y"], c1["x"], c1["y"])
        self.assertGreater(
            moved, 25.0, f"Flagstone click should glide Chime toward target (moved={moved:.1f}px)"
        )
        self.assertLess(
            dist(c1["x"], c1["y"], target_wx, target_wy),
            dist(c0["x"], c0["y"], target_wx, target_wy),
            "Chime should move strictly closer to clicked flagstone",
        )
        s.assert_no_errors(self)

    def test_chime_call_space_feedback(self) -> None:
        s = self.new_session()
        s.click_start()
        # Slightly move Chime so pulse/flock reacts visibly too.
        s.hold_key("KeyS", 0.15)
        img_before = s.capture_canvas_image()
        s.page.keyboard.press("Space")
        s.page.wait_for_timeout(120)
        img_after = s.capture_canvas_image()
        self.assertCanvasChanged(img_before, img_after, min_mean=0.1, label="Space Chime Call")
        self.assertEqual(s.snapshot()["phase"], "playing")
        s.assert_no_errors(self)

    def test_chapter3_mirror_flip_and_beam_charge(self) -> None:
        s = self.new_session()
        s.click_start()
        snap = s.select_chapter(2)  # Ch. 3: Bronze Cistern
        self.assertEqual(snap["chapterTitle"], "Bronze Cistern")
        self.assertGreaterEqual(len(snap["mirrors"]), 1)
        self.assertTrue(snap["bells"][0]["beamOnly"], "Ch. 3 bell b1 must be beamOnly")

        m0 = snap["mirrors"][0]
        a0 = m0["angle"]

        # Flip mirror via real pointer click on m1.
        mx, my = s.world_to_screen(m0["x"], m0["y"])
        img_before = s.capture_canvas_image()
        s.page.mouse.click(mx, my)
        s.page.wait_for_timeout(160)
        m1_state = s.snapshot()["mirrors"][0]
        a1 = m1_state["angle"]

        if abs(angle_diff(a1, a0)) < 0.05:
            # Fallback if padding shifted click off center: walk Chime near mirror and press Space.
            s.walk_chime_toward(m0["x"], m0["y"] + 15.0, tol=50.0, timeout_s=4.0)
            s.page.keyboard.press("Space")
            s.page.wait_for_timeout(160)
            a1 = s.snapshot()["mirrors"][0]["angle"]

        delta = abs(angle_diff(a1, a0))
        self.assertAlmostEqual(
            delta,
            math.pi / 8.0,
            delta=0.06,
            msg=f"Mirror snap-rotation should step ~22.5 deg (pi/8), got {math.degrees(delta):.1f} deg",
        )
        self.assertCanvasChanged(img_before, s.capture_canvas_image(), min_mean=0.1, label="mirror flip")

        # Align m1 to 292.5 deg (5.105 rad) -> at sun=225 deg (3.927 rad) beam crosses cleanly into b1 (660, 355).
        # Or align m1 to 22.5 deg (0.3927 rad) -> at sun=45 deg (0.7854 rad) beam shoots east into b1.
        target_mirror_22 = math.radians(22.5)
        target_mirror_292 = math.radians(292.5)
        for _ in range(16):
            cur = s.snapshot()["mirrors"][0]["angle"]
            if abs(angle_diff(cur, target_mirror_22)) < 0.08 or abs(angle_diff(cur, target_mirror_292)) < 0.08:
                break
            s.page.keyboard.press("Space")
            s.page.wait_for_timeout(90)
            if abs(angle_diff(s.snapshot()["mirrors"][0]["angle"], cur)) < 0.05:
                s.page.mouse.click(mx, my)
                s.page.wait_for_timeout(90)

        cur_m = s.snapshot()["mirrors"][0]["angle"]
        if abs(angle_diff(cur_m, target_mirror_22)) < 0.08:
            s.rotate_sun_toward(math.radians(45.0), tol_rad=0.05, timeout_s=6.0)
        elif abs(angle_diff(cur_m, target_mirror_292)) < 0.08:
            s.rotate_sun_toward(math.radians(225.0), tol_rad=0.05, timeout_s=6.0)
        else:
            self.fail(f"Could not snap Ch. 3 mirror to 22.5 or 292.5 deg (at {math.degrees(cur_m):.1f})")

        charged = s.wait_for_state(
            lambda st: st["bells"][0]["charge"] > 0.25 or st["bells"][0]["lit"],
            timeout_s=5.0,
        )
        self.assertTrue(
            charged["bells"][0]["charge"] > 0.25 or charged["bells"][0]["lit"],
            "Reflected beam from m1 must charge beamOnly bell b1",
        )
        s.assert_no_errors(self)

    def test_pause_and_resume_controls(self) -> None:
        s = self.new_session()
        s.click_start()

        # Pause with P
        s.page.keyboard.press("KeyP")
        s.wait_for_state(lambda st: st["phase"] == "paused" and st["paused"], timeout_s=2.0)
        self.assertTrue(s.is_overlay_active("#overlay-pause"))
        t0 = s.snapshot()["tick"]
        s.page.wait_for_timeout(250)
        self.assertEqual(s.snapshot()["tick"], t0, "Simulation tick must freeze while paused")

        # Resume with #btn-resume
        s.page.locator("#btn-resume").click()
        s.wait_for_state(lambda st: st["phase"] == "playing" and not st["paused"], timeout_s=2.0)
        self.assertFalse(s.is_overlay_active("#overlay-pause"))

        # Pause with Escape, resume with Escape
        s.page.keyboard.press("Escape")
        s.wait_for_state(lambda st: st["phase"] == "paused", timeout_s=2.0)
        s.page.keyboard.press("Escape")
        s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=2.0)

        # Pause with #btn-pause
        s.page.locator("#btn-pause").click()
        s.wait_for_state(lambda st: st["phase"] == "paused", timeout_s=2.0)
        s.page.locator("#btn-resume").click()
        s.wait_for_state(lambda st: st["phase"] == "playing", timeout_s=2.0)
        s.assert_no_errors(self)

    def test_audio_mute_toggle(self) -> None:
        s = self.new_session()
        s.click_start()
        initial = bool(s.snapshot()["muted"])

        s.page.keyboard.press("KeyM")
        s.wait_for_state(lambda st: st["muted"] is (not initial), timeout_s=2.0)

        s.page.locator("#btn-mute").click()
        s.wait_for_state(lambda st: st["muted"] is initial, timeout_s=2.0)
        s.assert_no_errors(self)

    def test_instant_restart_resets_chapter(self) -> None:
        s = self.new_session()
        start_snap = s.click_start()
        start_sun = start_snap["sunAngle"]
        start_chime = dict(start_snap["chime"])

        s.hold_key("KeyE", 0.4)
        s.hold_key("KeyS", 0.35)
        s.page.wait_for_timeout(300)
        mid = s.snapshot()
        self.assertGreater(mid["timeElapsed"], 0.3)

        # Restart via R key
        s.page.keyboard.press("KeyR")
        reset_r = s.wait_for_state(lambda st: st["timeElapsed"] < 0.25, timeout_s=2.0)
        self.assertAlmostEqual(angle_diff(reset_r["sunAngle"], start_sun), 0.0, delta=0.05)
        self.assertLess(dist(reset_r["chime"]["x"], reset_r["chime"]["y"], start_chime["x"], start_chime["y"]), 5.0)
        self.assertEqual(sum(1 for m in reset_r["moths"] if m["alive"]), 3)
        self.assertTrue(all(m["heat"] < 0.05 for m in reset_r["moths"]))

        # Restart via HUD button #btn-restart
        s.hold_key("KeyD", 0.35)
        s.page.locator("#btn-restart").click()
        reset_btn = s.wait_for_state(lambda st: st["timeElapsed"] < 0.25, timeout_s=2.0)
        self.assertLess(dist(reset_btn["chime"]["x"], reset_btn["chime"]["y"], start_chime["x"], start_chime["y"]), 5.0)
        s.assert_no_errors(self)

    def test_chapter_select_overlay_navigation(self) -> None:
        s = self.new_session()
        s.click_start()
        s.open_chapters()
        for i in range(8):
            self.assertTrue(
                s.page.locator(f"#btn-chapter-{i}").is_visible(),
                f"Chapter button #btn-chapter-{i} must be visible",
            )
        s.page.locator("#btn-chapters-close").click()
        s.wait_for_state(lambda _: not s.is_overlay_active("#overlay-chapters"), timeout_s=2.0)

        # Switch to Chapter 2 (Olive Arcade)
        snap = s.select_chapter(1)
        self.assertEqual(snap["chapterIndex"], 1)
        self.assertEqual(snap["chapterTitle"], "Olive Arcade")
        s.assert_no_errors(self)

    def test_anti_cliche_dom_and_palette(self) -> None:
        s = self.new_session()
        audit = s.page.evaluate(
            """() => {
                const extLinks = [...document.querySelectorAll('link[href]')]
                    .map(el => el.getAttribute('href') || '')
                    .filter(h => /^https?:\\/\\//i.test(h));
                const extScripts = [...document.querySelectorAll('script[src]')]
                    .map(el => el.getAttribute('src') || '');
                const h1 = document.querySelector('h1');
                const h1cs = h1 ? window.getComputedStyle(h1) : null;
                const bodycs = window.getComputedStyle(document.body);
                const text = (document.body.innerText || '').toLowerCase();
                const hasTailwind = [...document.querySelectorAll('style')].some(
                    st => st.textContent.includes('--tw-')
                );
                const titleOverlay = document.querySelector('#overlay-title');
                const titleButtonsOrBadges = titleOverlay
                    ? [...titleOverlay.querySelectorAll('span, div, p')]
                        .filter(el => {
                            const cs = window.getComputedStyle(el);
                            const r = parseFloat(cs.borderRadius || '0');
                            return r >= 900 && el.innerText.trim().length > 0 && el.innerText.trim().length < 40;
                        })
                        .map(el => el.innerText.trim())
                    : [];
                return {
                    extLinks,
                    extScripts,
                    hasTailwind,
                    h1BgClip: h1cs ? (h1cs.webkitBackgroundClip || h1cs.backgroundClip || '') : '',
                    h1Color: h1cs ? h1cs.color : '',
                    bodyBg: bodycs.backgroundColor,
                    bodyBgImage: bodycs.backgroundImage,
                    hasLorem: text.includes('lorem ipsum'),
                    hasTodo: /\\bTODO\\b/.test(document.body.innerText || ''),
                    biscuitPills: titleButtonsOrBadges,
                };
            }"""
        )
        self.assertEqual(audit["extLinks"], [], f"External <link> tags forbidden: {audit['extLinks']}")
        self.assertEqual(audit["extScripts"], [], f"External <script src> forbidden: {audit['extScripts']}")
        self.assertFalse(audit["hasTailwind"], "Tailwind CSS is forbidden")
        self.assertNotIn("text", audit["h1BgClip"].lower(), "Gradient keyword text fill forbidden on <h1>")
        self.assertFalse(audit["hasLorem"], "Placeholder lorem ipsum text found")
        self.assertFalse(audit["hasTodo"], "Placeholder TODO text found")
        self.assertEqual(audit["biscuitPills"], [], f"Headline biscuit pills forbidden: {audit['biscuitPills']}")
        self.assertNotIn("linear-gradient(90deg", audit["bodyBgImage"].lower(), "Avoid grid-line CSS background")
        self.assertNotIn("repeating-linear-gradient", audit["bodyBgImage"].lower(), "Avoid grid-line CSS background")

        # Verify warm/coastal non-purple-on-dark palette from canvas corner pixel sample.
        img = s.capture_canvas_image()
        r, g, b = img.getpixel((8, 8))
        is_dark_purple = (r < 60 and g < 40 and b > r + 20)
        self.assertFalse(is_dark_purple, f"Purple-on-dark cliché detected at canvas corner RGB={(r, g, b)}")
        s.assert_no_errors(self)


if __name__ == "__main__":
    unittest.main()
