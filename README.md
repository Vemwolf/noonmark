# NOONMARK: The Sundial Courtyard

> **Testing Product Notice:** This repository is a testing product created to evaluate what happens when **Google Antigravity (Gemini)** is allowed to autonomously conceive, design, plan, write the proposal for, build, illustrate, test, and package a complete 2D video game from scratch with no human design decisions.

## About the Project
Starting from a single prompt asking for an original, achievable, mostly 2D game proposal followed by a full playable build, the AI designed and implemented **NOONMARK: The Sundial Courtyard** — a sunlit Mediterranean sun-and-shadow puzzle-escort game built with **Phaser 3.90.0**, a headless 60 Hz JavaScript simulation, procedural Web Audio synthesis, and painted gouache artwork, packaged into a single offline `index.html`.

- **Play:** Open `index.html` directly in any modern browser (`Q`/`E`, scroll wheel, or ring drag to rotate the sun; `WASD`/arrows/click to guide the Chime; `Space` to chime/interact; `P`/`Esc` pause; `M` mute; `R` restart).
- **Full Proposal:** See [`GAME_PROPOSAL.md`](./GAME_PROPOSAL.md).
- **Rebuild & Test:** `npm install && npm run verify`, plus `python3 tests/e2e/run_all.py --require-target`.

## AI & Agents Used

### Platform, Models & Workflows
- **Platform / Orchestrator:** **Google Antigravity** (powered by **Gemini**) — ran autonomously through proposal, build, Phaser 3.90.0 WebGL2/Canvas upgrade, custom `NoonmarkPostFX` GLSL shader integration, debugging, final verification, ZIP packaging, and GitHub upload (including taking over manually after the multi-agent run hit quota).
- **Image Generation AI:** **Gemini image generation (`gemini-nano-banana-3`, "Nano Banana")** — generated all 6 painted gouache/woodcut artworks in `assets/` (`backdropDay.jpg`, `backdropEclipse.jpg`, `artClear.jpg`, `artGameOver.jpg`, `artVictory.jpg`, `artChaptersBanner.jpg`).
- **Automated Workflows Used:** `/plan`, `/goal`, `/teamwork`, and `/web-app-development`.

### Multi-Agent Team (`Teamwork`)
During the initial autonomous design, implementation, and audit run, Antigravity spawned the following specialized subagents (32 agent records created locally during the build; not committed to this repo):

| Phase | Agent Roles |
|---|---|
| **Supervision & Orchestration** | `sentinel_1`, `orchestrator_1`, `orchestrator_1_gen2` |
| **Survey & Game Proposal (M1)** | `explorer_survey_1`, `explorer_survey_2`, `explorer_survey_3`, `worker_m1_proposal`, `reviewer_m1_achievability`, `worker_m1_fix` |
| **Headless Simulation & Bundler (M2)** | `worker_m2_sim_build`, `reviewer_m2`, `auditor_m2`, `auditor_m2_r2`, `challenger_m2`, `challenger_m2_r2`, `worker_m2_fix` |
| **Procedural Renderer, Audio & App (M3–M4)** | `worker_m3_render`, `worker_m4_app` |
| **E2E Tests, Verification & Final Audits (M5)** | `test_writer_e2e`, `worker_m5_build_run`, `worker_m5_tier5_fix`, `worker_m5_r3_fix`, `reviewer_final`, `reviewer_final_r2`, `reviewer_final_r3`, `challenger_final`, `challenger_final_r2`, `challenger_final_r3`, `auditor_final`, `auditor_final_r2`, `auditor_final_r3`, `victory_auditor_1` |

### Non-AI Frameworks & Tooling
- **Phaser 3.90.0** (2D WebGL2/Canvas game engine, bundled offline)
- **Web Audio API** (zero-asset procedural audio synthesis)
- **Node.js `node:test`** (35 unit, solvability & bundler tests) and **Playwright Chromium** (37 E2E browser tests)
