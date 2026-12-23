"""Shared opaque-box Playwright E2E harness and Pillow helpers for NOONMARK.

Strictly read-only with respect to game state: all actions are real keyboard,
pointer, scroll, touch, or DOM clicks. `window.__GAME_STATE__` is read solely
for assertions and closed-loop steering feedback.
"""

from __future__ import annotations

import functools
import http.server
import io
import math
import os
import pathlib
import socketserver
import threading
import time
import unittest
from typing import Any, Callable, Optional
from urllib.parse import urlparse

from PIL import Image, ImageChops, ImageStat

try:
    from playwright.sync_api import Browser, BrowserContext, Page, Playwright, sync_playwright
except ImportError as exc:  # pragma: no cover - surfaced during --check-only if missing
    Browser = Any  # type: ignore[misc,assignment]
    BrowserContext = Any  # type: ignore[misc,assignment]
    Page = Any  # type: ignore[misc,assignment]
    Playwright = Any  # type: ignore[misc,assignment]
    sync_playwright = None  # type: ignore[assignment]
    _PLAYWRIGHT_IMPORT_ERROR = exc
else:
    _PLAYWRIGHT_IMPORT_ERROR = None


PROJECT_ROOT = pathlib.Path(__file__).resolve().parents[2]
INDEX_HTML = PROJECT_ROOT / "index.html"
TARGET_MISSING_REASON = (
    f"Target bundle {INDEX_HTML} does not exist yet (awaiting M4 build)."
)

# Logical coordinate system from PROJECT.md / GAME_PROPOSAL.md
WORLD_W = 1000.0
WORLD_H = 1000.0
WORLD_CX = 500.0
WORLD_CY = 500.0
COURTYARD_R = 370.0
RING_INNER_R = 392.0
RING_OUTER_R = 448.0
RING_MID_R = 420.0

EXPECTED_CHAPTER_TITLES = [
    "Dawn Cloister",
    "Olive Arcade",
    "Bronze Cistern",
    "Wax Seal Court",
    "Glass Conservatory",
    "Walking Pillars",
    "Vesper Belfry",
    "The Shattered Gnomon",
]

SCREENSHOT_ENV_VAR = "NOONMARK_SCREENSHOTS_DIR"
REQUIRE_TARGET_ENV_VAR = "NOONMARK_REQUIRE_TARGET"


def target_exists() -> bool:
    """Return True if the built standalone index.html is present on disk."""
    return INDEX_HTML.is_file()


def wrap_angle(rad: float) -> float:
    """Normalize radians to [0, 2*pi)."""
    two_pi = 2.0 * math.pi
    return rad % two_pi


def angle_diff(a: float, b: float) -> float:
    """Return signed shortest angular difference (a - b) in [-pi, pi]."""
    diff = (a - b + math.pi) % (2.0 * math.pi) - math.pi
    return diff


def dist(ax: float, ay: float, bx: float, by: float) -> float:
    """Euclidean distance between two points."""
    return math.hypot(bx - ax, by - ay)


def get_screenshot_dir() -> Optional[pathlib.Path]:
    """Return configured screenshot output directory, or None if disabled."""
    raw = os.environ.get(SCREENSHOT_ENV_VAR, "").strip()
    if not raw:
        return None
    out_dir = pathlib.Path(raw)
    out_dir.mkdir(parents=True, exist_ok=True)
    return out_dir


def require_target_or_skip(test_case: unittest.TestCase) -> None:
    """Skip gracefully when index.html has not been built yet."""
    if not target_exists():
        if os.environ.get(REQUIRE_TARGET_ENV_VAR) == "1":
            test_case.fail(TARGET_MISSING_REASON)
        test_case.skipTest(TARGET_MISSING_REASON)


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    """HTTP handler serving PROJECT_ROOT silently without polluting test logs."""

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


class _ReusableThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class StaticRepoServer:
    """Ephemeral localhost HTTP server rooted at PROJECT_ROOT."""

    def __init__(self, root: pathlib.Path = PROJECT_ROOT) -> None:
        self.root = root
        self._server: Optional[_ReusableThreadingHTTPServer] = None
        self._thread: Optional[threading.Thread] = None
        self.port: int = 0

    def start(self) -> str:
        handler = functools.partial(_QuietHandler, directory=str(self.root))
        self._server = _ReusableThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.port = int(self._server.server_address[1])
        self._thread = threading.Thread(
            target=self._server.serve_forever,
            name="noonmark-e2e-http",
            daemon=True,
        )
        self._thread.start()
        return self.base_url

    @property
    def base_url(self) -> str:
        return f"http://127.0.0.1:{self.port}"

    def stop(self) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()
            self._server = None
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None


# ---------------------------------------------------------------------------
# Pillow image inspection helpers
# ---------------------------------------------------------------------------


def image_from_png(png_bytes: bytes) -> Image.Image:
    """Decode PNG bytes into an RGB Pillow image."""
    with Image.open(io.BytesIO(png_bytes)) as img:
        return img.convert("RGB")


def image_channel_stddev(img: Image.Image) -> float:
    """Return max RGB channel standard deviation (0.0 for solid blank image)."""
    stat = ImageStat.Stat(img)
    return max(stat.stddev) if stat.stddev else 0.0


def image_mean_rgb(img: Image.Image) -> tuple[float, float, float]:
    """Return mean (R, G, B) intensities across the image."""
    stat = ImageStat.Stat(img)
    return (float(stat.mean[0]), float(stat.mean[1]), float(stat.mean[2]))


def image_diff_mean(img_a: Image.Image, img_b: Image.Image) -> float:
    """Return mean absolute per-channel pixel difference between two images."""
    if img_a.size != img_b.size:
        img_b = img_b.resize(img_a.size)
    diff = ImageChops.difference(img_a, img_b)
    stat = ImageStat.Stat(diff)
    return sum(stat.mean) / max(len(stat.mean), 1)


def image_diff_fraction(
    img_a: Image.Image, img_b: Image.Image, threshold: int = 8
) -> float:
    """Return fraction of pixels whose max RGB delta exceeds `threshold`."""
    if img_a.size != img_b.size:
        img_b = img_b.resize(img_a.size)
    diff = ImageChops.difference(img_a, img_b).convert("L")
    hist = diff.histogram()
    total = img_a.size[0] * img_a.size[1]
    if total == 0:
        return 0.0
    changed = sum(hist[threshold + 1 :])
    return changed / total


# ---------------------------------------------------------------------------
# Opaque-box Page session wrapper
# ---------------------------------------------------------------------------


class NoonmarkSession:
    """Wraps a Playwright Page with error tracking and real-input helpers."""

    def __init__(self, page: Page, base_url: str) -> None:
        self.page = page
        self.base_url = base_url
        self.console_errors: list[str] = []
        self.page_errors: list[str] = []
        self.failed_requests: list[str] = []
        self.external_requests: list[str] = []
        self._world_scale_cache: Optional[float] = None
        self._install_listeners()

    def _install_listeners(self) -> None:
        def on_console(msg: Any) -> None:
            if msg.type == "error":
                self.console_errors.append(msg.text)

        def on_pageerror(err: Any) -> None:
            self.page_errors.append(str(err))

        def on_requestfailed(req: Any) -> None:
            self.failed_requests.append(f"{req.method} {req.url} ({req.failure})")

        def on_request(req: Any) -> None:
            url = req.url or ""
            parsed = urlparse(url)
            if parsed.scheme in ("http", "https"):
                if parsed.hostname not in ("127.0.0.1", "localhost"):
                    self.external_requests.append(url)
            elif parsed.scheme not in ("file", "data", "blob", "about", ""):
                self.external_requests.append(url)

        self.page.on("console", on_console)
        self.page.on("pageerror", on_pageerror)
        self.page.on("requestfailed", on_requestfailed)
        self.page.on("request", on_request)

    def clear_recorded_errors(self) -> None:
        self.console_errors.clear()
        self.page_errors.clear()
        self.failed_requests.clear()
        self.external_requests.clear()

    def goto_http(self, path: str = "/index.html") -> None:
        url = f"{self.base_url}{path}"
        self.page.goto(url, wait_until="domcontentloaded")
        self.wait_ready()

    def goto_file(self) -> None:
        self.page.goto(INDEX_HTML.resolve().as_uri(), wait_until="domcontentloaded")
        self.wait_ready()

    def wait_ready(self, timeout_ms: int = 8000) -> None:
        self.page.wait_for_selector("#game-canvas", state="visible", timeout=timeout_ms)
        self.page.wait_for_function(
            "() => Boolean(window.__GAME_STATE__ && typeof window.__GAME_STATE__.phase === 'string')",
            timeout=timeout_ms,
        )
        # Allow a couple of rAF ticks to paint the live diorama.
        self.page.wait_for_timeout(180)

    def snapshot(self) -> dict[str, Any]:
        """Read-only fetch of the frozen window.__GAME_STATE__ snapshot."""
        snap = self.page.evaluate("() => window.__GAME_STATE__")
        if not isinstance(snap, dict):
            raise AssertionError(f"window.__GAME_STATE__ returned non-dict: {snap!r}")
        return snap

    def wait_for_state(
        self,
        predicate: Callable[[dict[str, Any]], bool],
        timeout_s: float = 8.0,
        poll_ms: int = 50,
    ) -> dict[str, Any]:
        deadline = time.monotonic() + timeout_s
        last: dict[str, Any] = {}
        while time.monotonic() < deadline:
            last = self.snapshot()
            if predicate(last):
                return last
            self.page.wait_for_timeout(poll_ms)
        raise AssertionError(
            f"Timed out after {timeout_s:.1f}s waiting for game state predicate. Last state: "
            f"phase={last.get('phase')} ch={last.get('chapterIndex')} "
            f"sun={last.get('sunAngle')} tick={last.get('tick')} "
            f"bells={[(b.get('id'), round(b.get('charge', 0), 2), b.get('lit')) for b in last.get('bells', [])]} "
            f"moths={[(m.get('id'), round(m.get('x', 0)), round(m.get('y', 0)), round(m.get('heat', 0), 2), m.get('alive'), m.get('rescued')) for m in last.get('moths', [])]}"
        )

    def is_overlay_active(self, selector: str) -> bool:
        """True if an overlay element is rendered, non-hidden, visible opacity, and interactive."""
        return bool(
            self.page.evaluate(
                """(sel) => {
                    const el = document.querySelector(sel);
                    if (!el) return false;
                    if (el.hidden || el.getAttribute('aria-hidden') === 'true') return false;
                    const cs = window.getComputedStyle(el);
                    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
                    if (parseFloat(cs.opacity || '1') <= 0.05) return false;
                    const rect = el.getBoundingClientRect();
                    return rect.width > 0 && rect.height > 0;
                }""",
                selector,
            )
        )

    def click_start(self) -> dict[str, Any]:
        self.page.locator("#btn-start").click()
        return self.wait_for_state(lambda s: s["phase"] == "playing", timeout_s=5.0)

    def open_chapters(self) -> None:
        if self.is_overlay_active("#overlay-title") and self.page.locator("#btn-chapters-title").is_visible():
            self.page.locator("#btn-chapters-title").click()
        elif self.is_overlay_active("#overlay-pause") and self.page.locator("#btn-chapters-pause").is_visible():
            self.page.locator("#btn-chapters-pause").click()
        elif self.is_overlay_active("#overlay-gameover") and self.page.locator("#btn-gameover-chapters").is_visible():
            self.page.locator("#btn-gameover-chapters").click()
        else:
            self.page.locator("#btn-chapters").click()
        self.wait_for_state(lambda _: self.is_overlay_active("#overlay-chapters"), timeout_s=3.0)

    def select_chapter(self, chapter_index: int) -> dict[str, Any]:
        if not self.is_overlay_active("#overlay-chapters"):
            self.open_chapters()
        self.page.locator(f"#btn-chapter-{chapter_index}").click()
        state = self.wait_for_state(
            lambda s: s["phase"] == "playing" and s["chapterIndex"] == chapter_index,
            timeout_s=5.0,
        )
        self.page.wait_for_timeout(120)
        return state

    def canvas_box(self) -> dict[str, float]:
        box = self.page.locator("#game-canvas").bounding_box()
        if not box or box["width"] <= 0 or box["height"] <= 0:
            raise AssertionError(f"Canvas bounding box invalid: {box!r}")
        return box

    def estimate_world_scale(self) -> float:
        if self._world_scale_cache is not None:
            return self._world_scale_cache
        box = self.canvas_box()
        return min(box["width"], box["height"]) / WORLD_W

    def world_to_screen(
        self, wx: float, wy: float, scale: Optional[float] = None
    ) -> tuple[float, float]:
        box = self.canvas_box()
        cx = box["x"] + box["width"] / 2.0
        cy = box["y"] + box["height"] / 2.0
        s = scale if scale is not None else self.estimate_world_scale()
        return (cx + (wx - WORLD_CX) * s, cy + (wy - WORLD_CY) * s)

    def screen_center(self) -> tuple[float, float, float]:
        box = self.canvas_box()
        return (
            box["x"] + box["width"] / 2.0,
            box["y"] + box["height"] / 2.0,
            min(box["width"], box["height"]),
        )

    def ring_point(self, angle_rad: float, radius_frac: float = 0.42) -> tuple[float, float]:
        """Compute screen coordinate on the brushed-brass Horizon Ring."""
        cx, cy, min_dim = self.screen_center()
        r = min_dim * radius_frac
        return (cx + math.cos(angle_rad) * r, cy + math.sin(angle_rad) * r)

    def drag_horizon_ring(
        self, start_rad: float, end_rad: float, steps: int = 16, radius_frac: float = 0.42
    ) -> None:
        sx, sy = self.ring_point(start_rad, radius_frac)
        self.page.mouse.move(sx, sy)
        self.page.mouse.down()
        for i in range(1, steps + 1):
            t = i / steps
            ang = start_rad + (end_rad - start_rad) * t
            px, py = self.ring_point(ang, radius_frac)
            self.page.mouse.move(px, py)
            self.page.wait_for_timeout(16)
        self.page.mouse.up()
        self.page.wait_for_timeout(200)

    def hold_key(self, key: str, duration_s: float) -> None:
        self.page.keyboard.down(key)
        try:
            self.page.wait_for_timeout(int(duration_s * 1000))
        finally:
            self.page.keyboard.up(key)

    def hold_keys(self, keys: list[str], duration_s: float) -> None:
        for k in keys:
            self.page.keyboard.down(k)
        try:
            self.page.wait_for_timeout(int(duration_s * 1000))
        finally:
            for k in reversed(keys):
                self.page.keyboard.up(k)

    def walk_chime_toward(
        self,
        tx: float,
        ty: float,
        tol: float = 28.0,
        timeout_s: float = 4.0,
        call_space: bool = False,
    ) -> dict[str, Any]:
        """Opaque-box closed-loop steering using only real WASD key holds."""
        held: set[str] = set()
        deadline = time.monotonic() + timeout_s
        last_space = 0.0
        state = self.snapshot()
        try:
            while time.monotonic() < deadline:
                state = self.snapshot()
                if state["phase"] != "playing":
                    break
                dx = tx - state["chime"]["x"]
                dy = ty - state["chime"]["y"]
                if math.hypot(dx, dy) <= tol:
                    break
                desired: set[str] = set()
                if dx > 10:
                    desired.add("KeyD")
                elif dx < -10:
                    desired.add("KeyA")
                if dy > 10:
                    desired.add("KeyS")
                elif dy < -10:
                    desired.add("KeyW")
                for k in list(held - desired):
                    self.page.keyboard.up(k)
                    held.discard(k)
                for k in desired - held:
                    self.page.keyboard.down(k)
                    held.add(k)
                if call_space and (time.monotonic() - last_space) > 0.75:
                    self.page.keyboard.press("Space")
                    last_space = time.monotonic()
                self.page.wait_for_timeout(45)
        finally:
            for k in list(held):
                self.page.keyboard.up(k)
        return self.snapshot()

    def rotate_sun_toward(
        self, target_rad: float, tol_rad: float = 0.14, timeout_s: float = 6.0
    ) -> dict[str, Any]:
        """Closed-loop Horizon Ring rotation using real Q/E holds and fine taps."""
        state = self.snapshot()
        if state["phase"] != "playing":
            return state
        if abs(angle_diff(target_rad, state["sunAngle"])) <= tol_rad:
            return state

        # Discover which key increases vs decreases sunAngle via a brief real tap.
        keys: Optional[tuple[str, str]] = getattr(self, "_sun_keys", None)
        if keys is None:
            before = state["sunAngle"]
            self.hold_key("KeyE", 0.04)
            state = self.snapshot()
            e_delta = angle_diff(state["sunAngle"], before)
            if abs(e_delta) < 1e-4:
                self.hold_key("KeyE", 0.06)
                state = self.snapshot()
                e_delta = angle_diff(state["sunAngle"], before)
            if abs(e_delta) >= 1e-4:
                keys = ("KeyE", "KeyQ") if e_delta > 0 else ("KeyQ", "KeyE")
                self._sun_keys = keys
            else:
                keys = ("KeyE", "KeyQ")
        inc_key, dec_key = keys

        coarse_rad = max(tol_rad * 2.5, 0.18)
        held: Optional[str] = None
        deadline = time.monotonic() + timeout_s
        try:
            while time.monotonic() < deadline:
                state = self.snapshot()
                if state["phase"] != "playing":
                    break
                diff = angle_diff(target_rad, state["sunAngle"])
                if abs(diff) <= tol_rad:
                    break
                want = inc_key if diff > 0 else dec_key
                if abs(diff) > coarse_rad:
                    if held != want:
                        if held is not None:
                            self.page.keyboard.up(held)
                        self.page.keyboard.down(want)
                        held = want
                    self.page.wait_for_timeout(35)
                else:
                    if held is not None:
                        self.page.keyboard.up(held)
                        held = None
                        self.page.wait_for_timeout(16)
                        continue
                    tap_s = min(max((abs(diff) / 1.65) * 0.70, 0.012), 0.040)
                    self.hold_key(want, tap_s)
                    self.page.wait_for_timeout(16)
        finally:
            if held is not None:
                self.page.keyboard.up(held)
        return self.snapshot()

    def capture_canvas_image(self) -> Image.Image:
        png = self.page.locator("#game-canvas").screenshot(type="png")
        return image_from_png(png)

    def capture_page_image(self) -> Image.Image:
        png = self.page.screenshot(type="png")
        return image_from_png(png)

    def save_screenshot(self, filename: str) -> Optional[pathlib.Path]:
        out_dir = get_screenshot_dir()
        if out_dir is None:
            return None
        path = out_dir / filename
        self.page.screenshot(path=str(path), type="png")
        return path

    def assert_no_errors(self, test_case: unittest.TestCase) -> None:
        test_case.assertEqual(
            self.console_errors, [], f"Unexpected console.error messages: {self.console_errors}"
        )
        test_case.assertEqual(
            self.page_errors, [], f"Unexpected pageerror exceptions: {self.page_errors}"
        )
        test_case.assertEqual(
            self.failed_requests, [], f"Unexpected failed requests: {self.failed_requests}"
        )
        test_case.assertEqual(
            self.external_requests,
            [],
            f"Unexpected external network requests (must be 100% offline): {self.external_requests}",
        )


# ---------------------------------------------------------------------------
# Base unittest class with shared Browser + per-test isolated Context
# ---------------------------------------------------------------------------


class BaseNoonmarkTest(unittest.TestCase):
    """Spins up one HTTP server & Chromium instance per test class, fresh Context per test."""

    _server: Optional[StaticRepoServer] = None
    _pw: Optional[Playwright] = None
    _browser: Optional[Browser] = None

    @classmethod
    def setUpClass(cls) -> None:
        super().setUpClass()
        if not target_exists():
            # Allow test methods to skip cleanly rather than launching Chromium unnecessarily.
            return
        if _PLAYWRIGHT_IMPORT_ERROR is not None:
            raise RuntimeError(
                f"Playwright is not available: {_PLAYWRIGHT_IMPORT_ERROR}"
            )
        cls._server = StaticRepoServer(PROJECT_ROOT)
        cls._server.start()
        cls._pw = sync_playwright().start()
        cls._browser = cls._pw.chromium.launch(headless=True)

    @classmethod
    def tearDownClass(cls) -> None:
        if cls._browser is not None:
            cls._browser.close()
            cls._browser = None
        if cls._pw is not None:
            cls._pw.stop()
            cls._pw = None
        if cls._server is not None:
            cls._server.stop()
            cls._server = None
        super().tearDownClass()

    def setUp(self) -> None:
        super().setUp()
        require_target_or_skip(self)
        self._contexts: list[BrowserContext] = []

    def tearDown(self) -> None:
        for ctx in reversed(getattr(self, "_contexts", [])):
            ctx.close()
        self._contexts.clear()
        super().tearDown()

    def new_session(
        self,
        viewport: Optional[dict[str, int]] = None,
        has_touch: bool = False,
        device_scale_factor: float = 1.0,
        init_script: Optional[str] = None,
        navigate: str = "http",
    ) -> NoonmarkSession:
        assert self._browser is not None and self._server is not None
        vp = viewport or {"width": 1280, "height": 720}
        ctx = self._browser.new_context(
            viewport=vp,
            has_touch=has_touch,
            device_scale_factor=device_scale_factor,
        )
        self._contexts.append(ctx)
        if init_script:
            ctx.add_init_script(init_script)
        page = ctx.new_page()
        page.set_default_timeout(8000)
        session = NoonmarkSession(page, self._server.base_url)
        if navigate == "http":
            session.goto_http()
        elif navigate == "file":
            session.goto_file()
        return session

    def assertCanvasNotBlank(self, img: Image.Image, label: str = "canvas") -> None:
        stddev = image_channel_stddev(img)
        self.assertGreater(
            stddev,
            3.0,
            f"Expected non-blank {label} rendering (stddev > 3.0), got {stddev:.2f}",
        )

    def assertCanvasChanged(
        self,
        before: Image.Image,
        after: Image.Image,
        min_mean: float = 0.2,
        label: str = "interaction",
    ) -> float:
        delta = image_diff_mean(before, after)
        self.assertGreaterEqual(
            delta,
            min_mean,
            f"Expected visible canvas pixel change after {label} (mean diff >= {min_mean}), got {delta:.4f}",
        )
        return delta
