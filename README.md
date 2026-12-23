# NOONMARK: The Sundial Courtyard

A 2D sun-and-shadow puzzle-escort game set in a sunlit Mediterranean caldera courtyard. Rotate the sun around a brushed-brass Horizon Ring to shift cool slate-blue shadows, shelter a flock of light-sensitive Ink-Moths, awaken every stone Vesper Bell (some only respond to mirror-reflected sunbeams), and guide the flock through the Cloister Archway across 8 handcrafted chapters.

## Quick Play
Open `index.html` directly in any modern browser. It is a single, self-contained, offline HTML file with zero external network dependencies or server setup required.

## Controls
- **Rotate the sun:** `Q`/`E`, `[`/`]`, `Z`/`X`, mouse wheel, or drag the outer brass Horizon Ring.
- **Guide the Keeper's Chime:** `WASD`, arrow keys, or click flagstones.
- **Call / pulse chime (or toggle nearby shutter/mirror):** `Space` (clicking mirrors flips them by `22.5°`).
- **System:** `P` or `Esc` pause/resume, `M` mute audio, `R` restart chapter.
- **Touch / mobile:** On-screen sun rotation and chime buttons appear automatically on narrow/touch viewports.

## Engine, Art & Audio
- **Game Engine:** [Phaser 3.90.0](https://phaser.io/) embedded offline inside `index.html`, with automatic hardware-GPU **WebGL2** + custom `NoonmarkPostFX` GLSL shader (coastal sea ripples/caustics, directional sunlit wash, copper flare shimmer, paper grain, and vignette) and automatic **60 FPS Phaser Canvas** mode on software rasterizers. Append `?webgl=force` to test WebGL2 PostFX on software drivers.
- **Simulation:** Pure, headless, deterministic 60 Hz simulation (`src/sim/`) with exact analytical shadow unions and bounded multi-bounce ray casting.
- **Artwork:** Hand-painted gouache & woodcut illustrations generated with Gemini ("Nano Banana") in `assets/`, embedded offline into `src/assets/images.js` via `scripts/embed_images.py`.
- **Audio:** Zero-asset procedural Web Audio API synthesizer (`src/audio/synth.js`).

## Build & Verify From Source
```bash
npm install
npm run build        # Bundles src/, CSS, Phaser 3.90.0, and embedded images into index.html
npm test             # Runs 35 headless simulation and bundler tests
npm run verify       # Builds and runs all 35 Node tests
python3 tests/e2e/run_all.py --require-target   # Runs all 37 Playwright E2E browser tests
```

## Project Layout
- `index.html` — Ready-to-play standalone game bundle
- `GAME_PROPOSAL.md` — Full game design proposal and achievability review
- `src/` — Simulation (`sim/`), Phaser engine & GLSL PostFX (`engine/`), Canvas2D courtyard renderer (`render/`), audio (`audio/`), input/storage/loop (`platform/`), styles (`styles/`), and embedded art (`assets/`)
- `assets/` — Source Nano Banana painted JPEG artworks
- `scripts/` — Zero-dependency bundler (`build.mjs`) and image embedder (`embed_images.py`)
- `tests/` — Unit/build tests (`sim.test.mjs`, `build.test.mjs`) and 37 Playwright E2E tests (`e2e/`)
