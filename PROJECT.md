# Project: NOONMARK — The Sundial Courtyard

## Overview
*NOONMARK: The Sundial Courtyard* is a sunlit, mostly-2D kinetic sun-and-shadow puzzle-escort web game built in pure HTML, Vanilla CSS, and JavaScript (Canvas 2D + Web Audio API) with zero external dependencies and packaged as a single, offline, `file://`-compatible `/home/antigravity/index.html`.

Players rotate a coastal monastery's brushed-brass **Horizon Ring** to swing real-time architectural shadows across travertine courtyards — sheltering fragile paper-winged **Ink-Moths** in cool engraved shade while exposing **Bronze Mirrors**, tinted conservatory glass, and **Vesper Bells** to golden noon beams across 8 handcrafted chapters spanning Dawn to Eclipse Finale (*The Shattered Gnomon*).

## Architecture
- **Modular ESM source under `/home/antigravity/src/`**, bundled by zero-dependency `/home/antigravity/scripts/build.mjs` (scoped module-registry classic IIFE + inlined Vanilla CSS) into `/home/antigravity/index.html`.
- **Zero external network dependencies**: offline system font stacks, 100% procedural Canvas 2D visuals, zero-asset Web Audio API synthesizer.
- **Pure headless simulation (`src/sim/`)**: zero DOM/Canvas/Audio/`window`/`Math.random()`. Fixed timestep `1/60s` (`dt <= 0.05s`, max 5 steps/frame). Seeded `mulberry32` PRNG stored on state.
- **Unified shadow geometry**: single `getShadowPrimitives(level, sun)` function drives BOTH exact `isPointInShade(x, y)` collision AND the offscreen overlap-free union `shadowCanvas` renderer.
- **Deterministic analytical mirror ray-casting**: exact 2D ray-segment intersections, max 3 bounces (impossible to infinite-loop).
- **Read-only inspection hook**: `Object.defineProperty(window, '__GAME_STATE__', { get: () => Object.freeze(getReadOnlySnapshot(state)), configurable: false })` — strictly read-only, zero cheat/skip/mutator hooks.

## Curated HSL Palette & Anti-Cliché Design System
- Outer coastal sea wash: `hsl(202, 26%, 64%)` → parchment frame `hsl(36, 36%, 88%)`
- Sunlit travertine floor: `hsl(40, 44%, 83%)`, stone variants `hsl(37, 36%, 76%)`, mortar `hsl(33, 22%, 62%)`
- Cool cast shadow (zero purple): `hsl(208, 28%, 27%)` at `~0.58` alpha with subtle diagonal halftone/stipple engraving
- Terracotta walls/roofs: `hsl(18, 48%, 52%)`
- Olive canopies: `hsl(86, 22%, 38%)` lit / `hsl(92, 24%, 24%)` shaded
- Brushed brass hardware: `hsl(42, 62%, 52%)` lit / `hsl(36, 48%, 34%)` aged
- Moth-Lanterns: `hsl(45, 78%, 94%)` wings / `hsl(35, 88%, 62%)` warm tallow core
- Veridian glass (cools/heals moth heat): `hsl(156, 38%, 46%)` | Amber glass (2× bell charge beam): `hsl(34, 82%, 58%)`
- Cistern water pools: `hsl(192, 34%, 52%)` (reflective hazard for moths, allows beams to cross)
- Espresso-walnut UI ink: `hsl(28, 24%, 18%)`
- Offline font stacks:
  - Display serif: `"Iowan Old Style", "Palatino Linotype", "Bitstream Charter", "Liberation Serif", Georgia, serif`
  - UI sans: `"Avenir Next", "Segoe UI", "Liberation Sans", "DejaVu Sans", system-ui, sans-serif`
  - Numeric/HUD mono (`tabular-nums`): `"Liberation Mono", "DejaVu Sans Mono", ui-monospace, monospace`
- Strict forbidden tropes (ZERO permitted): purple-on-dark, glowing colored border accents, grid backgrounds, headline biscuit pills, gradient keyword text fills, over-nested cards, textureless flat fills, dashboard overuse, placeholder assets.

## Code Layout
```text
/home/antigravity/
├── index.html                  # Generated self-contained deliverable (DO NOT hand-edit)
├── GAME_PROPOSAL.md            # Complete game proposal + independent achievability review
├── PROJECT.md                  # Living master architecture & milestone document
├── TEST_INFRA.md               # E2E testing track specification (owned by E2E Orchestrator)
├── TEST_READY.md               # Published when E2E Tiers 1-4 suite is complete
├── package.json                # { "type": "module", "scripts": { "build", "test", "verify" } } (0 deps)
├── scripts/
│   └── build.mjs               # Zero-dependency CSS+JS scoped IIFE bundler → ./index.html
├── src/
│   ├── template.html           # Semantic HTML shell with inline build markers, single <h1>, unique IDs
│   ├── styles/
│   │   ├── tokens.css          # HSL palette, offline typography, spacing, radii, shadows, motion tokens
│   │   └── main.css            # 100dvh viewport, minimalist HUD, parchment overlays, responsive rules
│   ├── sim/                    # PURE HEADLESS SIMULATION (zero DOM/Canvas/Audio/Math.random)
│   │   ├── constants.js        # Fixed dt, logical world dimensions, tuning, reach invariants
│   │   ├── rng.js              # Seeded PRNG (mulberry32)
│   │   ├── geometry.js         # Vector/segment math, getShadowPrimitives(), isPointInShade(), castBeams()
│   │   ├── levels.js           # All 8 handcrafted Dawn-to-Eclipse chapters (data-driven)
│   │   ├── state.js            # createInitialState(), loadChapterState(), getReadOnlySnapshot()
│   │   └── step.js             # stepGame(state, input, dt) → state mutations + semantic events
│   ├── render/                 # Canvas 2D visual craft (read-only state consumption)
│   │   ├── textures.js         # Offscreen travertine, ashlar stone, brushed brass, stipple, vignette caches
│   │   ├── camera.js           # Uniform world↔screen projection, screenToWorld(), trauma shake
│   │   ├── particles.js        # Fixed-capacity pooled particle buffer (motes, petals, sparks, ripples)
│   │   └── renderer.js         # Layered 2D compositing, union shadow pass, beams, entities, diegetic cues
│   ├── audio/
│   │   └── synth.js            # Zero-asset Web Audio API synth, solar drone, Lydian FM bells, cooldowns
│   ├── platform/
│   │   ├── input.js            # Unified keyboard + pointer (Horizon Ring drag, click chime/mirror) + touch
│   │   ├── storage.js          # Versioned try/catch localStorage wrapper (marks, best scores, muted)
│   │   └── loop.js             # rAF fixed-timestep accumulator, dt clamp, blur/hidden pause guard
│   └── main.js                 # Composition root: wires sim, renderer, audio, input, storage, HUD, hook
└── tests/
    ├── sim.test.mjs            # node:test deterministic simulation, geometry, ray-cast, solvability suite
    ├── build.test.mjs          # Validates self-contained index.html (0 external URLs, valid JS, unique IDs)
    └── e2e/                    # Opaque-box Playwright Python E2E suite (Tiers 1-4 + Pillow visual checks)
```

## Feature Inventory
Every feature derived from `ORIGINAL_REQUEST.md` and Survey Explorers 1–3 is assigned a milestone (none unassigned).

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Complete Game Proposal | Full design doc: intro, genre, mechanics, controls, visual/audio, story/synopsis/arc, 8 chapters, scoring, win/lose | M1 | ORIGINAL_REQUEST, Explorer 2 |
| 2 | Achievability Review | Independent verification of proposal feasibility, math, scope, offline packaging, anti-cliché rules | M1 | ORIGINAL_REQUEST, Explorer 3 |
| 3 | Zero-Dep Single-HTML Build | `scripts/build.mjs` scoped IIFE + inline CSS bundler outputting offline `file://`-safe `/home/antigravity/index.html` | M2 | ORIGINAL_REQUEST, Explorers 1 & 3 |
| 4 | Pure Headless Fixed-Step Sim | `src/sim/` with `1/60s` step, `dt` clamp, seeded `mulberry32` PRNG, semantic event queue, explicit FSM | M2 | Explorer 3 |
| 5 | Unified Shadow Geometry | Shared `getShadowPrimitives(level, sun)` + `isPointInShade(x, y)` for pillars, walls, olive canopies, shutters, automatons | M2 | Explorer 2 |
| 6 | Horizon Ring Sun Control | 360° rotatable sun azimuth swinging shadows live + elevation palette per chapter | M2, M3, M4 | Explorer 2 |
| 7 | Ink-Moth Flocking & Heat | Paper-winged moths following Keeper's Chime with shade-rim guardrail, sun-heat arc, cooling, ember loss | M2, M3 | Explorer 2 |
| 8 | Bronze Mirror Ray-Casting | Interactive rotatable mirrors bouncing light beams (max 3 bounces, zero infinite loops) | M2, M3 | Explorer 2 |
| 9 | Cistern Water Pools | Reflective hazard pools (dangerous for moths, transparent to light beams) | M2, M3 | Explorer 2 |
| 10 | Tinted Conservatory Glass | Veridian glass (cools/heals moths) & Amber glass (2× Vesper Bell beam charge) | M2, M3 | Explorer 2 |
| 11 | Walking Brass Automatons | Patrolling clockwork constructs casting moving shadow bridges along inlaid tracks | M2, M3 | Explorer 2 |
| 12 | Pushable Sandstone Shutters | Interactive sliding shutters players reposition via Chime push/toggle to sculpt shade | M2, M3 | Explorer 2 |
| 13 | Vesper Bells, Wax Seals & Archway | Solar-charged bells unlocking Cloister Archway; wax seals melted by light beams | M2, M3 | Explorer 2 |
| 14 | 8 Handcrafted Chapters + Finale | Dawn Cloister through Copper Eclipse *The Shattered Gnomon* (solar flares, 3 mirror-arms, Great Bell) | M2, M3 | Explorer 2 |
| 15 | Mastery Marks & Persistence | 3 marks/chapter (Archway, Unbroken Flock, Swift Solstice), `try/catch` `localStorage` | M2, M4 | Explorers 2 & 3 |
| 16 | Procedural Offscreen Textures | Travertine grain, jittered ashlar flagstones, brushed brass, woodcut shadow stipple, vignette cache | M3 | Explorers 2 & 3 |
| 17 | Layered 2.5D Canvas Renderer | DPR≤2, union `shadowCanvas`, beams, swaying canopies, animated moths, dust motes, petals, camera shake | M3 | Explorers 2 & 3 |
| 18 | Zero-Asset Web Audio Synth | Solar-angle chord drone, brass ticks, wing flutter, sizzle, stone scrape, Lydian FM bells, mute ramp, headless fallback | M4 | Explorers 2 & 3 |
| 19 | Unified Input & Lifecycle | Keyboard + Mouse drag/wheel + Touch, press buffer, `preventDefault`, blur auto-pause, ResizeObserver, zero-leak restart | M4 | Explorer 3 |
| 20 | Anti-Cliché Responsive UI Shell | Semantic HTML, offline fonts, live title diorama, minimal corner HUD, parchment overlays, `1280×720` & `390×844` | M4 | ORIGINAL_REQUEST, Explorers 1-3 |
| 21 | Opaque-Box E2E Suite (Tiers 1–4) | Independent Playwright Python + Pillow test suite covering every feature, boundary, combo, and scenario | E2E Track | Project Pattern |
| 22 | Integration, Visual QA & Tier-5 Hardening | Pass 100% E2E Tiers 1–4, visual screenshot audit, Tier-5 adversarial hardening, Whole-Project Forensic Audit | M5 | Project Pattern |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Proposal & Achievability Review | Complete `GAME_PROPOSAL.md` + independent achievability/anti-cliché audit | Survey | DONE (`GAME_PROPOSAL.md` verified: 24/24 moth rim shade, 0 auto-clears, Ch. 8 orbit clear, 0 TBD/URL) |
| M2 | Build System & Headless Sim Core | `package.json`, `scripts/build.mjs`, `src/sim/**`, `tests/sim.test.mjs`, `tests/build.test.mjs` | M1 | DONE (32/32 pass, CLEAN audit, all 8/8 solvable zero-cheat) |
| M3 | Procedural Canvas 2D Renderer | `src/render/**` (textures, camera, particles, layered renderer, diegetic UI) | M2 | DONE (mock render 6095 drawCalls, 0 NaN/shadowBlur, deep-frozen state) |
| M4 | Audio, Platform, UI Shell & Bundle | `src/audio/**`, `src/platform/**`, `src/styles/**`, `src/template.html`, `src/main.js`, `/home/antigravity/index.html` | M2 | DONE (code verified; live bundle generated in M5) |
| E2E | E2E Testing Track (Tiers 1–4) | `TEST_INFRA.md`, `tests/e2e/**`, `TEST_READY.md` | M1 | DONE (37 tests authored & check-only passed; live run in M5) |
| M5 | Final Verification & Hardening | 100% E2E pass (T1–T4), visual screenshot audit, Tier-5 adversarial hardening, Whole-Project Audit | M3, M4, E2E | DONE (34/34 unit/build, 37/37 live E2E, 11 PNGs verified, Tier-5 hardened, CLEAN audit; SHA-256 `3e0c7d35...fbbb`) |

## Interface Contracts

### Coordinate System & World Units
- Logical courtyard canvas space: `WORLD_W = 1000`, `WORLD_H = 1000`, courtyard center `(500, 500)`, playable octagonal/circular courtyard radius `COURTYARD_R = 370`, brushed-brass Horizon Ring radius `RING_INNER_R = 392`, `RING_OUTER_R = 448`.
- Sun angle `sunAngle` in radians (`0` = East, `PI/2` = South, `PI` = West, `3*PI/2` = North). Sun direction vector `L = (cos(sunAngle), sin(sunAngle))`. Shadow casts along `-L`.

### `src/sim/` ↔ `src/render/`, `src/audio/`, `src/main.js`
- `createInitialState(seed = 1337, savedProgress = null)` → fresh `GameState` in phase `'title'` (live diorama of Chapter 1).
- `loadChapterState(state, chapterIndex)` → resets chapter entities, bells, moths, chime, timers, events, keeps `savedProgress` & `muted`.
- `stepGame(state, input, dt)` → mutates `state` strictly deterministically for one fixed tick (`dt = 1/60`), pushes semantic events to `state.events` (capped at 64).
- `input` shape: `{ sunDeltaRad, sunTargetRad, chimeMoveX, chimeMoveY, chimeTargetWorld, actionPressed, interactTargetWorld, pushShutterDir, pausePressed, restartPressed, mutePressed }`
  - `sunTargetRad`: number | null (from dragging Horizon Ring directly to an angle)
  - `sunDeltaRad`: number (from `Q`/`E`, `[`/`]`, `Z`/`X`, wheel, touch `↺`/`↻`)
  - `chimeMoveX/Y`: `-1..1` (from `WASD`/Arrow keys)
  - `chimeTargetWorld`: `{x, y} | null` (from clicking/tapping courtyard flagstone)
  - `actionPressed`: boolean (edge-triggered `Space` — Chime Call or flip nearest mirror/shutter within `90px`)
- `getShadowPrimitives(level, dynamicState, sunAngle)` → `{ polygons: Array<Array<{x,y}>>, circles: Array<{x,y,r}>, capsules: Array<{ax,ay,bx,by,r}> }` — consumed identically by BOTH `isPointInShade` and `renderer.js`!
- `isPointInShade(px, py, primitives)` → boolean.
- `castLightBeams(level, dynamicState, sunAngle, primitives)` → `Array<{ x1, y1, x2, y2, tint: 'gold'|'veridian'|'amber', power: number, bounceIndex: number, hitType: string }>`
- `drainEvents(state)` → returns and clears `state.events` array.
- `getReadOnlySnapshot(state)` → JSON-serializable plain object exposed via read-only getter `window.__GAME_STATE__`:
  `{ phase, tick, chapterIndex, chapterCount, chapterTitle, sunAngle, sunElevation, chime: {x, y}, moths: [{id, x, y, heat, alive, rescued, inShade, cooling}], bells: [{id, x, y, charge, lit, beamOnly}], mirrors: [{id, x, y, angle}], waxSeals: [{id, x, y, melted, beamOnly, meltProgress}], shutters: [{id, x, y, w, h, pos}], automatons: [{id, x, y, angle}], archwayOpen, flareActive, flareWarning, flareTimer, flareCooldown, score, totalMarks, chapterMarks, timeElapsed, sunRotations, paused, muted, viewport: {w, h}, dpr }`

### Semantic DOM IDs (`src/template.html` ↔ `src/main.js` ↔ E2E Tests)
- `<canvas id="game-canvas" aria-label="Noonmark Sundial Courtyard">`
- Title overlay (`#overlay-title`): `<h1 id="game-title">NOONMARK</h1>`, `#btn-start`, `#btn-continue` (shown if saved progress exists), `#btn-chapters-title`
- Minimal Corner HUD (`#hud`): `#hud-chapter`, `#hud-moths`, `#hud-bells`, `#hud-time`, `#btn-restart`, `#btn-mute`, `#btn-pause`, `#btn-chapters`
- Pause overlay (`#overlay-pause`): `#btn-resume`, `#btn-restart-pause`, `#btn-chapters-pause`, `#btn-title-pause`
- Chapter Select overlay (`#overlay-chapters`): `#chapter-list` (buttons `#btn-chapter-0` .. `#btn-chapter-7`), `#btn-chapters-close`
- Chapter Clear overlay (`#overlay-clear`): `#clear-title`, `#clear-marks`, `#clear-stats`, `#btn-next-chapter`, `#btn-replay-chapter`
- Victory overlay (`#overlay-victory`): `#victory-stats`, `#btn-play-again`, `#btn-victory-chapters`
- Game Over overlay (`#overlay-gameover`): `#gameover-reason`, `#btn-retry`, `#btn-gameover-chapters`
- Live status announcements: `#aria-status` (`aria-live="polite"`)
- Optional mobile hint/controls bar (`#touch-controls`, visible on coarse pointer / narrow viewports): `#btn-touch-sun-ccw`, `#btn-touch-sun-cw`, `#btn-touch-action`

### `src/render/` ↔ `src/main.js`
- `createRenderer(canvas)` → `{ resize(cssW, cssH, dpr), screenToWorld(clientX, clientY), getRingMetrics(), render(state, alpha, dt, events) }`
  - `getRingMetrics()` returns `{ cx, cy, scale, ringInnerPx, ringOuterPx, courtyardPx }` so `platform/input.js` accurately distinguishes Horizon Ring drags from courtyard clicks/mirror taps!

### `src/audio/` ↔ `src/main.js`
- `createAudioSynth(initialMuted = false)` → `{ unlock(), setMuted(bool), setPaused(bool), updateAmbience(sunAngle, phase), handleEvents(events), playUiClick(), destroy() }`

### `src/platform/` ↔ `src/main.js`
- `createInputController(canvas, renderer, callbacks, signal)` → `{ sample(phase), resetBuffers(), setTouchAction(name, active) }`
- `createStorage()` → `{ load(), save(data) }`
- `createGameLoop(onFixedStep, onRender)` → `{ start(), stop(), isRunning() }`

## Control Scheme (Finalized — Zero-Friction Dual Modalities)
- **Keeper's Chime Movement**: `WASD` or `Arrow Keys` (keyboard), OR click/tap any flagstone inside the courtyard.
- **Horizon Ring (Sun Azimuth)**: `Q`/`E`, `[`/`]`, or `Z`/`X` (keyboard CCW/CW), drag the outer brushed-brass Horizon Ring directly (mouse/touch), scroll wheel, or touch bar `↺`/`↻`.
- **Interact / Chime Call**: `Space` rings Chime Call / flips nearest Mirror (`22.5°` snap detent) or nudges nearest Shutter (`90px` radius); direct click/tap on a Mirror snaps it `+22.5°` (or right-click/Shift-click `-22.5°`) and direct click/tap on a Shutter toggles its track position.
- **System Keys**: `R` instant restart, `P` or `Escape` pause/close overlay, `M` toggle audio mute.
- **Beam Capture & Sun-Hood Rule**: Reflected beam capture radius is `BELL_R + 7 = 33px` (bells) and `SEAL_R + 7 = 27px` (wax seals). Entities marked `beamOnly: true` display a carved terracotta sun-hood canopy and charge/melt **only** from reflected mirror beams or tinted glass rays — never unbounced overhead sunlight.
