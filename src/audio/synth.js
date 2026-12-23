/**
 * Zero-asset procedural Web Audio API synthesizer for NOONMARK.
 * Lazy AudioContext creation inside unlock() with silent no-op fallback
 * when audio is unavailable or blocked (safe in headless browsers & file://).
 */

const MASTER_VOL = 0.72;
const DUCK_PAUSE = 0.15;
const DUCK_TITLE = 0.42;
const DUCK_HIDDEN = 0.0;

// C4 Lydian ascent (F4, G4, A4, B4, C5, D5, E5, F5) for Vesper Bells & arpeggios
const LYDIAN_FREQS = [
  349.23, // F4
  392.00, // G4
  440.00, // A4
  493.88, // B4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  698.46, // F5
];

const RESCUE_FREQS = [523.25, 659.25, 783.99, 987.77, 1046.50];

// Per-channel minimum retrigger cooldowns in ms (prevents continuous buzz)
const COOLDOWNS_MS = {
  sun_tick: 48,
  chime_call: 120,
  mirror_flip: 55,
  shutter_slide: 140,
  cistern_ripple: 110,
  wax_melt: 160,
  bell_charge: 180,
  bell_lit: 90,
  archway_open: 240,
  moth_heat_warn: 260,
  moth_cool: 220,
  moth_scorch: 140,
  moth_rescue: 95,
  flare_warn: 400,
  flare_pulse: 400,
  chapter_clear: 350,
  victory: 500,
  game_over: 500,
  ui_click: 45,
};

function makeSeededNoise(sampleRate, durationSec, pink) {
  const len = Math.max(1, Math.floor(sampleRate * durationSec));
  const data = new Float32Array(len);
  let seed = pink ? 0x51a7b3 : 0x9e3779b9;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  if (!pink) {
    for (let i = 0; i < len; i++) {
      data[i] = rand();
    }
    return data;
  }

  // Paul Kellet refined pink noise filter
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < len; i++) {
    const white = rand();
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return data;
}

export function createAudioSynth(initialMuted = false) {
  let ctx = null;
  let masterGain = null;
  let sfxBus = null;
  let compressor = null;
  let droneGain = null;
  let droneFilter = null;
  let droneOscA = null;
  let droneOscB = null;
  let droneOscC = null;
  let whiteBuffer = null;
  let pinkBuffer = null;

  let muted = Boolean(initialMuted);
  let paused = false;
  let hidden = false;
  let destroyed = false;
  let bellSeqIndex = 0;
  let rescueSeqIndex = 0;
  const lastPlayed = new Map();

  function nowMs() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }

  function canTrigger(channel) {
    const minMs = COOLDOWNS_MS[channel] || 50;
    const t = nowMs();
    const prev = lastPlayed.get(channel) || -Infinity;
    if (t - prev < minMs) return false;
    lastPlayed.set(channel, t);
    return true;
  }

  function ready() {
    return Boolean(ctx && !destroyed && ctx.state === 'running' && masterGain && sfxBus);
  }

  function applyMasterGain() {
    if (!ctx || !masterGain || destroyed) return;
    try {
      const target = muted || hidden ? 0 : MASTER_VOL;
      masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.02);
    } catch {
      // Silent fallback
    }
  }

  function createNoiseBuffer(pink) {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
    const data = makeSeededNoise(ctx.sampleRate, 1.2, pink);
    buf.getChannelData(0).set(data);
    return buf;
  }

  function initGraph() {
    if (ctx || destroyed) return;
    const AudioCtx =
      typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted || hidden ? 0 : MASTER_VOL;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 1.0;

      sfxBus.connect(masterGain);
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      whiteBuffer = createNoiseBuffer(false);
      pinkBuffer = createNoiseBuffer(true);

      // Gentle ambient solar chord bed (F2 + C3 fifth + subtle A3 shimmer)
      droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 340;
      droneFilter.Q.value = 0.9;

      droneGain = ctx.createGain();
      droneGain.gain.value = 0.0;

      droneOscA = ctx.createOscillator();
      droneOscA.type = 'triangle';
      droneOscA.frequency.value = 87.31; // F2

      droneOscB = ctx.createOscillator();
      droneOscB.type = 'sine';
      droneOscB.frequency.value = 130.81; // C3

      droneOscC = ctx.createOscillator();
      droneOscC.type = 'sine';
      droneOscC.frequency.value = 220.0; // A3

      const gainA = ctx.createGain();
      gainA.gain.value = 0.48;
      const gainB = ctx.createGain();
      gainB.gain.value = 0.36;
      const gainC = ctx.createGain();
      gainC.gain.value = 0.14;

      droneOscA.connect(gainA);
      droneOscB.connect(gainB);
      droneOscC.connect(gainC);
      gainA.connect(droneFilter);
      gainB.connect(droneFilter);
      gainC.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(masterGain);

      droneOscA.start();
      droneOscB.start();
      droneOscC.start();
    } catch {
      ctx = null;
      masterGain = null;
      sfxBus = null;
      compressor = null;
      droneGain = null;
    }
  }

  function unlock() {
    if (destroyed) return;
    if (!ctx) initGraph();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
      applyMasterGain();
    } catch {
      // Silent fallback
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    applyMasterGain();
  }

  function setPaused(nextPaused) {
    paused = Boolean(nextPaused);
    if (!ctx || !droneGain || destroyed) return;
    try {
      const target = paused || hidden ? 0.045 * DUCK_PAUSE : 0.045;
      droneGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    } catch {
      // Silent fallback
    }
  }

  function updateAmbience(sunAngle, phase) {
    if (typeof document !== 'undefined') {
      const nextHidden = Boolean(document.hidden);
      if (nextHidden !== hidden) {
        hidden = nextHidden;
        applyMasterGain();
      }
    }
    if (!ready() || !droneFilter || !droneGain || !droneOscC) return;
    try {
      const t = ctx.currentTime;
      const sinA = Number.isFinite(sunAngle) ? Math.sin(sunAngle) : 0;
      // Shift warmth from dawn/dusk hush (260 Hz) to noon openness (540 Hz)
      const warmth = 0.5 + 0.5 * sinA;
      const cutoff = 260 + warmth * 280;
      droneFilter.frequency.setTargetAtTime(cutoff, t, 0.12);

      // Gentle upper harmonic shift between A3 (triad) and B3 (Lydian shimmer)
      droneOscC.frequency.setTargetAtTime(220 + warmth * 26.94, t, 0.25);

      let duck = 1.0;
      if (hidden) duck = DUCK_HIDDEN;
      else if (paused || phase === 'paused') duck = DUCK_PAUSE;
      else if (phase === 'title') duck = DUCK_TITLE;
      else if (phase === 'chapter_clear' || phase === 'victory') duck = 0.55;
      else if (phase === 'game_over') duck = 0.22;

      droneGain.gain.setTargetAtTime(0.05 * duck, t, 0.14);
    } catch {
      // Silent fallback
    }
  }

  function playNoiseBurst({
    pink = false,
    filterType = 'bandpass',
    freqStart = 1800,
    freqEnd = 1200,
    q = 2.0,
    duration = 0.05,
    peak = 0.12,
    delay = 0,
  }) {
    const buffer = pink ? pinkBuffer : whiteBuffer;
    if (!buffer) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);

    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  function playTone({
    type = 'sine',
    freqStart = 440,
    freqEnd = 440,
    duration = 0.2,
    peak = 0.12,
    attack = 0.006,
    delay = 0,
  }) {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(sfxBus);

    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playFmBell(freq, duration = 1.65, peak = 0.18, delay = 0, modRatio = 2.0) {
    const t0 = ctx.currentTime + delay;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const gain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, t0);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * modRatio, t0);

    modGain.gain.setValueAtTime(freq * 1.15, t0);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.08, t0 + duration * 0.45);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(sfxBus);

    carrier.start(t0);
    mod.start(t0);
    carrier.stop(t0 + duration + 0.04);
    mod.stop(t0 + duration + 0.04);
  }

  function playUiClick() {
    if (!ready() || muted || !canTrigger('ui_click')) return;
    try {
      playTone({ type: 'triangle', freqStart: 760, freqEnd: 520, duration: 0.045, peak: 0.06, attack: 0.003 });
      playNoiseBurst({ pink: false, freqStart: 2600, freqEnd: 1800, q: 3.0, duration: 0.02, peak: 0.03 });
    } catch {
      // Silent fallback
    }
  }

  function triggerEvent(ev) {
    const type = ev && ev.type;
    if (!type || !canTrigger(type)) return;
    const intensity = Number.isFinite(ev.intensity) ? Math.max(0.25, Math.min(1.5, ev.intensity)) : 1.0;

    switch (type) {
      case 'sun_tick':
        playNoiseBurst({ pink: false, freqStart: 2800, freqEnd: 2100, q: 4.5, duration: 0.018, peak: 0.055 * intensity });
        playTone({ type: 'sine', freqStart: 1420, freqEnd: 1180, duration: 0.024, peak: 0.028 * intensity, attack: 0.002 });
        break;

      case 'chime_call':
        playTone({ type: 'sine', freqStart: 587.33, freqEnd: 587.33, duration: 0.72, peak: 0.14 * intensity, attack: 0.005 });
        playTone({ type: 'sine', freqStart: 587.33 * 2.76, freqEnd: 587.33 * 2.74, duration: 0.36, peak: 0.045 * intensity, attack: 0.004 });
        playNoiseBurst({ pink: true, freqStart: 1400, freqEnd: 2200, q: 1.5, duration: 0.075, peak: 0.045 * intensity, delay: 0.02 });
        break;

      case 'mirror_flip':
        playTone({ type: 'triangle', freqStart: 620, freqEnd: 540, duration: 0.035, peak: 0.11 * intensity, attack: 0.002 });
        playTone({ type: 'sine', freqStart: 1180, freqEnd: 1090, duration: 0.042, peak: 0.08 * intensity, attack: 0.002, delay: 0.008 });
        break;

      case 'shutter_slide':
        playNoiseBurst({ pink: true, filterType: 'bandpass', freqStart: 220, freqEnd: 380, q: 1.6, duration: 0.38, peak: 0.14 * intensity });
        playTone({ type: 'triangle', freqStart: 128, freqEnd: 98, duration: 0.16, peak: 0.05 * intensity, attack: 0.01 });
        break;

      case 'cistern_ripple':
        playTone({ type: 'sine', freqStart: 580, freqEnd: 260, duration: 0.16, peak: 0.09 * intensity, attack: 0.004 });
        playTone({ type: 'sine', freqStart: 880, freqEnd: 620, duration: 0.09, peak: 0.04 * intensity, attack: 0.004, delay: 0.05 });
        break;

      case 'wax_melt':
        playNoiseBurst({ pink: false, filterType: 'highpass', freqStart: 2400, freqEnd: 3800, q: 1.2, duration: 0.16, peak: 0.08 * intensity });
        playTone({ type: 'sine', freqStart: 320, freqEnd: 690, duration: 0.24, peak: 0.09 * intensity, attack: 0.008, delay: 0.03 });
        break;

      case 'bell_charge': {
        const charge = ev.meta && Number.isFinite(ev.meta.charge) ? ev.meta.charge : 0.4;
        const base = 392 + charge * 260;
        playTone({ type: 'sine', freqStart: base, freqEnd: base * 1.06, duration: 0.16, peak: 0.035 * intensity, attack: 0.025 });
        break;
      }

      case 'bell_lit': {
        const idx = bellSeqIndex % LYDIAN_FREQS.length;
        bellSeqIndex += 1;
        const freq = LYDIAN_FREQS[idx];
        playFmBell(freq, 1.85, 0.20 * intensity, 0, 2.0);
        playFmBell(freq * 1.5, 1.35, 0.075 * intensity, 0.018, 3.5);
        break;
      }

      case 'archway_open':
        playNoiseBurst({ pink: true, filterType: 'lowpass', freqStart: 420, freqEnd: 180, q: 1.2, duration: 0.65, peak: 0.18 * intensity });
        playFmBell(349.23, 1.8, 0.12 * intensity, 0.08, 2.0); // F4
        playFmBell(440.00, 1.8, 0.11 * intensity, 0.16, 2.0); // A4
        playFmBell(523.25, 2.0, 0.12 * intensity, 0.24, 2.0); // C5
        break;

      case 'moth_heat_warn':
        playNoiseBurst({ pink: false, filterType: 'bandpass', freqStart: 3200, freqEnd: 4100, q: 2.2, duration: 0.12, peak: 0.07 * intensity });
        playTone({ type: 'triangle', freqStart: 780, freqEnd: 680, duration: 0.08, peak: 0.03 * intensity, attack: 0.008 });
        break;

      case 'moth_cool':
        playNoiseBurst({ pink: true, filterType: 'bandpass', freqStart: 1200, freqEnd: 2600, q: 1.4, duration: 0.18, peak: 0.05 * intensity });
        playTone({ type: 'sine', freqStart: 698.46, freqEnd: 880, duration: 0.22, peak: 0.045 * intensity, attack: 0.012 });
        break;

      case 'moth_scorch':
        playNoiseBurst({ pink: true, filterType: 'bandpass', freqStart: 1900, freqEnd: 520, q: 1.1, duration: 0.28, peak: 0.18 * intensity });
        playTone({ type: 'triangle', freqStart: 330, freqEnd: 196, duration: 0.42, peak: 0.12 * intensity, attack: 0.006 });
        break;

      case 'moth_rescue': {
        const freq = RESCUE_FREQS[rescueSeqIndex % RESCUE_FREQS.length];
        rescueSeqIndex += 1;
        playFmBell(freq, 0.85, 0.12 * intensity, 0, 2.0);
        break;
      }

      case 'flare_warn':
        playTone({ type: 'sawtooth', freqStart: 110, freqEnd: 165, duration: 1.5, peak: 0.07 * intensity, attack: 0.35 });
        playTone({ type: 'triangle', freqStart: 220, freqEnd: 247, duration: 1.4, peak: 0.05 * intensity, attack: 0.3 });
        break;

      case 'flare_pulse':
        playNoiseBurst({ pink: true, filterType: 'bandpass', freqStart: 280, freqEnd: 920, q: 0.9, duration: 1.1, peak: 0.16 * intensity });
        playTone({ type: 'sine', freqStart: 146.83, freqEnd: 98, duration: 0.9, peak: 0.09 * intensity, attack: 0.08 });
        break;

      case 'chapter_clear': {
        bellSeqIndex = 0;
        rescueSeqIndex = 0;
        const notes = [349.23, 440.0, 523.25, 659.25];
        notes.forEach((n, idx) => playFmBell(n, 1.9, 0.13, idx * 0.11, 2.0));
        break;
      }

      case 'victory': {
        bellSeqIndex = 0;
        rescueSeqIndex = 0;
        const chord = [349.23, 440.0, 523.25, 659.25, 783.99];
        chord.forEach((n, idx) => playFmBell(n, 3.0, 0.15, idx * 0.14, 2.0));
        break;
      }

      case 'game_over':
        playTone({ type: 'triangle', freqStart: 261.63, freqEnd: 233.08, duration: 0.9, peak: 0.12, attack: 0.02 });
        playTone({ type: 'sine', freqStart: 174.61, freqEnd: 155.56, duration: 1.25, peak: 0.11, attack: 0.04, delay: 0.18 });
        break;

      default:
        break;
    }
  }

  function handleEvents(events) {
    if (!events || !events.length || !ready() || muted) return;
    try {
      for (let i = 0; i < events.length; i++) {
        triggerEvent(events[i]);
      }
    } catch {
      // Silent fallback
    }
  }

  function destroy() {
    destroyed = true;
    try {
      if (droneOscA) droneOscA.stop();
      if (droneOscB) droneOscB.stop();
      if (droneOscC) droneOscC.stop();
    } catch {
      // Already stopped
    }
    try {
      if (ctx && typeof ctx.close === 'function') {
        const res = ctx.close();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {
      // Ignore close errors
    }
    ctx = null;
    masterGain = null;
    sfxBus = null;
    compressor = null;
    droneGain = null;
  }

  return {
    unlock,
    setMuted,
    setPaused,
    updateAmbience,
    handleEvents,
    playUiClick,
    destroy,
  };
}
