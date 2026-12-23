# TEST_READY.md — NOONMARK Opaque-Box E2E Suite Ready

**Status:** **AUTHORED & DRY-RUN VERIFIED** *(live Chromium browser pass awaits M4 generating `/home/antigravity/index.html`)*  
**Total Discovered Tests:** **37 tests** across 4 tiers (`py_compile` clean, `unittest` discovery verified, pure helpers + `StaticRepoServer` verified)

## Runner Commands
```bash
# Single command to run all 4 tiers against /home/antigravity/index.html:
python3 tests/e2e/run_all.py

# Strict CI/M5 mode (fails instead of skipping if index.html is missing) + screenshot capture:
python3 tests/e2e/run_all.py --require-target --screenshots-dir <output_dir> -v

# Syntax, import & discovery check (safe before M4 builds index.html):
python3 tests/e2e/run_all.py --check-only

# Run a single tier (1, 2, 3, or 4):
python3 tests/e2e/run_all.py --tier 1
```

## Suite Breakdown
| Tier | File | Tests | Scope |
|---|---|---:|---|
| **Tier 1** | `tests/e2e/test_tier1_features.py` | 15 | Isolated happy-path coverage (HTTP + `file://` Title diorama, Start/DPR, Sun keys/wheel/drag, Chime WASD/Arrows/click, `Space` Call, Ch. 3 mirror snap & `beamOnly` bell charge, Pause/Resume, Mute, Restart, Chapter Select, Anti-Cliché DOM/CSS/palette audit) |
| **Tier 2** | `tests/e2e/test_tier2_boundaries.py` | 9 | Courtyard clamping (`COURTYARD_R = 370`), sun angle `0 ↔ 2π` wrap-around, read-only `window.__GAME_STATE__` integrity, zero-input idle safety & frame-1 shade invariant across all 8 chapters, rapid key spam stability, `blur`/`visibilitychange` auto-pause, blocked `localStorage` fallback, responsive viewports (`1280×720`, `800×600`, `390×844` touch), entity verification across all 8 chapters |
| **Tier 3** | `tests/e2e/test_tier3_interactions.py` | 8 | Simultaneous sun+Chime control, pause-while-held anti-drift, mute persistence across restart & chapter switch, Ch. 2 olive shade bell exposure, Ch. 6 patrolling automaton + mirror interaction, Ch. 7 sandstone shutter toggle + `beamOnly` wax seal safety, `localStorage` persistence across full `page.reload()`, `file://` gameplay parity |
| **Tier 4** | `tests/e2e/test_tier4_scenarios.py` | 5 | Complete Ch. 1 playthrough (`Dawn Cloister` → `#overlay-clear` → Ch. 2), intentional moth loss → *Dusk Curtain* game over → `R` restart, multi-chapter visual screenshot tour (8 PNGs when `--screenshots-dir` set), keyboard-only accessibility session, sustained Ch. 8 Copper Eclipse Solar Flare stress session |
| **Shared** | `tests/e2e/conftest_helpers.py` | — | Ephemeral `ThreadingHTTPServer`, isolated per-test Playwright `BrowserContext`, read-only `window.__GAME_STATE__` reader, Pillow variance & `ImageChops.difference` helpers, real-input closed-loop steering helpers |

## Feature Coverage Checklist
- [x] Title live diorama (`http://127.0.0.1` and `file:///home/antigravity/index.html`)
- [x] Zero `console.error`, zero `pageerror`, zero failed requests, zero external URLs
- [x] Anti-cliché DOM/CSS audit (no external fonts/CDNs, no Tailwind, no purple-on-dark, no grid backgrounds, no biscuit pills, no gradient `<h1>` text fill)
- [x] Start Game, canvas sizing, and DPR ≤ 2 rendering
- [x] Horizon Ring sun rotation (keyboard `Q`/`E`, `[`/`]`, `Z`/`X`; mouse wheel; outer brass ring drag)
- [x] Keeper's Chime movement (`WASD`, Arrow keys, flagstone click, courtyard clamp)
- [x] `Space` Chime Call & visual/state feedback
- [x] Bronze Mirror `22.5°` snap-rotation & `beamOnly` Vesper Bell beam charge (Ch. 3)
- [x] Pause / Resume (`P`, `Escape`, `#btn-pause`, `#btn-resume`), blur/visibility auto-pause, anti-stuck-key release
- [x] Audio Mute toggle (`M`, `#btn-mute`), persistence across restart/chapters/reload, blocked `localStorage` fallback
- [x] Instant Restart (`R`, `#btn-restart`) & clean reset of moths/bells/flares
- [x] Chapter Select (`#btn-chapters`, `#btn-chapter-0..7`, `#btn-chapters-close`) across all 8 chapters
- [x] Chapter-specific entities: Cistern + Mirror (Ch. 3), Wax Seals (Ch. 4/7), Glass (Ch. 5), Automatons (Ch. 6/7/8), Shutters (Ch. 7), Solar Flares + 3 Mirror-Arms (Ch. 8)
- [x] Responsive viewports (`1280×720`, `800×600`, `390×844` with `has_touch=True` & `#touch-controls`)
- [x] Read-only `window.__GAME_STATE__` integrity (no cheats, no state mutation)
- [x] Tier 4 screenshot capture (`--screenshots-dir`): `01_title_desktop.png`, `02_ch1_dawn_cloister.png`, `03_ch3_bronze_cistern.png`, `04_ch5_glass_conservatory.png`, `05_ch6_walking_pillars.png`, `06_ch8_copper_eclipse.png`, `07_pause_overlay.png`, `08_mobile_390x844.png`

## Pending Live Gate
Live Chromium execution against the built game is intentionally pending M4 generating `/home/antigravity/index.html`. Once built, M5 should run:
```bash
python3 tests/e2e/run_all.py --require-target --screenshots-dir <artifact_dir> -v
```
