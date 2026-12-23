/**
 * Comprehensive headless simulation test suite for NOONMARK (node --test).
 * Verifies pure-sim isolation, determinism, geometry parity, ray-casting cap,
 * all 24 moth spawns, zero idle auto-clears, glass/cistern/seal/shutter/flare
 * rules, and real multi-tick scripted playthroughs for all 8 chapters.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  BEAM_MAX_BOUNCES,
  COURTYARD_R,
  FIXED_DT,
  MIRROR_SNAP_RAD,
  MOTH_R,
  PHASES,
  TWO_PI,
} from '../src/sim/constants.js';
import {
  castLightBeams,
  getShadowPrimitives,
  isPointInAmberZone,
  isPointInShade,
  isPointInVeridianZone,
  normalizeAngle,
  resolveCircleVsRect,
} from '../src/sim/geometry.js';
import { CHAPTER_COUNT, degToRad, getLevel } from '../src/sim/levels.js';
import {
  computeTotalScore,
  createDefaultSavedProgress,
  createInitialState,
  drainEvents,
  getInteractTarget,
  getReadOnlySnapshot,
  loadChapterState,
  recordChapterScore,
  resetChapter,
} from '../src/sim/state.js';
import { createStorage } from '../src/platform/storage.js';
import { stepGame } from '../src/sim/step.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SIM_DIR = path.resolve(__dirname, '../src/sim');

const EXPECTED_SNAPSHOT_KEYS = [
  'phase',
  'tick',
  'chapterIndex',
  'chapterCount',
  'chapterTitle',
  'sunAngle',
  'sunElevation',
  'chime',
  'moths',
  'bells',
  'mirrors',
  'waxSeals',
  'shutters',
  'automatons',
  'archwayOpen',
  'flareActive',
  'flareWarning',
  'flareTimer',
  'flareCooldown',
  'score',
  'totalMarks',
  'chapterMarks',
  'timeElapsed',
  'sunRotations',
  'paused',
  'muted',
  'viewport',
  'dpr',
].sort();

function runTicks(state, ticks, inputFn = () => ({})) {
  const allEvents = [];
  for (let i = 0; i < ticks; i++) {
    stepGame(state, inputFn(i, state), FIXED_DT);
    const evs = drainEvents(state);
    for (const e of evs) allEvents.push(e);
  }
  return allEvents;
}

function startChapter(chapterIndex, seed = 1337) {
  const state = createInitialState(seed);
  loadChapterState(state, chapterIndex);
  state.phase = PHASES.PLAYING;
  return state;
}

function snapMirrorToDeg(state, mirrorId, targetDeg) {
  const m = state.mirrors.find((item) => item.id === mirrorId);
  assert.ok(m, `Missing mirror ${mirrorId}`);
  const targetRad = normalizeAngle(degToRad(targetDeg));
  for (let clicks = 0; clicks < 16; clicks++) {
    const diff = Math.abs(normalizeAngle(m.angle - targetRad));
    if (diff < 1e-4 || Math.abs(diff - Math.PI * 2) < 1e-4) return clicks;
    stepGame(state, { interactTargetWorld: { x: m.x, y: m.y, dir: 1 } }, FIXED_DT);
    drainEvents(state);
  }
  assert.fail(`Could not snap mirror ${mirrorId} to ${targetDeg} deg (got ${(m.angle * 180) / Math.PI})`);
}

function isMothRimShaded(x, y, level, sunAngle, primitives) {
  for (let k = 0; k < 9; k++) {
    const px = k === 0 ? x : x + Math.cos(((k - 1) * Math.PI) / 4) * MOTH_R;
    const py = k === 0 ? y : y + Math.sin(((k - 1) * Math.PI) / 4) * MOTH_R;
    if (!isPointInShade(px, py, primitives) && !isPointInVeridianZone(px, py, level, sunAngle, primitives)) {
      return false;
    }
  }
  return true;
}

// 1. Purity check: zero forbidden globals inside src/sim/**
test('src/sim modules contain zero forbidden DOM/Canvas/Audio/Math.random references', () => {
  const forbidden = [
    /\bwindow\b/,
    /\bdocument\b/,
    /\bHTMLElement\b/,
    /\bCanvasRenderingContext2D\b/,
    /\bAudioContext\b/,
    /\blocalStorage\b/,
    /\bperformance\b/,
    /\brequestAnimationFrame\b/,
    /Math\.random\s*\(/,
  ];
  const files = fs.readdirSync(SIM_DIR).filter((f) => f.endsWith('.js'));
  assert.ok(files.length >= 6);
  for (const file of files) {
    const content = fs.readFileSync(path.join(SIM_DIR, file), 'utf8');
    // Strip comments so JSDoc notes mentioning forbidden names don't false-positive
    const stripped = content
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(stripped),
        false,
        `Forbidden reference ${pattern} found in src/sim/${file}`
      );
    }
  }
});

// 2. Snapshot exact 28-key contract & JSON serializability
test('getReadOnlySnapshot returns all 28 exact contract keys and is JSON-serializable', () => {
  const state = createInitialState(42);
  loadChapterState(state, 7); // Ch. 8 exercises all array schemas
  const snap = getReadOnlySnapshot(state);
  assert.deepEqual(Object.keys(snap).sort(), EXPECTED_SNAPSHOT_KEYS);
  assert.equal(Object.keys(snap).length, 28);
  assert.equal(snap.chapterCount, 8);
  assert.equal(snap.moths.length, 3);
  assert.equal(snap.bells.length, 3);
  assert.equal(snap.mirrors.length, 3);
  assert.equal(snap.automatons.length, 2);

  // Confirm exact nested key shapes
  assert.deepEqual(Object.keys(snap.chime).sort(), ['x', 'y']);
  assert.deepEqual(
    Object.keys(snap.moths[0]).sort(),
    ['alive', 'cooling', 'heat', 'id', 'inShade', 'rescued', 'x', 'y']
  );
  assert.deepEqual(
    Object.keys(snap.bells[0]).sort(),
    ['beamOnly', 'charge', 'id', 'lit', 'x', 'y']
  );
  assert.deepEqual(Object.keys(snap.mirrors[0]).sort(), ['angle', 'id', 'x', 'y']);
  assert.deepEqual(Object.keys(snap.automatons[0]).sort(), ['angle', 'id', 'x', 'y']);

  // Ch. 4 has waxSeals, Ch. 7 has shutters
  loadChapterState(state, 3);
  const snap4 = getReadOnlySnapshot(state);
  assert.deepEqual(
    Object.keys(snap4.waxSeals[0]).sort(),
    ['beamOnly', 'id', 'meltProgress', 'melted', 'x', 'y']
  );
  loadChapterState(state, 6);
  const snap7 = getReadOnlySnapshot(state);
  assert.deepEqual(
    Object.keys(snap7.shutters[0]).sort(),
    ['h', 'id', 'pos', 'w', 'x', 'y']
  );

  // Round-trip JSON check
  const roundTrip = JSON.parse(JSON.stringify(snap7));
  assert.deepEqual(roundTrip, snap7);
});

// 3. Determinism
test('identical seed and input sequence produce bit-identical snapshots', () => {
  const s1 = startChapter(0, 9001);
  const s2 = startChapter(0, 9001);

  const script = (tick) => ({
    sunDeltaRad: tick < 40 ? 0.025 : tick > 120 ? -0.02 : 0,
    chimeMoveX: tick > 60 && tick < 110 ? 1 : 0,
    chimeMoveY: tick > 100 ? -1 : 0,
    actionPressed: tick === 65,
  });

  runTicks(s1, 200, script);
  runTicks(s2, 200, script);

  assert.deepEqual(getReadOnlySnapshot(s1), getReadOnlySnapshot(s2));
});

// 4. Shadow parity & 180-degree flip
test('shadow geometry flips cleanly 180 degrees when sun rotates by PI', () => {
  const level = getLevel(0);
  const dyn = { shutters: [], automatons: [] };
  const primW = getShadowPrimitives(level, dyn, degToRad(180));
  const primE = getShadowPrimitives(level, dyn, degToRad(0));

  // East of obelisk (650, 500) shaded at W sun, lit at E sun
  assert.equal(isPointInShade(650, 500, primW), true);
  assert.equal(isPointInShade(650, 500, primE), false);
  // West of obelisk (350, 500) lit at W sun, shaded at E sun
  assert.equal(isPointInShade(350, 500, primW), false);
  assert.equal(isPointInShade(350, 500, primE), true);
});

// 5. All 24 moth spawns strictly inside shade (center + 8 compass points at MOTH_R = 9)
test('all 24 moth spawns across all 8 chapters sit strictly in shade (full 9px rim)', () => {
  let totalMoths = 0;
  for (let ch = 0; ch < CHAPTER_COUNT; ch++) {
    const state = startChapter(ch);
    const level = getLevel(ch);
    const primitives = getShadowPrimitives(level, state, state.sunAngle);

    for (const m of state.moths) {
      totalMoths++;
      assert.equal(
        isMothRimShaded(m.x, m.y, level, state.sunAngle, primitives),
        true,
        `Ch. ${ch + 1} (${level.title}) moth ${m.id} at (${m.x}, ${m.y}) rim NOT fully shaded at ${level.startSunDeg}°`
      );
      // Confirm spawn is well inside playable courtyard
      assert.ok(Math.hypot(m.x - 500, m.y - 500) < COURTYARD_R - MOTH_R);
    }
  }
  assert.equal(totalMoths, 24);
});

// 6. Zero auto-clear with zero input across all 8 chapters (300 ticks each)
test('zero auto-clear and zero bell lit bypass on 300 ticks of idle input across all 8 chapters', () => {
  for (let ch = 0; ch < CHAPTER_COUNT; ch++) {
    const state = startChapter(ch);
    runTicks(state, 300, () => ({}));
    assert.equal(
      state.phase,
      PHASES.PLAYING,
      `Ch. ${ch + 1} should still be playing after 300 idle ticks (got ${state.phase})`
    );
    assert.equal(state.archwayOpen, false, `Ch. ${ch + 1} archway should NOT auto-open while idle`);
    for (const m of state.moths) {
      assert.equal(m.alive, true, `Ch. ${ch + 1} moth ${m.id} died while idle`);
      assert.equal(m.rescued, false, `Ch. ${ch + 1} moth ${m.id} auto-rescued while idle`);
    }
  }
});

// 7. Title diorama runs safely without heating or killing moths
test('title diorama animates sun gently without heating or killing moths', () => {
  const state = createInitialState(1337);
  assert.equal(state.phase, PHASES.TITLE);
  const startSun = state.sunAngle;
  runTicks(state, 180, () => ({}));
  assert.equal(state.phase, PHASES.TITLE);
  assert.notEqual(state.sunAngle, startSun);
  for (const m of state.moths) {
    assert.equal(m.alive, true);
    assert.equal(m.heat, 0);
  }
});

// 8. Mirror ray-caster terminates cleanly at BEAM_MAX_BOUNCES = 3 even with facing mirrors
test('facing mirrors terminate cleanly at maxBounces = 3 without looping', () => {
  const testLevel = {
    elevationDeg: 30,
    obstacles: [],
    canopies: [],
    cisterns: [],
    glass: [],
    mirrors: [
      { id: 'ma', x: 350, y: 500 },
      { id: 'mb', x: 650, y: 500 },
    ],
    waxSeals: [],
    shutters: [],
    automatons: [],
    bells: [],
  };
  const dyn = {
    mirrors: [
      { id: 'ma', x: 350, y: 500, angle: degToRad(0) },
      { id: 'mb', x: 650, y: 500, angle: degToRad(180) },
    ],
    bells: [],
    waxSeals: [],
    shutters: [],
    automatons: [],
  };
  const prim = getShadowPrimitives(testLevel, dyn, degToRad(15));
  const beams = castLightBeams(testLevel, dyn, degToRad(15), prim);
  assert.ok(beams.length > 0);
  assert.ok(beams.length <= BEAM_MAX_BOUNCES + 2);
  const maxBounce = Math.max(...beams.map((b) => b.bounceIndex));
  assert.ok(maxBounce <= BEAM_MAX_BOUNCES);
});

// 9. Cistern dry-coping prevents moths from entering water while letting beams pass over
test('cistern water pools block moths yet allow light beams to pass freely across', () => {
  const state = startChapter(2); // Ch. 3 Bronze Cistern: w1 (500, 500, 210x150)
  // Direct beam from m1 (330, 355) over a cistern placed directly between m1 and b1
  const level = {
    elevationDeg: 35,
    obstacles: [],
    canopies: [],
    cisterns: [{ id: 'wtest', x: 500, y: 355, w: 120, h: 80 }],
    glass: [],
    mirrors: [{ id: 'm1', x: 330, y: 355 }],
    waxSeals: [],
    shutters: [],
    automatons: [],
    bells: [{ id: 'b1', x: 660, y: 355, beamOnly: true }],
  };
  const dyn = {
    mirrors: [{ id: 'm1', x: 330, y: 355, angle: degToRad(292.5) }],
    bells: [{ id: 'b1', x: 660, y: 355, charge: 0, lit: false, beamOnly: true }],
    waxSeals: [],
    shutters: [],
    automatons: [],
  };
  const prim = getShadowPrimitives(level, dyn, degToRad(225));
  const beams = castLightBeams(level, dyn, degToRad(225), prim);
  assert.equal(beams.length, 1);
  assert.equal(beams[0].hitType, 'bell');
  assert.equal(beams[0].hitId, 'b1');

  // Moth dry-coping test on real Ch. 3: push Chime into center of cistern w1 (500, 500)
  // with burst active so guardrail doesn't hold moths back
  runTicks(state, 180, (tick) => ({
    chimeTargetWorld: { x: 500, y: 500 },
    actionPressed: tick % 40 === 0,
  }));
  for (const m of state.moths) {
    if (!m.alive) continue;
    const insideWater =
      m.x > 500 - 105 + MOTH_R - 0.5 &&
      m.x < 500 + 105 - MOTH_R + 0.5 &&
      m.y > 500 - 75 + MOTH_R - 0.5 &&
      m.y < 500 + 75 - MOTH_R + 0.5;
    assert.equal(insideWater, false, `Moth ${m.id} entered cistern water at (${m.x}, ${m.y})`);
  }
});

// 10. Veridian cooling accelerates heat drop & Amber doubles bell charge rate
test('veridian glass accelerates cooling and amber glass doubles bell charge rate', () => {
  const ch5 = startChapter(4); // Ch. 5 Glass Conservatory
  const lvl5 = getLevel(4);
  const prim5 = getShadowPrimitives(lvl5, ch5, ch5.sunAngle);

  // Veridian pane g1 (470, 465..555) cools inside footprint
  assert.equal(isPointInVeridianZone(470, 500, lvl5, ch5.sunAngle, prim5), true);

  // Measure cooling rate comparison
  const sStd = startChapter(0);
  const sVer = startChapter(4);
  sStd.moths[0].heat = 0.8;
  sVer.moths[0].heat = 0.8;
  sVer.moths[0].x = 470;
  sVer.moths[0].y = 500;
  sVer.chime.x = 470;
  sVer.chime.y = 500;
  // Advance 30 ticks (0.5s)
  runTicks(sStd, 30, () => ({}));
  runTicks(sVer, 30, () => ({}));
  const stdDrop = 0.8 - sStd.moths[0].heat;
  const verDrop = 0.8 - sVer.moths[0].heat;
  assert.ok(verDrop > stdDrop * 1.8, `Veridian drop (${verDrop}) should be ~2x standard (${stdDrop})`);

  // Amber glass g2 doubles beam power onto b1 in Ch. 5
  const sAmb = startChapter(4);
  sAmb.sunAngle = degToRad(225);
  snapMirrorToDeg(sAmb, 'm1', 292.5);
  runTicks(sAmb, 30, () => ({}));
  const amberCharge = sAmb.bells.find((b) => b.id === 'b1').charge;

  // Compare to Ch. 3 gold beam charge (no Amber)
  const sGold = startChapter(2);
  sGold.sunAngle = degToRad(225);
  snapMirrorToDeg(sGold, 'm1', 292.5);
  runTicks(sGold, 30, () => ({}));
  const goldCharge = sGold.bells.find((b) => b.id === 'b1').charge;

  assert.ok(goldCharge > 0.2, `Gold beam charge expected >0.2, got ${goldCharge}`);
  assert.ok(
    Math.abs(amberCharge - goldCharge * 2) < 0.05,
    `Amber charge (${amberCharge}) should be 2x gold (${goldCharge})`
  );

  // Also test direct Amber floor zone in Ch. 7 (sun at South 90°)
  const lvl7 = getLevel(6);
  const s7 = startChapter(6);
  s7.sunAngle = degToRad(90);
  const prim7 = getShadowPrimitives(lvl7, s7, s7.sunAngle);
  assert.equal(isPointInAmberZone(500, 230, lvl7, s7.sunAngle, prim7), true);
});

// 11. beamOnly terracotta sun-hood blocks unbounced sunlight
test('beamOnly bells and wax seals ignore unbounced direct sunlight', () => {
  const ch3 = startChapter(2);
  // Rotate sun to South (90°) so b1 (660, 355) is completely out of p2's overhang shadow
  ch3.sunAngle = degToRad(90);
  snapMirrorToDeg(ch3, 'm1', 180); // Aim mirror away so no beam hits b1
  const prim = getShadowPrimitives(getLevel(2), ch3, ch3.sunAngle);
  assert.equal(isPointInShade(660, 355, prim), false);
  runTicks(ch3, 60, () => ({}));
  assert.equal(ch3.bells[0].charge, 0, 'beamOnly bell must NOT charge from unbounced sunlight');

  // Ch. 4 wax seal ws1 (beamOnly: true) ignores unbounced sun
  const ch4 = startChapter(3);
  ch4.sunAngle = degToRad(90);
  snapMirrorToDeg(ch4, 'm1', 180);
  snapMirrorToDeg(ch4, 'm2', 0);
  runTicks(ch4, 60, () => ({}));
  assert.equal(ch4.waxSeals[0].meltProgress, 0, 'beamOnly wax seal must NOT melt from direct sun');
});

// 12. Continuous exposure causes scorch -> Game Over, and resetChapter() restores cleanly
test('continuous sunlight exposure scorches all moths to game_over and resetChapter restores cleanly', () => {
  const state = startChapter(0);
  // Flip sun to East (0°) so starting moths on East side are fully exposed
  state.sunAngle = degToRad(0);
  const events = runTicks(state, 200, () => ({}));
  assert.equal(state.phase, PHASES.GAME_OVER);
  assert.equal(state.moths.every((m) => !m.alive), true);
  assert.ok(events.some((e) => e.type === 'moth_scorch'));
  assert.ok(events.some((e) => e.type === 'game_over'));

  resetChapter(state);
  state.phase = PHASES.PLAYING;
  assert.equal(state.phase, PHASES.PLAYING);
  assert.equal(state.tick, 0);
  assert.equal(state.timeElapsed, 0);
  assert.equal(state.moths.every((m) => m.alive && !m.rescued && m.heat === 0), true);
  assert.equal(state.bells.every((b) => !b.lit && b.charge === 0), true);
  assert.equal(state.archwayOpen, false);
});

// 13. Ch. 8 automaton clearance invariant (>= 48px from all receivers b1/b2/b3)
test('Ch. 8 orbiting automatons clear all 3 receivers by at least 48px throughout full cycle', () => {
  const state = startChapter(7);
  const level = getLevel(7);
  let minClearance = Infinity;
  // Simulate a full loop (~1040px / 62px/s ≈ 17s = 1020 ticks)
  for (let i = 0; i < 1100; i++) {
    stepGame(state, {}, FIXED_DT);
    drainEvents(state);
    for (const a of state.automatons) {
      for (const b of state.bells) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < minClearance) minClearance = d;
      }
    }
  }
  assert.ok(
    minClearance >= 48,
    `Ch. 8 (${level.title}) automaton came within ${minClearance.toFixed(1)}px of a receiver (< 48px)`
  );
});

// 14. Ch. 8 Solar Flare cycle & clean reset on re-forge / victory
test('Ch. 8 solar flares telegraph, activate, and reset cleanly when Great Gnomon re-forges', () => {
  const state = startChapter(7);
  // Step through cooldown (9.5s = 570 ticks) into warning
  const evs1 = runTicks(state, 580, () => ({}));
  assert.equal(state.flareWarning, true);
  assert.equal(state.flareActive, false);
  assert.ok(evs1.some((e) => e.type === 'flare_warn'));

  // Step through warning (2.2s = 132 ticks) into active flare
  const evs2 = runTicks(state, 140, () => ({}));
  assert.equal(state.flareActive, true);
  assert.equal(state.flareWarning, false);
  assert.ok(evs2.some((e) => e.type === 'flare_pulse'));

  // Keep moths safe & lock all 3 receivers to verify flare shuts down permanently
  state.sunAngle = degToRad(0);
  snapMirrorToDeg(state, 'm1', 45);
  // Advance until b1 lights (keep a1 clear by resetting just if blocked — naturally clear!)
  for (let t = 0; t < 200; t++) {
    state.moths.forEach((m) => { m.heat = 0; });
    stepGame(state, {}, FIXED_DT);
    if (state.bells[0].lit) break;
  }
  assert.equal(state.bells[0].lit, true);

  state.sunAngle = degToRad(30.65);
  snapMirrorToDeg(state, 'm2', 0);
  for (let t = 0; t < 200; t++) {
    state.moths.forEach((m) => { m.heat = 0; });
    stepGame(state, {}, FIXED_DT);
    if (state.bells[1].lit) break;
  }
  assert.equal(state.bells[1].lit, true);

  state.sunAngle = degToRad(194.35);
  snapMirrorToDeg(state, 'm3', 202.5);
  for (let t = 0; t < 420; t++) {
    state.moths.forEach((m) => { m.heat = 0; });
    stepGame(state, {}, FIXED_DT);
    if (state.bells[2].lit) break;
  }
  assert.equal(state.bells[2].lit, true);
  assert.equal(state.archwayOpen, true);
  assert.equal(state.flareActive, false);
  assert.equal(state.flareWarning, false);
});

// 15. Shutter toggle & Ch. 7 push-out never pinches moths into central pillar p3
test('Ch. 7 shutter toggle slides smoothly and never clips moths into pillar p3', () => {
  const state = startChapter(6);
  const s1 = state.shutters[0];
  assert.equal(s1.pos, 0);
  // Place Chime + moths directly below shutter s1 so sliding south pushes them
  state.chime.x = 365;
  state.chime.y = 480;
  state.moths[0].x = 365;
  state.moths[0].y = 480;
  // Confirm getInteractTarget detects shutter within 90px
  const target = getInteractTarget(state);
  assert.ok(target && target.kind === 'shutter' && target.id === 's1');

  // Toggle shutter via Space
  stepGame(state, { actionPressed: true }, FIXED_DT);
  runTicks(state, 50, () => ({}));
  assert.equal(state.shutters[0].pos, 1);
  // Check moth stayed clear of shutter rect AND pillar p3 (500,500,62x62)
  const m = state.moths[0];
  const insideP3 = m.x > 469 && m.x < 531 && m.y > 469 && m.y < 531;
  assert.equal(insideP3, false);
});

// 16. Pause, resume, restart, and mute toggles
test('pause/resume/restart/mute FSM transitions behave cleanly', () => {
  const state = startChapter(0);
  runTicks(state, 20, () => ({}));
  const tBeforePause = state.tick;

  stepGame(state, { pausePressed: true }, FIXED_DT);
  assert.equal(state.phase, PHASES.PAUSED);
  assert.equal(state.paused, true);

  runTicks(state, 30, () => ({ sunDeltaRad: 0.1 }));
  assert.equal(state.tick, tBeforePause);

  stepGame(state, { mutePressed: true }, FIXED_DT);
  assert.equal(state.muted, true);

  stepGame(state, { pausePressed: true }, FIXED_DT);
  assert.equal(state.phase, PHASES.PLAYING);
  assert.equal(state.paused, false);

  stepGame(state, { restartPressed: true }, FIXED_DT);
  assert.equal(state.phase, PHASES.PLAYING);
  assert.equal(state.tick, 0);
  assert.equal(state.muted, true); // mute persists across restart
});

// 17. Zero-cheat multi-tick scripted solvability playthroughs for ALL 8 chapters!
test('all 8 chapters are genuinely solvable via pure stepGame inputs with zero heat resets', () => {
  function runUntil(state, inputFn, doneFn, maxTicks = 400) {
    for (let i = 0; i < maxTicks; i++) {
      const inp = typeof inputFn === 'function' ? inputFn(i, state) : inputFn;
      stepGame(state, inp, FIXED_DT);
      drainEvents(state);
      if (state.phase === PHASES.CHAPTER_CLEAR || state.phase === PHASES.VICTORY) return true;
      if (state.phase === PHASES.GAME_OVER) return false;
      if (doneFn && doneFn(state, i)) return true;
    }
    return Boolean(doneFn && doneFn(state, maxTicks));
  }

  function escortWaypoints(state, waypoints, maxTicksPerLeg = 280) {
    for (let wi = 0; wi < waypoints.length; wi++) {
      const wp = waypoints[wi];
      const isLast = wi === waypoints.length - 1;
      const ok = runUntil(
        state,
        (i, cur) => ({
          sunTargetRad: wp.sunDeg !== undefined ? degToRad(wp.sunDeg) : null,
          chimeTargetWorld: { x: wp.x, y: wp.y },
          actionPressed: wp.burst !== false && i % 35 === 0 && !getInteractTarget(cur),
        }),
        (st) => !isLast && !wp.holdTicks && Math.hypot(st.chime.x - wp.x, st.chime.y - wp.y) < 18,
        wp.maxTicks || maxTicksPerLeg
      );
      if (state.phase === PHASES.GAME_OVER) return false;
      if (state.phase === PHASES.CHAPTER_CLEAR || state.phase === PHASES.VICTORY) return true;
      if (wp.holdTicks) {
        runUntil(
          state,
          {
            sunTargetRad: wp.sunDeg !== undefined ? degToRad(wp.sunDeg) : null,
            chimeTargetWorld: { x: wp.x, y: wp.y },
          },
          () => false,
          wp.holdTicks
        );
        if (state.phase === PHASES.GAME_OVER) return false;
      }
      if (isLast) return ok;
    }
    return state.phase === PHASES.CHAPTER_CLEAR || state.phase === PHASES.VICTORY;
  }

  function orbitPillar(state, px, py, radius, targetSunDeg, doneFn, maxTicks = 420) {
    const targetRad = degToRad(targetSunDeg);
    return runUntil(
      state,
      (i, cur) => {
        const shadeX = px - Math.cos(cur.sunAngle) * radius;
        const shadeY = py - Math.sin(cur.sunAngle) * radius;
        const diff = normalizeAngle(targetRad - cur.sunAngle);
        const stepDir = diff > Math.PI ? -1 : 1;
        const absDiff = diff > Math.PI ? Math.PI * 2 - diff : diff;
        const maxRate = 1.65 * FIXED_DT;
        const delta = absDiff < maxRate ? stepDir * absDiff : stepDir * maxRate;
        return {
          sunDeltaRad: delta,
          chimeTargetWorld: { x: shadeX, y: shadeY },
          actionPressed: i % 30 === 0 && !getInteractTarget(cur),
        };
      },
      doneFn,
      maxTicks
    );
  }

  // --- Ch. 1: Dawn Cloister ---
  {
    const s = startChapter(0);
    const lit = runUntil(
      s,
      { sunTargetRad: degToRad(225), chimeTargetWorld: { x: 560, y: 560 } },
      (st) => st.archwayOpen,
      300
    );
    assert.equal(lit, true, 'Ch. 1 bell b1 failed to light');
    const cleared = escortWaypoints(s, [
      { x: 500, y: 410, sunDeg: 90 },
      { x: 500, y: 165, sunDeg: 90 },
    ]);
    assert.equal(cleared, true, 'Ch. 1 failed to clear');
    assert.equal(s.phase, PHASES.CHAPTER_CLEAR);
    assert.equal(s.moths.filter((m) => m.rescued).length, 3);
    assert.equal(s.chapterMarks, 3);
  }

  // --- Ch. 2: Olive Arcade ---
  {
    const s = startChapter(1);
    const lit = runUntil(
      s,
      { sunTargetRad: degToRad(270), chimeTargetWorld: { x: 220, y: 720 } },
      (st) => st.archwayOpen,
      300
    );
    assert.equal(lit, true, 'Ch. 2 bells failed to light');
    const cleared = escortWaypoints(s, [
      { x: 220, y: 720, sunDeg: 270, maxTicks: 10 },
      { x: 395, y: 575, sunDeg: 225 },
      { x: 500, y: 380, sunDeg: 225, maxTicks: 45 },
      { x: 740, y: 255, sunDeg: 225 },
    ], 260);
    assert.equal(cleared, true, 'Ch. 2 failed to clear');
    assert.equal(s.phase, PHASES.CHAPTER_CLEAR);
    assert.equal(s.moths.filter((m) => m.rescued).length, 3);
  }

  // --- Ch. 3: Bronze Cistern (beamOnly mirror across cistern!) ---
  {
    const s = startChapter(2);
    snapMirrorToDeg(s, 'm1', 292.5);
    const lit = runUntil(
      s,
      (i) => ({
        sunTargetRad: degToRad(225),
        chimeTargetWorld: { x: 350, y: 705 },
        actionPressed: i === 0,
      }),
      (st) => st.archwayOpen,
      260
    );
    assert.equal(lit, true, 'Ch. 3 beamOnly bell b1 failed to light via mirror m1');
    runUntil(
      s,
      (i) => ({
        sunTargetRad: degToRad(0),
        chimeTargetWorld: { x: 600, y: 695 },
        actionPressed: i % 35 === 0,
      }),
      () => false,
      160
    );
    runUntil(
      s,
      (i) => ({
        sunTargetRad: degToRad(0),
        chimeTargetWorld: { x: 750, y: 635 },
        actionPressed: i % 35 === 0,
      }),
      () => false,
      120
    );
    const cleared = escortWaypoints(s, [{ x: 790, y: 500 }], 360);
    assert.equal(cleared, true, 'Ch. 3 failed to clear');
    assert.equal(s.phase, PHASES.CHAPTER_CLEAR);
  }

  // --- Ch. 4: Wax Seal Court (beamOnly ws1 unlocks b2!) ---
  {
    const s = startChapter(3);
    snapMirrorToDeg(s, 'm1', 0);
    const melted = orbitPillar(s, 270, 630, 58, 22.25, (st) => st.waxSeals[0].melted, 420);
    assert.equal(melted, true, 'Ch. 4 beamOnly wax seal ws1 failed to melt');
    snapMirrorToDeg(s, 'm1', 337.5);
    const b1Lit = orbitPillar(s, 270, 630, 58, 11.3, (st) => st.bells[0].lit, 260);
    assert.equal(b1Lit, true, 'Ch. 4 bell b1 failed to light');
    snapMirrorToDeg(s, 'm2', 180);
    const b2Lit = orbitPillar(s, 270, 630, 58, 115, (st) => st.bells[1].lit, 280);
    assert.equal(b2Lit, true, 'Ch. 4 bell b2 failed to light after unsealing');
    assert.equal(s.archwayOpen, true);
    orbitPillar(s, 270, 630, 58, 90, () => false, 120);
    const cleared = escortWaypoints(s, [
      { x: 430, y: 500, sunDeg: 90 },
      { x: 500, y: 420, sunDeg: 90 },
      { x: 500, y: 160, sunDeg: 90 },
    ], 260);
    assert.equal(cleared, true, 'Ch. 4 failed to clear');
    assert.equal(s.phase, PHASES.CHAPTER_CLEAR);
    assert.equal(s.moths.filter((m) => m.rescued).length, 3);
  }

  // --- Ch. 5: Glass Conservatory (Amber g2 -> b1, m2 -> b2, Veridian g1!) ---
  {
    const s = startChapter(4);
    snapMirrorToDeg(s, 'm1', 292.5);
    const b1Lit = runUntil(
      s,
      (i, cur) => ({
        sunTargetRad: degToRad(225),
        chimeTargetWorld: { x: 235 - Math.cos(cur.sunAngle) * 58, y: 500 - Math.sin(cur.sunAngle) * 58 },
        actionPressed: i % 35 === 0,
      }),
      (st) => st.bells[0].lit,
      260
    );
    assert.equal(b1Lit, true, 'Ch. 5 Amber-boosted beamOnly bell b1 failed to light');
    snapMirrorToDeg(s, 'm2', 202.5);
    const b2Lit = runUntil(
      s,
      (i, cur) => ({
        sunTargetRad: degToRad(225),
        chimeTargetWorld: { x: 235 - Math.cos(cur.sunAngle) * 58, y: 500 - Math.sin(cur.sunAngle) * 58 },
        actionPressed: i % 35 === 0,
      }),
      (st) => st.bells[1].lit,
      260
    );
    assert.equal(b2Lit, true, 'Ch. 5 beamOnly bell b2 failed to light');
    assert.equal(s.archwayOpen, true);
    const cleared = escortWaypoints(s, [
      { x: 470, y: 505, sunDeg: 180, holdTicks: 40 },
      { x: 805, y: 500, sunDeg: 180 },
    ], 300);
    assert.equal(cleared, true, 'Ch. 5 failed to clear');
    assert.equal(s.phase, PHASES.CHAPTER_CLEAR);
    assert.equal(s.moths.filter((m) => m.rescued).length, 3);
  }

  // --- Ch. 6: Walking Pillars (2 automatons, m1 -> b1 & b2) ---
  {
    const s = startChapter(5);
    snapMirrorToDeg(s, 'm1', 135);
    const b1Lit = runUntil(
      s,
      () => ({ sunTargetRad: degToRad(180), chimeTargetWorld: { x: 295, y: 500 } }),
      (st) => st.bells[0].lit,
      260
    );
    assert.equal(b1Lit, true, 'Ch. 6 beamOnly bell b1 failed to light');
    snapMirrorToDeg(s, 'm1', 112.5);
    const b2Lit = runUntil(
      s,
      () => ({ sunTargetRad: degToRad(180), chimeTargetWorld: { x: 295, y: 500 } }),
      (st) => st.bells[1].lit,
      300
    );
    assert.equal(b2Lit, true, 'Ch. 6 beamOnly bell b2 failed to light');
    assert.equal(s.archwayOpen, true);
    const cleared = escortWaypoints(s, [
      { x: 520, y: 500, sunDeg: 180 },
      { x: 805, y: 500, sunDeg: 180 },
    ], 340);
    assert.equal(cleared, true, 'Ch. 6 failed to clear');
    assert.equal(s.phase, PHASES.CHAPTER_CLEAR);
    assert.equal(s.moths.filter((m) => m.rescued).length, 3);
  }

  // --- Ch. 7: Vesper Belfry (shutters + wax seal + Amber b3!) ---
  {
    const s = startChapter(6);
    stepGame(s, { interactTargetWorld: { x: 365, y: 455 } }, FIXED_DT);
    stepGame(s, { interactTargetWorld: { x: 635, y: 455 } }, FIXED_DT);
    escortWaypoints(s, [{ x: 552, y: 530, sunDeg: 210, maxTicks: 160 }]);
    snapMirrorToDeg(s, 'm1', 0);
    const melted = orbitPillar(s, 500, 500, 62, 22.7, (st) => st.waxSeals[0].melted, 480);
    assert.equal(melted, true, 'Ch. 7 beamOnly wax seal ws1 failed to melt');
    assert.equal(s.shutters[0].pos, 1);
    assert.equal(s.shutters[1].pos, 1);
    snapMirrorToDeg(s, 'm1', 315);
    const b1Lit = orbitPillar(s, 500, 500, 62, 0, (st) => st.bells[0].lit, 300);
    assert.equal(b1Lit, true, 'Ch. 7 beamOnly bell b1 failed to light');
    snapMirrorToDeg(s, 'm2', 225);
    const b2Lit = orbitPillar(s, 500, 500, 62, 180, (st) => st.bells[1].lit, 360);
    assert.equal(b2Lit, true, 'Ch. 7 beamOnly bell b2 failed to light');
    const b3Lit = orbitPillar(s, 500, 500, 62, 90, (st) => st.bells[2].lit, 300);
    assert.equal(b3Lit, true, 'Ch. 7 Amber-lit bell b3 failed to light');
    assert.equal(s.archwayOpen, true);
    const cleared = escortWaypoints(s, [
      { x: 500, y: 410, sunDeg: 90 },
      { x: 500, y: 160, sunDeg: 90 },
    ], 320);
    assert.equal(cleared, true, 'Ch. 7 failed to clear');
    assert.equal(s.phase, PHASES.CHAPTER_CLEAR);
    assert.equal(s.moths.filter((m) => m.rescued).length, 3);
  }

  // --- Ch. 8: The Shattered Gnomon (3 Mirror-Arms -> Victory!) ---
  {
    const s = startChapter(7);
    snapMirrorToDeg(s, 'm1', 45);
    const b1Lit = orbitPillar(s, 500, 500, 66, 0, (st) => st.bells[0].lit, 300);
    assert.equal(b1Lit, true, 'Ch. 8 receiver b1 failed to lock');
    snapMirrorToDeg(s, 'm2', 0);
    const b2Lit = orbitPillar(s, 500, 500, 66, 30.65, (st) => st.bells[1].lit, 300);
    assert.equal(b2Lit, true, 'Ch. 8 receiver b2 failed to lock');
    snapMirrorToDeg(s, 'm3', 202.5);
    const b3Lit = orbitPillar(s, 500, 500, 66, 194.35, (st) => st.bells[2].lit, 460);
    assert.equal(b3Lit, true, 'Ch. 8 receiver b3 failed to lock');
    assert.equal(s.archwayOpen, true);
    assert.equal(s.flareActive, false);
    assert.equal(s.flareWarning, false);
    orbitPillar(s, 500, 500, 66, 90, () => false, 100);
    const won = escortWaypoints(s, [
      { x: 500, y: 390, sunDeg: 90 },
      { x: 500, y: 160, sunDeg: 90 },
    ], 320);
    assert.equal(won, true, 'Ch. 8 failed to reach Victory');
    assert.equal(s.phase, PHASES.VICTORY);
    assert.equal(s.moths.filter((m) => m.rescued).length, 3);
    assert.equal(s.chapterMarks, 3);
    assert.equal(s.savedProgress.highestUnlocked, CHAPTER_COUNT - 1);
  }
});

// 18. Mirror snap angle constant check
test('mirror snap increment is exactly 22.5 degrees (PI/8)', () => {
  assert.equal(MIRROR_SNAP_RAD, Math.PI / 8);
});

// 19. normalizeAngle edge cases (never returns TWO_PI or -0)
test('normalizeAngle(-1e-17) returns 0 and never TWO_PI', () => {
  assert.equal(normalizeAngle(-1e-17), 0);
  assert.equal(normalizeAngle(-1e-17) < TWO_PI, true);
  assert.equal(Object.is(normalizeAngle(-0), 0), true);
  assert.equal(normalizeAngle(TWO_PI), 0);
});

// 20. Ch. 8 Veridian Sanctuary g1 shelters all 3 moths across sun 0/90/180/270 through flares
test('Ch. 8 Veridian Sanctuary g1 safely shelters all 3 moths at sun 0/90/180/270 through Solar Flares', () => {
  for (const sunDeg of [0, 90, 180, 270]) {
    const s = startChapter(7);
    s.sunAngle = degToRad(sunDeg);
    s.chime.x = 500;
    s.chime.y = 655;
    s.moths[0].x = 482;
    s.moths[0].y = 655;
    s.moths[1].x = 500;
    s.moths[1].y = 655;
    s.moths[2].x = 518;
    s.moths[2].y = 655;

    let flareActiveTicks = 0;
    for (let t = 0; t < 1800; t++) {
      stepGame(s, {}, FIXED_DT);
      drainEvents(s);
      if (s.flareActive) flareActiveTicks++;
    }
    const alive = s.moths.filter((m) => m.alive).length;
    assert.ok(flareActiveTicks > 150, `Expected active Solar Flares at sun=${sunDeg}°`);
    assert.equal(alive, 3, `Expected all 3 moths alive inside Ch. 8 g1 at sun=${sunDeg}°, got ${alive}`);
  }
});

// 21. Ch. 8 a1/a2 vs p4 gap allows moths through without penetration overlap
test('Ch. 8 gap between automatons a1/a2 and wall p4 avoids moth penetration overlap', () => {
  const s = startChapter(7);
  const lvl8 = getLevel(7);
  s.chime.x = 500;
  s.chime.y = 716;
  s.moths[0].x = 500;
  s.moths[0].y = 716;
  s.moths[1].x = 490;
  s.moths[1].y = 716;
  s.moths[2].x = 510;
  s.moths[2].y = 716;

  let maxAutoPen = 0;
  let maxObsPen = 0;
  for (let t = 0; t < 1200; t++) {
    stepGame(s, {}, FIXED_DT);
    drainEvents(s);
    for (const m of s.moths) {
      if (!m.alive) continue;
      for (const a of s.automatons) {
        const pen = a.r + MOTH_R - Math.hypot(m.x - a.x, m.y - a.y);
        if (pen > maxAutoPen) maxAutoPen = pen;
      }
      for (const o of lvl8.obstacles) {
        const res = resolveCircleVsRect(m.x, m.y, MOTH_R, o);
        if (res.hit) {
          const pen = Math.hypot(res.x - m.x, res.y - m.y);
          if (pen > maxObsPen) maxObsPen = pen;
        }
      }
    }
  }
  assert.equal(maxAutoPen, 0, `Expected zero automaton penetration, got ${maxAutoPen}`);
  assert.equal(maxObsPen, 0, `Expected zero obstacle penetration, got ${maxObsPen}`);
});

// 22. chimeTarget clears cleanly when clicking inside a solid pillar, and Ch. 8 clear updates highestUnlocked
test('chimeTarget clears cleanly on pillar collision and direct Ch. 8 clear updates highestUnlocked', () => {
  const s1 = startChapter(0);
  stepGame(s1, { chimeTargetWorld: { x: 500, y: 500 } }, FIXED_DT);
  runTicks(s1, 60, () => ({}));
  assert.equal(s1.chimeTarget, null, 'Expected chimeTarget to clear after reaching pillar p1 edge');

  const s8 = startChapter(7);
  s8.archwayOpen = true;
  s8.moths[0].x = 500;
  s8.moths[0].y = 160;
  s8.moths[1].x = 500;
  s8.moths[1].y = 500;
  s8.moths[2].x = 500;
  s8.moths[2].y = 500;
  stepGame(s8, {}, FIXED_DT);
  assert.equal(s8.phase, PHASES.VICTORY);
  assert.equal(s8.savedProgress.highestUnlocked, CHAPTER_COUNT - 1);
});

// 23. Replay score deduplication via chapterBestScores and totalScore
test('recordChapterScore deduplicates replayed clears and keeps totalScore equal to sum of chapterBestScores', () => {
  const sp = createDefaultSavedProgress();
  assert.equal(sp.chapterBestScores.length, CHAPTER_COUNT);
  assert.equal(sp.totalScore, 0);

  // Same chapter cleared twice with identical score (reproduces Ch. 1 2535 -> 2535, not 5070)
  recordChapterScore(sp, 0, 2535);
  assert.equal(sp.chapterBestScores[0], 2535);
  assert.equal(sp.totalScore, 2535);
  recordChapterScore(sp, 0, 2535);
  assert.equal(sp.chapterBestScores[0], 2535);
  assert.equal(sp.totalScore, 2535);

  // Lower score then higher score on Ch. 2
  recordChapterScore(sp, 1, 1800);
  assert.equal(sp.totalScore, 2535 + 1800);
  recordChapterScore(sp, 1, 2400);
  assert.equal(sp.chapterBestScores[1], 2400);
  assert.equal(sp.totalScore, 2535 + 2400);

  // Higher score then lower score on Ch. 2 keeps best
  recordChapterScore(sp, 1, 1500);
  assert.equal(sp.chapterBestScores[1], 2400);
  assert.equal(sp.totalScore, 2535 + 2400);
  assert.equal(sp.totalScore, computeTotalScore(sp));

  // Verify legacy save without chapterBestScores normalizes cleanly and doesn't double-count
  const legacyState = createInitialState(1337, { totalScore: 2535, bestScore: 2535 });
  assert.deepEqual(legacyState.savedProgress.chapterBestScores, new Array(CHAPTER_COUNT).fill(0));
  assert.equal(legacyState.savedProgress.totalScore, 2535);
  recordChapterScore(legacyState.savedProgress, 0, 2535);
  assert.equal(legacyState.savedProgress.totalScore, 2535);
  assert.equal(legacyState.savedProgress.bestScore, 2535);

  // Verify tampered mismatched totalScore in save with chapterBestScores is corrected to exact sum
  const tampered = createInitialState(1337, {
    chapterBestScores: [1000, 500, -99, NaN, 250.9, 0, 0, 0],
    totalScore: 999999,
  });
  assert.deepEqual(tampered.savedProgress.chapterBestScores, [1000, 500, 0, 0, 250, 0, 0, 0]);
  assert.equal(tampered.savedProgress.totalScore, 1750);
  assert.equal(tampered.savedProgress.totalScore, computeTotalScore(tampered.savedProgress));

  // Also verify live stepGame finalizeChapterClear deduplicates on replay
  const live = startChapter(0);
  live.archwayOpen = true;
  live.moths.forEach((m) => { m.x = 500; m.y = 160; });
  stepGame(live, {}, FIXED_DT);
  assert.equal(live.phase, PHASES.CHAPTER_CLEAR);
  const firstScore = live.score;
  assert.equal(live.savedProgress.chapterBestScores[0], firstScore);
  assert.equal(live.savedProgress.totalScore, firstScore);

  resetChapter(live);
  live.phase = PHASES.PLAYING;
  live.archwayOpen = true;
  live.moths.forEach((m) => { m.x = 500; m.y = 160; });
  stepGame(live, {}, FIXED_DT);
  assert.equal(live.phase, PHASES.CHAPTER_CLEAR);
  assert.equal(live.savedProgress.chapterBestScores[0], Math.max(firstScore, live.score));
  assert.equal(live.savedProgress.totalScore, computeTotalScore(live.savedProgress));
});

// 24. createStorage().load()/save() legacy migration, mute-before-clear, tampered rejection, and round-trip
test('createStorage preserves legacy totalScore on load and mute-before-clear while rejecting tampered totals', () => {
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const prevWindow = globalThis.window;

  function makeMockWindow(initialObj) {
    const store = new Map();
    if (initialObj !== undefined) {
      store.set('noonmark_save_v1', JSON.stringify(initialObj));
    }
    return {
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => { store.set(k, String(v)); },
        removeItem: (k) => { store.delete(k); },
      },
      _store: store,
    };
  }

  try {
    // a) Legacy save without chapterBestScores preserves totalScore on load()
    const legacyWin = makeMockWindow({ version: 1, totalScore: 2535, bestScore: 2535 });
    globalThis.window = legacyWin;
    const legacyStorage = createStorage();
    const legacyLoaded = legacyStorage.load();
    assert.equal(legacyLoaded.totalScore, 2535);
    assert.equal(legacyLoaded.bestScore, 2535);
    assert.deepEqual(legacyLoaded.chapterBestScores, new Array(CHAPTER_COUNT).fill(0));

    // Mutating returned object does not corrupt internal fallback
    legacyLoaded.chapterBestScores[0] = 777;
    assert.equal(legacyStorage.load().chapterBestScores[0], 0);

    // Mute toggle before clearing any chapter keeps legacy totalScore across reload
    const preClear = legacyStorage.load();
    preClear.muted = true;
    legacyStorage.save(preClear, { chapterCleared: false });
    const afterMuteRaw = JSON.parse(legacyWin._store.get('noonmark_save_v1'));
    assert.equal(afterMuteRaw.muted, true);
    assert.equal(afterMuteRaw.totalScore, 2535);
    assert.equal('chapterBestScores' in afterMuteRaw, false);
    const afterMuteReload = createStorage().load();
    assert.equal(afterMuteReload.muted, true);
    assert.equal(afterMuteReload.totalScore, 2535);

    // First chapter clear transitions cleanly to authoritative chapterBestScores
    afterMuteReload.chapterBestScores[0] = 1800;
    legacyStorage.save(afterMuteReload, { chapterCleared: true });
    const afterClear = createStorage().load();
    assert.equal(afterClear.chapterBestScores[0], 1800);
    assert.equal(afterClear.totalScore, 1800);

    // b) Tampered save with chapterBestScores rejects inflated totalScore
    globalThis.window = makeMockWindow({
      version: 1,
      chapterBestScores: [100, 0, 0, 0, 0, 12, 0, 0],
      totalScore: 999999,
    });
    const tamperedLoaded = createStorage().load();
    assert.deepEqual(tamperedLoaded.chapterBestScores, [100, 0, 0, 0, 0, 12, 0, 0]);
    assert.equal(tamperedLoaded.totalScore, 112);

    // Tampered all-zero chapterBestScores with inflated totalScore resolves to 0
    globalThis.window = makeMockWindow({
      version: 1,
      chapterBestScores: [0, 0, 0, 0, 0, 0, 0, 0],
      totalScore: 999999,
    });
    assert.equal(createStorage().load().totalScore, 0);

    // c) Round-trip save() / load() preserves chapterBestScores and totalScore
    const rtWin = makeMockWindow();
    globalThis.window = rtWin;
    const rtStorage = createStorage();
    const saveData = createDefaultSavedProgress();
    saveData.chapterBestScores = [2512, 2400, 0, 1950, 0, 0, 0, 0];
    saveData.totalScore = 999999; // save() must still derive sum
    saveData.bestScore = 2512;
    saveData.muted = true;
    assert.equal(rtStorage.save(saveData, { chapterCleared: true }), true);
    const reloaded = createStorage().load();
    assert.deepEqual(reloaded.chapterBestScores, [2512, 2400, 0, 1950, 0, 0, 0, 0]);
    assert.equal(reloaded.totalScore, 6862);
    assert.equal(reloaded.bestScore, 2512);
    assert.equal(reloaded.muted, true);
  } finally {
    if (hadWindow) {
      globalThis.window = prevWindow;
    } else {
      delete globalThis.window;
    }
  }
});
