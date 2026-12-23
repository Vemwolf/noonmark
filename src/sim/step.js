/**
 * Pure deterministic fixed-timestep simulation step for NOONMARK.
 * Zero DOM/Canvas/Audio/performance/Math.random references.
 */
import {
  AMBER_HEAT_MULT,
  ARCH_RESCUE_R,
  BEAM_HALF_W,
  BELL_BEAM_CHARGE_RATE,
  BELL_DECAY_RATE,
  BELL_DIRECT_CHARGE_RATE,
  CHIME_BOUND_R,
  CHIME_R,
  CHIME_SPEED,
  FLARE_ACTIVE_DURATION,
  FLARE_HEAT_RATE,
  FLARE_WARNING_DURATION,
  GUARDRAIL_DURATION,
  HEAT_COOL_RATE,
  HEAT_GAIN_RATE,
  HEAT_WARN_THRESHOLD,
  MIRROR_HIT_R,
  MIRROR_SNAP_RAD,
  MOTH_BOUND_R,
  MOTH_BURST_DURATION,
  MOTH_BURST_SPEED,
  MOTH_CRUISE_SPEED,
  MOTH_FOLLOW_DIST,
  MOTH_FOLLOW_TETHER_R,
  MOTH_R,
  MOTH_SEPARATION_DIST,
  PHASES,
  RESCUE_GRACE_DIST,
  RESCUE_GRACE_DURATION,
  SEAL_MELT_RATE,
  SHUTTER_SLIDE_SPEED,
  SUN_DRAG_MAX_SPEED,
  SUN_TICK_RAD,
  TWO_PI,
  VERIDIAN_COOL_RATE,
} from './constants.js';
import {
  castLightBeams,
  clampToCourtyard,
  getShadowPrimitives,
  getShutterCenter,
  getSolidRects,
  isPointInAmberZone,
  isPointInBeamWithTint,
  isPointInShade,
  isPointInVeridianZone,
  normalizeAngle,
  resolveCircleVsCircle,
  resolveCircleVsRect,
  sampleTrack,
  shortestAngleDiff,
} from './geometry.js';
import { CHAPTER_COUNT, degToRad, getLevel } from './levels.js';
import {
  getInteractTarget,
  isBellSealed,
  pushEvent,
  recordChapterScore,
  resetChapter,
} from './state.js';

function finalizeChapterClear(state, level) {
  let rescuedCount = 0;
  for (let i = 0; i < state.moths.length; i++) {
    if (state.moths[i].rescued) rescuedCount++;
  }
  let bellsLit = 0;
  for (let i = 0; i < state.bells.length; i++) {
    if (state.bells[i].lit) bellsLit++;
  }

  // 3 Mastery Marks
  let marks = 1; // Archway Reached
  if (rescuedCount === level.mothSpawns.length) {
    marks += 1; // Unbroken Flock
  }
  if (state.timeElapsed <= level.parTime && state.sunRotations <= level.parRotations) {
    marks += 1; // Swift Solstice
  }

  const timeBonus = Math.max(0, Math.floor((level.parTime - state.timeElapsed) * 10));
  const chapterScore =
    500 + rescuedCount * 300 + bellsLit * 150 + timeBonus + marks * 250;

  state.chapterMarks = marks;
  state.score = chapterScore;
  state.flareActive = false;
  state.flareWarning = false;
  state.flarePhase = 'cooldown';

  // Persist best marks & times cleanly in savedProgress
  const sp = state.savedProgress;
  if (sp) {
    const idx = state.chapterIndex;
    if (marks > sp.chapterMarks[idx]) {
      sp.chapterMarks[idx] = marks;
    }
    if (sp.bestTimes[idx] === 0 || state.timeElapsed < sp.bestTimes[idx]) {
      sp.bestTimes[idx] = state.timeElapsed;
    }
    recordChapterScore(sp, idx, chapterScore);
    const nextUnlock = Math.min(CHAPTER_COUNT - 1, idx + 1);
    if (nextUnlock > sp.highestUnlocked) {
      sp.highestUnlocked = nextUnlock;
    }
  }

  if (state.chapterIndex >= CHAPTER_COUNT - 1) {
    state.phase = PHASES.VICTORY;
    pushEvent(state, 'victory', level.archway.x, level.archway.y, 1, {
      score: chapterScore,
      marks,
      rescuedCount,
    });
  } else {
    state.phase = PHASES.CHAPTER_CLEAR;
    pushEvent(state, 'chapter_clear', level.archway.x, level.archway.y, 1, {
      score: chapterScore,
      marks,
      rescuedCount,
    });
  }
}

function handleDirectPointerInteract(state, level, target) {
  const tx = target.x;
  const ty = target.y;
  const dir = target.dir === -1 ? -1 : 1;

  // Check Bronze Mirrors first (generous click radius)
  for (let i = 0; i < state.mirrors.length; i++) {
    const m = state.mirrors[i];
    if (Math.hypot(tx - m.x, ty - m.y) <= MIRROR_HIT_R + 10) {
      m.angle = normalizeAngle(m.angle + dir * MIRROR_SNAP_RAD);
      pushEvent(state, 'mirror_flip', m.x, m.y, 1, { id: m.id, angle: m.angle });
      return true;
    }
  }

  // Check Pushable Sandstone Shutters
  for (let i = 0; i < state.shutters.length; i++) {
    const s = state.shutters[i];
    const hw = s.w * 0.5 + 14;
    const hh = s.h * 0.5 + 14;
    if (tx >= s.x - hw && tx <= s.x + hw && ty >= s.y - hh && ty <= s.y + hh) {
      s.targetPos = s.targetPos < 0.5 ? 1 : 0;
      pushEvent(state, 'shutter_slide', s.x, s.y, 1, { id: s.id, targetPos: s.targetPos });
      return true;
    }
  }

  return false;
}

function stepTitleDiorama(state, level, dt) {
  state.titleTime += dt;
  // Gentle living morning sun arc keeping moths comfortably shaded
  const baseRad = degToRad(level.startSunDeg);
  state.sunAngle = normalizeAngle(baseRad + Math.sin(state.titleTime * 0.35) * degToRad(14));

  // Advance automatons if present (for future diorama versatility)
  if (level.automatons) {
    for (let i = 0; i < state.automatons.length; i++) {
      const def = level.automatons[i];
      const st = state.automatons[i];
      st.distance += def.speed * 0.45 * dt;
      const sample = sampleTrack(def.track, Boolean(def.loop), st.distance);
      st.x = sample.x;
      st.y = sample.y;
      st.angle = sample.angle;
    }
  }

  // Compute primitives so renderer can draw unified shadow & beams live
  state.lastPrimitives = getShadowPrimitives(level, state, state.sunAngle);
  state.lastBeams = castLightBeams(level, state, state.sunAngle, state.lastPrimitives);

  // Moths remain calm and cool in shade during title diorama
  for (let i = 0; i < state.moths.length; i++) {
    const m = state.moths[i];
    m.heat = 0;
    m.inShade = true;
    m.cooling = false;
  }
}

function resolveMothCollisions(x, y, solidRects, cisterns, automatons) {
  let mx = x;
  let my = y;
  let hitCistern = false;

  // 1. Push out of moving automatons
  for (let i = 0; i < automatons.length; i++) {
    const a = automatons[i];
    const res = resolveCircleVsCircle(mx, my, MOTH_R, a.x, a.y, a.r);
    mx = res.x;
    my = res.y;
  }

  // 2. Push out of cistern water pools (dry-coping solid boundary for moths)
  for (let i = 0; i < cisterns.length; i++) {
    const res = resolveCircleVsRect(mx, my, MOTH_R, cisterns[i]);
    if (res.hit) {
      hitCistern = true;
      mx = res.x;
      my = res.y;
    }
  }

  // 3. Push out of solid architectural rects (pillars, walls, shutters)
  for (let i = 0; i < solidRects.length; i++) {
    const res = resolveCircleVsRect(mx, my, MOTH_R, solidRects[i]);
    mx = res.x;
    my = res.y;
  }

  // 4. Second safety pass against pillars/walls so shutters never pinch moths inside
  for (let i = 0; i < solidRects.length; i++) {
    if (solidRects[i].kind === 'shutter') continue;
    const res = resolveCircleVsRect(mx, my, MOTH_R, solidRects[i]);
    mx = res.x;
    my = res.y;
  }

  // 5. Clamp inside playable travertine courtyard
  const clamped = clampToCourtyard(mx, my, MOTH_BOUND_R);
  return { x: clamped.x, y: clamped.y, hitCistern };
}

export function stepGame(state, input = {}, dt = 1 / 60) {
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 1 / 60;
  const level = getLevel(state.chapterIndex);

  if (input.mutePressed) {
    state.muted = !state.muted;
    if (state.savedProgress) state.savedProgress.muted = state.muted;
  }

  if (state.phase === PHASES.TITLE) {
    stepTitleDiorama(state, level, safeDt);
    return state;
  }

  if (state.phase === PHASES.PAUSED) {
    if (input.restartPressed) {
      resetChapter(state);
      state.phase = PHASES.PLAYING;
      return state;
    }
    if (input.pausePressed) {
      state.phase = PHASES.PLAYING;
      state.paused = false;
    }
    return state;
  }

  if (state.phase === PHASES.CHAPTER_CLEAR || state.phase === PHASES.VICTORY || state.phase === PHASES.GAME_OVER) {
    state.flareActive = false;
    state.flareWarning = false;
    if (input.restartPressed) {
      resetChapter(state);
      state.phase = PHASES.PLAYING;
    }
    return state;
  }

  // --- Phase: PLAYING ---
  if (input.pausePressed) {
    state.phase = PHASES.PAUSED;
    state.paused = true;
    return state;
  }

  if (input.restartPressed) {
    resetChapter(state);
    state.phase = PHASES.PLAYING;
    return state;
  }

  state.paused = false;
  state.tick += 1;
  state.timeElapsed += safeDt;

  if (state.burstTimer > 0) {
    state.burstTimer = Math.max(0, state.burstTimer - safeDt);
  }
  if (state.bellChargeSfxTimer > 0) {
    state.bellChargeSfxTimer = Math.max(0, state.bellChargeSfxTimer - safeDt);
  }
  if (state.cisternSfxTimer > 0) {
    state.cisternSfxTimer = Math.max(0, state.cisternSfxTimer - safeDt);
  }

  // 1. Horizon Ring sun azimuth rotation
  const prevSunAngle = state.sunAngle;
  let totalDelta = 0;

  if (
    input.sunTargetRad !== null &&
    input.sunTargetRad !== undefined &&
    Number.isFinite(input.sunTargetRad)
  ) {
    const diff = shortestAngleDiff(state.sunAngle, input.sunTargetRad);
    const maxStep = SUN_DRAG_MAX_SPEED * safeDt;
    const step = Math.max(-maxStep, Math.min(maxStep, diff));
    totalDelta += step;
  }
  if (Number.isFinite(input.sunDeltaRad) && input.sunDeltaRad !== 0) {
    totalDelta += input.sunDeltaRad;
  }

  if (totalDelta !== 0) {
    state.sunAngle = normalizeAngle(prevSunAngle + totalDelta);
    const absDelta = Math.abs(totalDelta);
    state.sunRotations += absDelta / TWO_PI;
    state.onboardingSunDelta += absDelta;

    const newBucket = Math.floor(state.sunAngle / SUN_TICK_RAD);
    if (newBucket !== state.sunTickBucket) {
      state.sunTickBucket = newBucket;
      pushEvent(state, 'sun_tick', 500, 500, 0.7, { angle: state.sunAngle });
    }
  }

  // 2. Patrolling Brass Automatons
  if (level.automatons) {
    for (let i = 0; i < state.automatons.length; i++) {
      const def = level.automatons[i];
      const st = state.automatons[i];
      st.distance += def.speed * safeDt;
      const sample = sampleTrack(def.track, Boolean(def.loop), st.distance);
      st.x = sample.x;
      st.y = sample.y;
      st.angle = sample.angle;
    }
  }

  // 3. Pushable Sandstone Shutters interpolation
  if (level.shutters) {
    for (let i = 0; i < state.shutters.length; i++) {
      const def = level.shutters[i];
      const st = state.shutters[i];
      if (st.pos !== st.targetPos) {
        const diff = st.targetPos - st.pos;
        const step = SHUTTER_SLIDE_SPEED * safeDt;
        if (Math.abs(diff) <= step) {
          st.pos = st.targetPos;
        } else {
          st.pos += Math.sign(diff) * step;
        }
        const center = getShutterCenter(def, st.pos);
        st.x = center.x;
        st.y = center.y;
      }
    }
  }

  // 4. Direct pointer click/tap on Mirror or Shutter
  if (
    input.interactTargetWorld &&
    Number.isFinite(input.interactTargetWorld.x) &&
    Number.isFinite(input.interactTargetWorld.y)
  ) {
    handleDirectPointerInteract(state, level, input.interactTargetWorld);
  }

  // 5. Keeper's Chime movement
  const moveX = Number.isFinite(input.chimeMoveX) ? input.chimeMoveX : 0;
  const moveY = Number.isFinite(input.chimeMoveY) ? input.chimeMoveY : 0;
  const moveLen = Math.hypot(moveX, moveY);
  const prevChimeX = state.chime.x;
  const prevChimeY = state.chime.y;
  let movedTowardTarget = false;

  if (moveLen > 0.01) {
    const scale = moveLen > 1 ? 1 / moveLen : 1;
    state.chime.x += moveX * scale * CHIME_SPEED * safeDt;
    state.chime.y += moveY * scale * CHIME_SPEED * safeDt;
    state.chimeTarget = null;
  } else {
    if (
      input.chimeTargetWorld &&
      Number.isFinite(input.chimeTargetWorld.x) &&
      Number.isFinite(input.chimeTargetWorld.y)
    ) {
      state.chimeTarget = clampToCourtyard(
        input.chimeTargetWorld.x,
        input.chimeTargetWorld.y,
        CHIME_BOUND_R
      );
    }
    if (state.chimeTarget) {
      movedTowardTarget = true;
      const dx = state.chimeTarget.x - state.chime.x;
      const dy = state.chimeTarget.y - state.chime.y;
      const dist = Math.hypot(dx, dy);
      const step = CHIME_SPEED * safeDt;
      if (dist <= Math.max(4, step)) {
        state.chime.x = state.chimeTarget.x;
        state.chime.y = state.chimeTarget.y;
        state.chimeTarget = null;
      } else {
        state.chime.x += (dx / dist) * step;
        state.chime.y += (dy / dist) * step;
      }
    }
  }

  const solidRects = getSolidRects(level, state);
  let chimeHitSolid = false;
  for (let i = 0; i < solidRects.length; i++) {
    const res = resolveCircleVsRect(state.chime.x, state.chime.y, CHIME_R, solidRects[i]);
    if (res.hit) chimeHitSolid = true;
    state.chime.x = res.x;
    state.chime.y = res.y;
  }
  const chimeClamped = clampToCourtyard(state.chime.x, state.chime.y, CHIME_BOUND_R);
  state.chime.x = chimeClamped.x;
  state.chime.y = chimeClamped.y;

  // Clear click target cleanly if blocked against a pillar/wall with negligible displacement
  if (movedTowardTarget && state.chimeTarget && chimeHitSolid) {
    if (Math.hypot(state.chime.x - prevChimeX, state.chime.y - prevChimeY) < 0.25) {
      state.chimeTarget = null;
    }
  }

  // 6. Action key (Space): Chime Call burst + interact nearest mirror/shutter
  if (input.actionPressed) {
    state.burstTimer = MOTH_BURST_DURATION;
    for (let i = 0; i < state.moths.length; i++) {
      state.moths[i].guardrailTimer = 0;
    }
    pushEvent(state, 'chime_call', state.chime.x, state.chime.y, 1);

    const target = getInteractTarget(state);
    if (target) {
      if (target.kind === 'mirror') {
        const m = state.mirrors.find((item) => item.id === target.id);
        if (m) {
          m.angle = normalizeAngle(m.angle + MIRROR_SNAP_RAD);
          pushEvent(state, 'mirror_flip', m.x, m.y, 1, { id: m.id, angle: m.angle });
        }
      } else if (target.kind === 'shutter') {
        const s = state.shutters.find((item) => item.id === target.id);
        if (s) {
          s.targetPos = s.targetPos < 0.5 ? 1 : 0;
          pushEvent(state, 'shutter_slide', s.x, s.y, 1, { id: s.id, targetPos: s.targetPos });
        }
      }
    }
  }

  if (Number.isFinite(input.pushShutterDir) && input.pushShutterDir !== 0) {
    const target = getInteractTarget(state);
    if (target && target.kind === 'shutter') {
      const s = state.shutters.find((item) => item.id === target.id);
      if (s) {
        const desired = input.pushShutterDir > 0 ? 1 : 0;
        if (s.targetPos !== desired) {
          s.targetPos = desired;
          pushEvent(state, 'shutter_slide', s.x, s.y, 1, { id: s.id, targetPos: s.targetPos });
        }
      }
    }
  }

  // 7. Recompute unified shadows & analytical mirror beams
  const primitives = getShadowPrimitives(level, state, state.sunAngle);
  const beams = castLightBeams(level, state, state.sunAngle, primitives);
  state.lastPrimitives = primitives;
  state.lastBeams = beams;

  // 8. Ch. 8 Solar Flare cycle (halts permanently once archway opens / Great Gnomon re-forged)
  if (level.flareCooldown > 0 && !state.archwayOpen) {
    state.flareTimer -= safeDt;
    if (state.flareTimer <= 0) {
      if (state.flarePhase === 'cooldown') {
        state.flarePhase = 'warning';
        state.flareWarning = true;
        state.flareActive = false;
        state.flareTimer = FLARE_WARNING_DURATION;
        pushEvent(state, 'flare_warn', 500, 500, 1);
      } else if (state.flarePhase === 'warning') {
        state.flarePhase = 'active';
        state.flareWarning = false;
        state.flareActive = true;
        state.flareTimer = FLARE_ACTIVE_DURATION;
        pushEvent(state, 'flare_pulse', 500, 500, 1);
      } else {
        state.flarePhase = 'cooldown';
        state.flareWarning = false;
        state.flareActive = false;
        state.flareTimer = level.flareCooldown;
      }
    }
  } else {
    state.flareWarning = false;
    state.flareActive = false;
  }

  // 9. Wax Seals (respect beamOnly sun-hood canopy!)
  for (let i = 0; i < state.waxSeals.length; i++) {
    const ws = state.waxSeals[i];
    if (ws.melted) continue;

    let maxBeamPower = 0;
    for (let bi = 0; bi < beams.length; bi++) {
      const seg = beams[bi];
      if (seg.hitType === 'wax_seal' && seg.hitId === ws.id && seg.power > maxBeamPower) {
        maxBeamPower = seg.power;
      }
    }

    let meltPower = maxBeamPower;
    if (meltPower === 0 && !ws.beamOnly && !isPointInShade(ws.x, ws.y, primitives)) {
      meltPower = isPointInAmberZone(ws.x, ws.y, level, state.sunAngle, primitives) ? 2.0 : 1.0;
    }

    if (meltPower > 0) {
      ws.meltProgress = Math.min(1, ws.meltProgress + SEAL_MELT_RATE * meltPower * safeDt);
      if (ws.meltProgress >= 1) {
        ws.melted = true;
        pushEvent(state, 'wax_melt', ws.x, ws.y, 1, { id: ws.id, unlocksId: ws.unlocksId });
      }
    }
  }

  // 10. Vesper Bells (respect sealed state & beamOnly sun-hood canopy!)
  let litCount = 0;
  let anyBellCharging = false;
  for (let i = 0; i < state.bells.length; i++) {
    const bell = state.bells[i];
    if (bell.lit) {
      litCount++;
      continue;
    }
    if (isBellSealed(state, bell.id)) {
      continue;
    }

    let maxBeamPower = 0;
    for (let bi = 0; bi < beams.length; bi++) {
      const seg = beams[bi];
      if (seg.hitType === 'bell' && seg.hitId === bell.id && seg.power > maxBeamPower) {
        maxBeamPower = seg.power;
      }
    }

    let chargeRate = 0;
    if (maxBeamPower > 0) {
      chargeRate = BELL_BEAM_CHARGE_RATE * maxBeamPower;
    } else if (!bell.beamOnly && !isPointInShade(bell.x, bell.y, primitives)) {
      const inAmber = isPointInAmberZone(bell.x, bell.y, level, state.sunAngle, primitives);
      chargeRate = inAmber ? BELL_DIRECT_CHARGE_RATE * 2.0 : BELL_DIRECT_CHARGE_RATE;
    }

    if (chargeRate > 0) {
      anyBellCharging = true;
      bell.charge = Math.min(1, bell.charge + chargeRate * safeDt);
      if (bell.charge >= 1) {
        bell.charge = 1;
        bell.lit = true;
        litCount++;
        pushEvent(state, 'bell_lit', bell.x, bell.y, 1, {
          id: bell.id,
          bellIndex: i,
          litCount,
          totalBells: state.bells.length,
        });
      }
    } else {
      bell.charge = Math.max(0, bell.charge - BELL_DECAY_RATE * safeDt);
    }
  }

  if (anyBellCharging && state.bellChargeSfxTimer <= 0) {
    state.bellChargeSfxTimer = 0.25;
    pushEvent(state, 'bell_charge', state.chime.x, state.chime.y, 0.5);
  }

  if (!state.archwayOpen && state.bells.length > 0 && litCount === state.bells.length) {
    state.archwayOpen = true;
    // In Ch. 8, re-forging the Great Gnomon halts Solar Flares immediately & safely
    state.flareWarning = false;
    state.flareActive = false;
    state.flarePhase = 'cooldown';
    pushEvent(state, 'archway_open', level.archway.x, level.archway.y, 1);
  }

  // 11. Ink-Moth flocking, shade-rim guardrail, dry-coping collisions, heat & rescue
  const cisterns = level.cisterns || [];
  const activeSpeed = state.burstTimer > 0 ? MOTH_BURST_SPEED : MOTH_CRUISE_SPEED;
  const chimeProtected =
    isPointInShade(state.chime.x, state.chime.y, primitives) ||
    isPointInVeridianZone(state.chime.x, state.chime.y, level, state.sunAngle, primitives) ||
    isPointInBeamWithTint(state.chime.x, state.chime.y, beams, 'veridian', BEAM_HALF_W + MOTH_R);

  for (let i = 0; i < state.moths.length; i++) {
    const m = state.moths[i];
    if (!m.alive || m.rescued) continue;

    const prevInShade = m.inShade;
    const curOpaqueShade = isPointInShade(m.x, m.y, primitives);
    const curVeridian =
      isPointInVeridianZone(m.x, m.y, level, state.sunAngle, primitives) ||
      isPointInBeamWithTint(m.x, m.y, beams, 'veridian', BEAM_HALF_W + MOTH_R);
    const curProtected = curOpaqueShade || curVeridian;

    // Flocking desired velocity
    let vx = 0;
    let vy = 0;

    const toChimeX = state.chime.x - m.x;
    const toChimeY = state.chime.y - m.y;
    const distChime = Math.hypot(toChimeX, toChimeY);

    // Pull decisively back into the Chime's cool zone if exposed right beside it
    const seekingRefuge = !curProtected && chimeProtected;
    const followDist = seekingRefuge ? 10 : MOTH_FOLLOW_DIST;

    if (distChime > followDist && distChime <= MOTH_FOLLOW_TETHER_R) {
      const basePull = Math.min(1, (distChime - followDist) / (seekingRefuge ? 30 : 60));
      const pull = seekingRefuge ? Math.max(0.65, basePull) : basePull;
      vx += (toChimeX / distChime) * activeSpeed * pull;
      vy += (toChimeY / distChime) * activeSpeed * pull;
    }

    // Soft deterministic separation so the 3 moths always read distinctly
    for (let j = 0; j < state.moths.length; j++) {
      if (i === j) continue;
      const other = state.moths[j];
      if (!other.alive || other.rescued) continue;
      const dx = m.x - other.x;
      const dy = m.y - other.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-4 && d < MOTH_SEPARATION_DIST) {
        const push = ((MOTH_SEPARATION_DIST - d) / MOTH_SEPARATION_DIST) * 110;
        vx += (dx / d) * push;
        vy += (dy / d) * push;
      }
    }

    // Clamp max velocity magnitude
    const vLen = Math.hypot(vx, vy);
    if (vLen > activeSpeed) {
      vx = (vx / vLen) * activeSpeed;
      vy = (vy / vLen) * activeSpeed;
    }

    let nextX = m.x + vx * safeDt;
    let nextY = m.y + vy * safeDt;

    // Shade-Rim Guardrail: hesitate briefly on cool edge unless bursting via Space
    if (curProtected && state.burstTimer <= 0 && vLen > 8) {
      const nextOpaque = isPointInShade(nextX, nextY, primitives);
      const nextVeridian =
        isPointInVeridianZone(nextX, nextY, level, state.sunAngle, primitives) ||
        isPointInBeamWithTint(nextX, nextY, beams, 'veridian', BEAM_HALF_W + MOTH_R);
      if (!nextOpaque && !nextVeridian) {
        if (m.guardrailTimer < GUARDRAIL_DURATION) {
          m.guardrailTimer += safeDt;
          nextX = m.x;
          nextY = m.y;
          vx = 0;
          vy = 0;
        }
      } else {
        m.guardrailTimer = Math.max(0, m.guardrailTimer - safeDt * 2);
      }
    } else if (!curProtected) {
      m.guardrailTimer = 0;
    }

    const col = resolveMothCollisions(nextX, nextY, solidRects, cisterns, state.automatons);
    m.x = col.x;
    m.y = col.y;
    m.vx = vx;
    m.vy = vy;

    if (col.hitCistern && state.cisternSfxTimer <= 0) {
      state.cisternSfxTimer = 0.35;
      pushEvent(state, 'cistern_ripple', m.x, m.y, 0.7);
    }

    // Re-evaluate final shade/glass state at resolved coordinates
    const finalOpaque = isPointInShade(m.x, m.y, primitives);
    const finalVeridian =
      isPointInVeridianZone(m.x, m.y, level, state.sunAngle, primitives) ||
      isPointInBeamWithTint(m.x, m.y, beams, 'veridian', BEAM_HALF_W + MOTH_R);
    const finalAmber =
      !finalOpaque &&
      !finalVeridian &&
      (isPointInAmberZone(m.x, m.y, level, state.sunAngle, primitives) ||
        isPointInBeamWithTint(m.x, m.y, beams, 'amber', BEAM_HALF_W + MOTH_R * 0.5));

    m.inShade = finalOpaque || finalVeridian;
    m.cooling = finalVeridian;

    if (m.cooling) {
      m.heat = Math.max(0, m.heat - VERIDIAN_COOL_RATE * safeDt);
    } else if (m.inShade) {
      m.heat = Math.max(0, m.heat - HEAT_COOL_RATE * safeDt);
    } else {
      const rate = state.flareActive
        ? FLARE_HEAT_RATE
        : finalAmber
        ? HEAT_GAIN_RATE * AMBER_HEAT_MULT
        : HEAT_GAIN_RATE;
      m.heat = Math.min(1, m.heat + rate * safeDt);
    }

    if (m.heat >= HEAT_WARN_THRESHOLD && !m.warnedHeat) {
      m.warnedHeat = true;
      pushEvent(state, 'moth_heat_warn', m.x, m.y, m.heat, { id: m.id });
    } else if (m.heat < HEAT_WARN_THRESHOLD * 0.6) {
      m.warnedHeat = false;
    }

    if (!prevInShade && m.inShade && m.heat > 0.2) {
      pushEvent(state, 'moth_cool', m.x, m.y, 0.8, { id: m.id });
    }

    if (m.heat >= 1) {
      m.heat = 1;
      m.alive = false;
      pushEvent(state, 'moth_scorch', m.x, m.y, 1, { id: m.id });
      continue;
    }

    // Archway rescue
    if (state.archwayOpen) {
      const distArch = Math.hypot(m.x - level.archway.x, m.y - level.archway.y);
      if (distArch <= ARCH_RESCUE_R) {
        m.rescued = true;
        pushEvent(state, 'moth_rescue', m.x, m.y, 1, { id: m.id });
        if (state.rescueGraceTimer < 0) {
          state.rescueGraceTimer = RESCUE_GRACE_DURATION;
        }
      }
    }
  }

  // 12. Check win / grace window / game over transitions
  let aliveCount = 0;
  let rescuedCount = 0;
  let trailingNearby = false;

  for (let i = 0; i < state.moths.length; i++) {
    const m = state.moths[i];
    if (m.rescued) {
      rescuedCount++;
    } else if (m.alive) {
      aliveCount++;
      if (Math.hypot(m.x - level.archway.x, m.y - level.archway.y) <= RESCUE_GRACE_DIST) {
        trailingNearby = true;
      }
    }
  }

  if (rescuedCount > 0) {
    if (aliveCount === 0) {
      finalizeChapterClear(state, level);
    } else if (trailingNearby) {
      state.rescueGraceTimer -= safeDt;
      if (state.rescueGraceTimer <= 0) {
        finalizeChapterClear(state, level);
      }
    } else {
      finalizeChapterClear(state, level);
    }
  } else if (aliveCount === 0) {
    state.phase = PHASES.GAME_OVER;
    state.flareActive = false;
    state.flareWarning = false;
    state.gameOverReason = 'The last Ink-Moth was overcome by the noon glare.';
    pushEvent(state, 'game_over', state.chime.x, state.chime.y, 1);
  }

  return state;
}
