/**
 * Pure simulation state factory, chapter loader, event queue, and read-only
 * snapshot serializer for NOONMARK: The Sundial Courtyard.
 */
import {
  INTERACT_RADIUS,
  MAX_EVENTS,
  PHASES,
} from './constants.js';
import {
  getShutterCenter,
  normalizeAngle,
  sampleTrack,
} from './geometry.js';
import {
  CHAPTER_COUNT,
  degToRad,
  getLevel,
} from './levels.js';

export function createDefaultSavedProgress() {
  return {
    version: 1,
    highestUnlocked: 0,
    chapterMarks: new Array(CHAPTER_COUNT).fill(0),
    bestTimes: new Array(CHAPTER_COUNT).fill(0),
    chapterBestScores: new Array(CHAPTER_COUNT).fill(0),
    bestScore: 0,
    totalScore: 0,
    muted: false,
  };
}

function normalizeSavedProgress(raw) {
  const base = createDefaultSavedProgress();
  if (!raw || typeof raw !== 'object') return base;
  if (Number.isFinite(raw.highestUnlocked)) {
    base.highestUnlocked = Math.max(0, Math.min(CHAPTER_COUNT - 1, raw.highestUnlocked | 0));
  }
  if (Array.isArray(raw.chapterMarks)) {
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const v = raw.chapterMarks[i];
      base.chapterMarks[i] = Number.isFinite(v) ? Math.max(0, Math.min(3, v | 0)) : 0;
    }
  }
  if (Array.isArray(raw.bestTimes)) {
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const v = raw.bestTimes[i];
      base.bestTimes[i] = Number.isFinite(v) && v >= 0 ? v : 0;
    }
  }
  if (Array.isArray(raw.chapterBestScores)) {
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const v = raw.chapterBestScores[i];
      base.chapterBestScores[i] = Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    }
    base.totalScore = computeTotalScore(base);
  } else if (Number.isFinite(raw.totalScore) && raw.totalScore >= 0) {
    base.totalScore = Math.floor(raw.totalScore);
  }
  if (Number.isFinite(raw.bestScore) && raw.bestScore >= 0) {
    base.bestScore = Math.floor(raw.bestScore);
  }
  if (typeof raw.muted === 'boolean') {
    base.muted = raw.muted;
  }
  return base;
}

export function computeTotalMarks(savedProgress) {
  if (!savedProgress || !Array.isArray(savedProgress.chapterMarks)) return 0;
  let sum = 0;
  for (let i = 0; i < savedProgress.chapterMarks.length; i++) {
    sum += savedProgress.chapterMarks[i] || 0;
  }
  return sum;
}

export function computeTotalScore(savedProgress) {
  if (!savedProgress || !Array.isArray(savedProgress.chapterBestScores)) return 0;
  let sum = 0;
  for (let i = 0; i < CHAPTER_COUNT; i++) {
    const v = savedProgress.chapterBestScores[i];
    if (Number.isFinite(v) && v > 0) sum += Math.floor(v);
  }
  return sum;
}

export function recordChapterScore(savedProgress, chapterIndex, score) {
  if (!savedProgress || typeof savedProgress !== 'object') return 0;
  if (
    !Array.isArray(savedProgress.chapterBestScores) ||
    savedProgress.chapterBestScores.length !== CHAPTER_COUNT
  ) {
    const next = new Array(CHAPTER_COUNT).fill(0);
    if (Array.isArray(savedProgress.chapterBestScores)) {
      for (let i = 0; i < Math.min(CHAPTER_COUNT, savedProgress.chapterBestScores.length); i++) {
        const v = savedProgress.chapterBestScores[i];
        next[i] = Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
      }
    }
    savedProgress.chapterBestScores = next;
  }
  const safeScore = Number.isFinite(score) && score >= 0 ? Math.floor(score) : 0;
  const idx = Math.floor(chapterIndex);
  if (idx >= 0 && idx < CHAPTER_COUNT) {
    const prevBest =
      Number.isFinite(savedProgress.chapterBestScores[idx]) &&
      savedProgress.chapterBestScores[idx] >= 0
        ? Math.floor(savedProgress.chapterBestScores[idx])
        : 0;
    savedProgress.chapterBestScores[idx] = Math.max(prevBest, safeScore);
    const prevOverall =
      Number.isFinite(savedProgress.bestScore) && savedProgress.bestScore >= 0
        ? Math.floor(savedProgress.bestScore)
        : 0;
    savedProgress.bestScore = Math.max(prevOverall, safeScore);
  }
  savedProgress.totalScore = computeTotalScore(savedProgress);
  return savedProgress.totalScore;
}

export function pushEvent(state, type, x = 0, y = 0, intensity = 1, meta = null) {
  if (!state.events) state.events = [];
  if (state.events.length >= MAX_EVENTS) return;
  const ev = { type, x, y, intensity };
  if (meta !== null && meta !== undefined) {
    ev.meta = meta;
  }
  state.events.push(ev);
}

export function drainEvents(state) {
  if (!state.events || state.events.length === 0) return [];
  const out = state.events.slice();
  state.events.length = 0;
  return out;
}

export function isBellSealed(state, bellId) {
  if (!state.waxSeals) return false;
  for (let i = 0; i < state.waxSeals.length; i++) {
    const ws = state.waxSeals[i];
    if (ws.unlocksId === bellId && !ws.melted) return true;
  }
  return false;
}

export function loadChapterState(state, chapterIndex) {
  const idx = Math.max(0, Math.min(CHAPTER_COUNT - 1, chapterIndex | 0));
  const level = getLevel(idx);

  state.chapterIndex = idx;
  state.chapterTitle = level.title;
  state.sunAngle = normalizeAngle(degToRad(level.startSunDeg));
  state.sunElevation = level.elevationDeg;
  state.sunTickBucket = Math.floor(state.sunAngle / (Math.PI / 18));
  state.onboardingSunDelta = 0;

  state.chime = { x: level.chimeSpawn.x, y: level.chimeSpawn.y };
  state.chimeTarget = null;
  state.burstTimer = 0;

  state.moths = level.mothSpawns.map((sp) => ({
    id: sp.id,
    x: sp.x,
    y: sp.y,
    vx: 0,
    vy: 0,
    heat: 0,
    alive: true,
    rescued: false,
    inShade: true,
    cooling: false,
    guardrailTimer: 0,
    warnedHeat: false,
  }));

  state.bells = level.bells.map((b) => ({
    id: b.id,
    x: b.x,
    y: b.y,
    charge: 0,
    lit: false,
    beamOnly: Boolean(b.beamOnly),
  }));

  state.mirrors = (level.mirrors || []).map((m) => ({
    id: m.id,
    x: m.x,
    y: m.y,
    angle: normalizeAngle(degToRad(m.startAngleDeg)),
  }));

  state.waxSeals = (level.waxSeals || []).map((ws) => ({
    id: ws.id,
    x: ws.x,
    y: ws.y,
    unlocksId: ws.unlocksId,
    melted: false,
    beamOnly: Boolean(ws.beamOnly),
    meltProgress: 0,
  }));

  state.shutters = (level.shutters || []).map((s) => {
    const startPos = Number.isFinite(s.startPos) ? s.startPos : 0;
    const center = getShutterCenter(s, startPos);
    return {
      id: s.id,
      x: center.x,
      y: center.y,
      w: s.w,
      h: s.h,
      pos: startPos,
      targetPos: startPos,
    };
  });

  state.automatons = (level.automatons || []).map((a) => {
    const sample = sampleTrack(a.track, Boolean(a.loop), 0);
    return {
      id: a.id,
      x: sample.x,
      y: sample.y,
      r: a.r,
      speed: a.speed,
      loop: Boolean(a.loop),
      distance: 0,
      angle: sample.angle,
    };
  });

  state.archwayOpen = false;
  state.rescueGraceTimer = -1;
  state.flareActive = false;
  state.flareWarning = false;
  state.flareCooldown = level.flareCooldown || 0;
  state.flareTimer = level.flareCooldown || 0;
  state.flarePhase = 'cooldown';

  state.score = 0;
  state.chapterMarks = 0;
  state.timeElapsed = 0;
  state.sunRotations = 0;
  state.paused = false;
  state.gameOverReason = '';
  state.events = [];
  state.lastBeams = [];
  state.lastPrimitives = null;
  state.bellChargeSfxTimer = 0;
  state.cisternSfxTimer = 0;
  state.titleTime = 0;
  state.tick = 0;

  // Preserve per-chapter RNG reproducibility by deriving from baseSeed + idx
  state.rngState = (state.baseSeed + Math.imul(idx + 1, 2654435761)) | 0;
  return state;
}

export function resetChapter(state) {
  return loadChapterState(state, state.chapterIndex);
}

export function createInitialState(seed = 1337, savedProgress = null) {
  const progress = normalizeSavedProgress(savedProgress);
  const state = {
    phase: PHASES.TITLE,
    baseSeed: seed | 0,
    rngState: seed | 0,
    tick: 0,
    chapterIndex: 0,
    chapterTitle: '',
    sunAngle: 0,
    sunElevation: 26,
    sunTickBucket: 0,
    onboardingSunDelta: 0,
    chime: { x: 0, y: 0 },
    chimeTarget: null,
    burstTimer: 0,
    moths: [],
    bells: [],
    mirrors: [],
    waxSeals: [],
    shutters: [],
    automatons: [],
    archwayOpen: false,
    rescueGraceTimer: -1,
    flareActive: false,
    flareWarning: false,
    flareTimer: 0,
    flareCooldown: 0,
    flarePhase: 'cooldown',
    score: 0,
    chapterMarks: 0,
    timeElapsed: 0,
    sunRotations: 0,
    paused: false,
    muted: progress.muted,
    gameOverReason: '',
    savedProgress: progress,
    viewport: { w: 1280, h: 720 },
    dpr: 1,
    events: [],
    lastBeams: [],
    lastPrimitives: null,
    bellChargeSfxTimer: 0,
    cisternSfxTimer: 0,
    titleTime: 0,
  };
  loadChapterState(state, 0);
  state.phase = PHASES.TITLE;
  return state;
}

/**
 * Returns the nearest interactive mirror or shutter within INTERACT_RADIUS
 * (90px) of the Keeper's Chime so the renderer can show a diegetic highlight ring.
 */
export function getInteractTarget(state) {
  const cx = state.chime.x;
  const cy = state.chime.y;
  let best = null;
  let bestDist = INTERACT_RADIUS;

  if (state.mirrors) {
    for (let i = 0; i < state.mirrors.length; i++) {
      const m = state.mirrors[i];
      const d = Math.hypot(m.x - cx, m.y - cy);
      if (d <= bestDist) {
        bestDist = d;
        best = { kind: 'mirror', id: m.id, x: m.x, y: m.y, dist: d };
      }
    }
  }

  if (state.shutters) {
    for (let i = 0; i < state.shutters.length; i++) {
      const s = state.shutters[i];
      const d = Math.hypot(s.x - cx, s.y - cy);
      if (d <= bestDist) {
        bestDist = d;
        best = { kind: 'shutter', id: s.id, x: s.x, y: s.y, dist: d };
      }
    }
  }

  return best;
}

/**
 * Returns the strictly JSON-serializable 28-key read-only snapshot matching
 * PROJECT.md § Interface Contracts verbatim.
 */
export function getReadOnlySnapshot(state) {
  return {
    phase: state.phase,
    tick: state.tick,
    chapterIndex: state.chapterIndex,
    chapterCount: CHAPTER_COUNT,
    chapterTitle: state.chapterTitle,
    sunAngle: state.sunAngle,
    sunElevation: state.sunElevation,
    chime: { x: state.chime.x, y: state.chime.y },
    moths: state.moths.map((m) => ({
      id: m.id,
      x: m.x,
      y: m.y,
      heat: m.heat,
      alive: m.alive,
      rescued: m.rescued,
      inShade: m.inShade,
      cooling: m.cooling,
    })),
    bells: state.bells.map((b) => ({
      id: b.id,
      x: b.x,
      y: b.y,
      charge: b.charge,
      lit: b.lit,
      beamOnly: b.beamOnly,
    })),
    mirrors: state.mirrors.map((m) => ({
      id: m.id,
      x: m.x,
      y: m.y,
      angle: m.angle,
    })),
    waxSeals: state.waxSeals.map((ws) => ({
      id: ws.id,
      x: ws.x,
      y: ws.y,
      melted: ws.melted,
      beamOnly: ws.beamOnly,
      meltProgress: ws.meltProgress,
    })),
    shutters: state.shutters.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      pos: s.pos,
    })),
    automatons: state.automatons.map((a) => ({
      id: a.id,
      x: a.x,
      y: a.y,
      angle: a.angle,
    })),
    archwayOpen: state.archwayOpen,
    flareActive: state.flareActive,
    flareWarning: state.flareWarning,
    flareTimer: state.flareTimer,
    flareCooldown: state.flareCooldown,
    score: state.score,
    totalMarks: computeTotalMarks(state.savedProgress),
    chapterMarks: state.chapterMarks,
    timeElapsed: state.timeElapsed,
    sunRotations: state.sunRotations,
    paused: state.paused,
    muted: state.muted,
    viewport: { w: state.viewport.w, h: state.viewport.h },
    dpr: state.dpr,
  };
}
