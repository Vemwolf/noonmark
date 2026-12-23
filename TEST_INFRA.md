# TEST_INFRA.md — Opaque-Box E2E Test Infrastructure
## NOONMARK: The Sundial Courtyard

## 1. Philosophy & Integrity Guarantees
This End-to-End (E2E) test suite verifies **NOONMARK: The Sundial Courtyard** strictly as a real player experiences it — through a live headless Chromium browser driven exclusively by real keyboard presses, mouse movements/clicks/drags/wheel scrolls, touch-enabled mobile viewports, and semantic DOM interactions.

### Strict Rules
1. **Opaque-Box Only:** Zero imports from `src/` or assumptions about internal module structure. Every assertion is derived solely from `ORIGINAL_REQUEST.md`, `GAME_PROPOSAL.md`, and `PROJECT.md`'s public contracts (DOM IDs, keyboard/pointer controls, visual output, and the read-only `window.__GAME_STATE__` getter).
2. **Zero Cheats / Zero State Mutation:** Tests never assign to game state, call internal functions, skip chapters via globals, or alter timers. Even end-to-end Chapter 1 completion and intentional Moth Loss are executed through real closed-loop user inputs (`WASD`, `Q`/`E`, `Space`, DOM clicks).
3. **Pixel & Error Verification:** Every visual response is verified programmatically via **Pillow (`PIL`)** image variance and `ImageChops.difference` checks alongside zero `console.error`, zero `pageerror`, zero failed network requests, and zero external HTTP requests (offline `file://` parity).
4. **Test Isolation:** Each test method runs inside a fresh Playwright `BrowserContext` and `Page` with clean `localStorage` and listeners, avoiding cross-test pollution or ordering dependencies.

---

## 2. Feature Inventory & Tier Mapping
Every player-facing feature from `PROJECT.md` and `GAME_PROPOSAL.md` maps directly to at least one automated E2E test tier:

| # | Feature / Contract | Tier 1 (Happy Path) | Tier 2 (Boundaries) | Tier 3 (Interactions) | Tier 4 (Scenarios) |
|---|---|---|---|---|---|
| 1 | Title Live Diorama (`http://` & `file://`) | `test_title_diorama_http_load`, `test_title_diorama_file_url_load` | — | `test_file_url_gameplay_parity` | `test_scenario_3_multi_chapter_tour_screenshots` |
| 2 | Offline / Zero External Requests & Anti-Cliché UI | `test_anti_cliche_dom_and_palette` | — | — | — |
| 3 | Start Game, Canvas Sizing & DPR Rendering | `test_start_game_canvas_and_dpr` | `test_responsive_viewports_desktop_compact_mobile` | — | `test_scenario_1_chapter1_complete_playthrough` |
| 4 | Horizon Ring Sun Rotation (Keys, Wheel, Drag) | `test_sun_rotation_keyboard_aliases`, `test_sun_rotation_mouse_wheel`, `test_sun_rotation_ring_drag` | `test_sun_angle_wrap_around_continuity` | `test_sun_rotation_with_simultaneous_chime_movement` | `test_scenario_1`, `test_scenario_5` |
| 5 | Keeper's Chime Movement (`WASD`, Arrows, Click) | `test_chime_movement_wasd_and_arrows`, `test_chime_movement_flagstone_click` | `test_chime_courtyard_boundary_clamp` | `test_pause_clears_held_keys_no_drift` | `test_scenario_1`, `test_scenario_2`, `test_scenario_4` |
| 6 | Chime Call (`Space`) & Interact Feedback | `test_chime_call_space_feedback` | `test_rapid_spam_inputs_stability` | — | `test_scenario_2` |
| 7 | Bronze Mirror Snap Rotation & Ray Beam (`beamOnly`) | `test_chapter3_mirror_flip_and_beam_charge` | `test_all_eight_chapters_load_with_expected_entities` | `test_chapter6_automaton_and_mirror_interaction` | `test_scenario_3` |
| 8 | Cistern Water Pool (Ch. 3) | `test_chapter3_mirror_flip_and_beam_charge` | `test_all_eight_chapters_load_with_expected_entities` | — | `test_scenario_3` |
| 9 | Wax Seals (Ch. 4 & Ch. 7) | — | `test_all_eight_chapters_load_with_expected_entities` | `test_chapter7_shutter_toggle_and_seal_interaction` | — |
| 10 | Tinted Conservatory Glass (Ch. 5 & Ch. 8) | — | `test_all_eight_chapters_load_with_expected_entities` | — | `test_scenario_3`, `test_scenario_5` |
| 11 | Walking Brass Automatons (Ch. 6, 7, 8) | — | `test_all_eight_chapters_load_with_expected_entities` | `test_chapter6_automaton_and_mirror_interaction` | `test_scenario_3`, `test_scenario_5` |
| 12 | Pushable Sandstone Shutters (Ch. 7) | — | `test_all_eight_chapters_load_with_expected_entities` | `test_chapter7_shutter_toggle_and_seal_interaction` | — |
| 13 | Chapter 8 Finale & Solar Flare Telegraph | — | `test_all_eight_chapters_load_with_expected_entities` | — | `test_scenario_5_chapter8_sustained_stress_session` |
| 14 | Pause & Resume (`P`, `Escape`, HUD buttons) | `test_pause_and_resume_controls` | `test_blur_and_visibilitychange_auto_pause`, `test_rapid_spam_inputs_stability` | `test_pause_clears_held_keys_no_drift` | `test_scenario_4` |
| 15 | Mute Toggle (`M`, `#btn-mute`) | `test_audio_mute_toggle` | — | `test_mute_persists_across_restart_and_chapter_switch`, `test_localstorage_persistence_across_reload` | — |
| 16 | Instant Restart (`R`, `#btn-restart`) | `test_instant_restart_resets_chapter` | `test_rapid_spam_inputs_stability` | `test_mute_persists_across_restart_and_chapter_switch` | `test_scenario_2`, `test_scenario_4` |
| 17 | Chapter Select Overlay (`#btn-chapter-0..7`) | `test_chapter_select_overlay_navigation` | `test_all_eight_chapters_load_with_expected_entities` | `test_mute_persists_across_restart_and_chapter_switch` | `test_scenario_3`, `test_scenario_4` |
| 18 | Zero-Input Idle Shade Safety (Ch. 1–8) | — | `test_zero_input_idle_safety_all_chapters` | — | — |
| 19 | Blocked `localStorage` Resilience | — | `test_blocked_localstorage_graceful_fallback` | — | — |
| 20 | Responsive Layout & Mobile Touch Bar | — | `test_responsive_viewports_desktop_compact_mobile` | — | `test_scenario_3` |
| 21 | Chapter Clear, Mastery Marks & Next Chapter | — | — | — | `test_scenario_1_chapter1_complete_playthrough` |
| 22 | Game Over (*Dusk Curtain*) & Retry | — | — | — | `test_scenario_2_moth_loss_gameover_and_restart` |
| 23 | Keyboard-Only Accessibility Flow | — | — | — | `test_scenario_4_keyboard_only_accessibility_session` |
| 24 | Read-Only `window.__GAME_STATE__` Contract | Verified across all tiers | Verified across all tiers | Verified across all tiers | Verified across all tiers |

---

## 3. Test Architecture
- **Runtime:** Python `3.12+` with stdlib `unittest` and `http.server.ThreadingHTTPServer` (zero `pytest` dependency).
- **Browser Engine:** Playwright (`sync_playwright`, Chromium headless via `PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright`).
- **Visual Analysis:** Pillow (`PIL.Image`, `ImageChops.difference`, `ImageStat.Stat`).
- **Directory Layout:**
  ```text
  tests/e2e/
  ├── conftest_helpers.py       # Ephemeral HTTP server, Playwright session, Pillow helpers, base test case
  ├── test_tier1_features.py    # Tier 1: Isolated happy-path feature & visual anti-cliché tests
  ├── test_tier2_boundaries.py  # Tier 2: Boundaries, wrap-around, idle safety, viewports, error resilience
  ├── test_tier3_interactions.py# Tier 3: Pairwise cross-feature combos, reload persistence, file:// parity
  ├── test_tier4_scenarios.py   # Tier 4: Real-world playthrough, loss/retry, screenshot tour, kbd-only, stress
  └── run_all.py                # Unified CLI runner (--tier, --check-only, --screenshots-dir, --require-target)
  ```

### Running the Suite
```bash
# Syntax, import & discovery dry-run (safe even before index.html exists):
python3 tests/e2e/run_all.py --check-only

# Full live E2E run across all 4 tiers:
python3 tests/e2e/run_all.py

# Full live E2E run requiring index.html to exist + saving key PNGs for visual inspection:
python3 tests/e2e/run_all.py --require-target --screenshots-dir /path/to/screenshots

# Run a single tier:
python3 tests/e2e/run_all.py --tier 1
```

---

## 4. Tier 4 Real-World Scenarios
1. **Complete Chapter 1 Playthrough (`Dawn Cloister` → Clear → Ch. 2):** Starts from Title, rotates the Horizon Ring with real `Q`/`E` holds to expose `b1` while protecting the flock, waits for `b1` to light and unlock the North Archway, steers the flock into `(500, 165)` with closed-loop `WASD`/`Space` inputs, asserts `#overlay-clear` & `#clear-marks`, clicks `#btn-next-chapter`, and asserts Chapter 2 loads cleanly.
2. **Intentional Moth Loss → Dusk Curtain Game Over → Instant Restart:** Lures the flock out into direct noon sunlight using real movement + `Space` sprint override until all 3 moths scorch, asserts `#overlay-gameover` & `#gameover-reason`, presses `R` (or `#btn-retry`), and verifies full clean reset (`phase === 'playing'`, 3 living moths at `heat === 0`, bells reset).
3. **Multi-Chapter Visual Tour & Screenshot Capture:** Captures PNG screenshots of Title, Ch. 1, Ch. 3, Ch. 5, Ch. 6, Ch. 8 Finale, Pause overlay, and Mobile (`390×844`) — asserting non-blank distinct frames via Pillow and saving PNGs when `--screenshots-dir` is supplied.
4. **Keyboard-Only Accessibility Session:** Navigates Title → Start → Play → Rotate Sun → Move Chime → Pause → Chapters → Switch Chapter → Restart strictly via keyboard events (`Tab`/`Enter`/`Space`/`Q`/`E`/`WASD`/`P`/`Escape`/`R`), zero mouse clicks.
5. **Sustained Chapter 8 Finale Stress Session:** Runs active rapid sun sweeping and Chime dashing across *The Shattered Gnomon* long enough to observe the Copper Eclipse Solar Flare telegraph cycle (`flareWarning`/`flareActive`), confirming zero errors, bounded responsiveness, animated automatons, and clean restart.

---

## 5. Coverage Thresholds & Release Gate
- **Pass Rate:** `100%` passing across Tiers 1–4 when executed against the built `/home/antigravity/index.html` (`--require-target`).
- **Errors:** `0` `console.error`, `0` `pageerror`, `0` `requestfailed`, `0` external network requests.
- **Visual Sanity:** Every captured canvas frame has Pillow channel stddev `> 3.0` (non-blank); every input-response test demonstrates non-zero pixel difference (`mean >= 0.20`).
- **Read-Only State Integrity:** `window.__GAME_STATE__` is strictly frozen/read-only (verified directly in Tier 2 that direct property assignment does not mutate state).
