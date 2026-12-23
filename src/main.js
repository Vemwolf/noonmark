/**
 * Composition root for NOONMARK: The Sundial Courtyard.
 * Wires pure headless simulation, Canvas 2D renderer, zero-asset Web Audio synth,
 * unified input controller, versioned storage, minimal corner HUD, parchment
 * overlays, responsive lifecycle guards, and strictly read-only inspection hook.
 */
import { IMAGES } from './assets/images.js';
import { createAudioSynth } from './audio/synth.js';
import { createPhaserEngine } from './engine/phaserEngine.js';
import { createInputController } from './platform/input.js';
import { createGameLoop } from './platform/loop.js';
import { createStorage } from './platform/storage.js';
import { createRenderer } from './render/renderer.js';
import { MIRROR_HIT_R, PHASES } from './sim/constants.js';
import { CHAPTER_COUNT, getLevel } from './sim/levels.js';
import {
  computeTotalMarks,
  createInitialState,
  drainEvents,
  getReadOnlySnapshot,
  isBellSealed,
  loadChapterState,
  recordChapterScore,
  resetChapter,
} from './sim/state.js';
import { stepGame } from './sim/step.js';

const MOTH_SVG =
  '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M10 11 C7 6, 3 6, 2 10 C3 13, 6 14, 10 11 Z" fill="currentColor" fill-opacity="0.22"/>' +
  '<path d="M10 11 C13 6, 17 6, 18 10 C17 13, 14 14, 10 11 Z" fill="currentColor" fill-opacity="0.22"/>' +
  '<circle cx="10" cy="11" r="1.4" fill="currentColor"/>' +
  '</svg>';

const BELL_SVG =
  '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M10 3a4.5 4.5 0 0 0-4.5 4.5c0 4-1.5 5.5-2 6h13c-.5-.5-2-2-2-6A4.5 4.5 0 0 0 10 3Z" fill="currentColor" fill-opacity="0.28"/>' +
  '<path d="M8.5 16a1.5 1.5 0 0 0 3 0"/>' +
  '</svg>';

const MARK_DIAMOND_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
  '<polygon points="12,3 21,12 12,21 3,12" fill="currentColor" fill-opacity="0.26"/>' +
  '</svg>';

function formatTime(sec) {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function makeStatItem(label, value) {
  const wrap = document.createElement('div');
  wrap.className = 'stat-item';
  const lbl = document.createElement('span');
  lbl.className = 'stat-label';
  lbl.textContent = label;
  const val = document.createElement('span');
  val.className = 'stat-value';
  val.textContent = value;
  wrap.appendChild(lbl);
  wrap.appendChild(val);
  return wrap;
}

function byId(id) {
  return document.getElementById(id);
}

function deepFreeze(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return value;
  seen.add(value);
  const keys = Object.getOwnPropertyNames(value);
  for (let i = 0; i < keys.length; i++) {
    deepFreeze(value[keys[i]], seen);
  }
  return Object.isFrozen(value) ? value : Object.freeze(value);
}

function applyStoryArt() {
  const clearEl = byId('art-clear');
  if (clearEl && IMAGES.artClear) {
    clearEl.style.backgroundImage = `url("${IMAGES.artClear}")`;
    clearEl.classList.add('has-custom-art');
  }

  const gameOverEl = byId('art-gameover');
  if (gameOverEl) {
    const src = IMAGES.artGameOver || IMAGES.artClear;
    if (src) gameOverEl.style.backgroundImage = `url("${src}")`;
    gameOverEl.classList.toggle('has-custom-art', Boolean(IMAGES.artGameOver));
  }

  const victoryEl = byId('art-victory');
  if (victoryEl) {
    const src = IMAGES.artVictory || IMAGES.artClear;
    if (src) victoryEl.style.backgroundImage = `url("${src}")`;
    victoryEl.classList.toggle('has-custom-art', Boolean(IMAGES.artVictory));
  }

  const bannerEl = byId('art-chapters-banner');
  if (bannerEl) {
    if (IMAGES.artChaptersBanner) {
      bannerEl.hidden = false;
      bannerEl.style.backgroundImage = `url("${IMAGES.artChaptersBanner}")`;
    } else {
      bannerEl.hidden = true;
    }
  }
}

function boot() {
  const canvas = byId('game-canvas');
  if (!canvas) return;
  applyStoryArt();

  const storage = createStorage();
  const initialSave = storage.load();
  const state = createInitialState(1337, initialSave);

  // Preserve extra rotation/score fields from storage on savedProgress
  state.savedProgress.chapterBestTimes = initialSave.chapterBestTimes.slice();
  state.savedProgress.chapterBestRotations = initialSave.chapterBestRotations.slice();
  state.savedProgress.chapterBestScores = initialSave.chapterBestScores.slice();
  state.savedProgress.totalScore = initialSave.totalScore || 0;

  let viewW = Math.max(320, window.innerWidth || 1280);
  let viewH = Math.max(240, window.innerHeight || 720);
  let currentDpr = Math.min(window.devicePixelRatio || 1, 2);
  let engineRef = null;

  // Strictly read-only inspection hook — zero setters, zero cheat/skip hooks
  if (!Object.getOwnPropertyDescriptor(window, '__GAME_STATE__')) {
    Object.defineProperty(window, '__GAME_STATE__', {
      get: () =>
        deepFreeze({
          ...getReadOnlySnapshot(state),
          viewport: { w: viewW, h: viewH },
          dpr: currentDpr,
          engine:
            engineRef && typeof engineRef.getEngineInfo === 'function'
              ? engineRef.getEngineInfo()
              : { name: 'Canvas2D', version: 'fallback', renderer: 'Canvas', postFx: false },
        }),
      configurable: false,
      enumerable: true,
    });
  }

  const audio = createAudioSynth(Boolean(state.muted));
  const abortController = new AbortController();
  const { signal } = abortController;

  // DOM References
  const hud = byId('hud');
  const hudChapter = byId('hud-chapter');
  const hudMoths = byId('hud-moths');
  const hudBells = byId('hud-bells');
  const hudTime = byId('hud-time');
  const btnMute = byId('btn-mute');
  const iconSoundOn = btnMute ? btnMute.querySelector('.icon-sound-on') : null;
  const iconSoundOff = btnMute ? btnMute.querySelector('.icon-sound-off') : null;
  const ariaStatus = byId('aria-status');

  const overlayTitle = byId('overlay-title');
  const overlayPause = byId('overlay-pause');
  const overlayChapters = byId('overlay-chapters');
  const overlayClear = byId('overlay-clear');
  const overlayVictory = byId('overlay-victory');
  const overlayGameOver = byId('overlay-gameover');

  const btnContinue = byId('btn-continue');
  const pauseChapter = byId('pause-chapter');
  const clearTitle = byId('clear-title');
  const clearMarks = byId('clear-marks');
  const clearStats = byId('clear-stats');
  const victoryStats = byId('victory-stats');
  const gameOverReason = byId('gameover-reason');
  const touchControls = byId('touch-controls');

  let chaptersOpen = false;
  let lastPhase = state.phase;
  let pendingEvents = [];
  let cachedChapterText = '';
  let cachedMothKey = '';
  let cachedBellKey = '';
  let cachedTimeText = '';
  let cachedMuted = null;

  function announce(msg) {
    if (!ariaStatus || !msg) return;
    ariaStatus.textContent = '';
    // Re-assign after clearing so screen readers announce repeated cues
    ariaStatus.textContent = msg;
  }

  function hasSavedProgress() {
    const sp = state.savedProgress;
    if (!sp) return false;
    return sp.highestUnlocked > 0 || computeTotalMarks(sp) > 0;
  }

  function persistProgress(clearedChapterIdx = -1) {
    const sp = state.savedProgress;
    if (!sp) return;

    if (!Array.isArray(sp.chapterBestTimes)) {
      sp.chapterBestTimes = new Array(CHAPTER_COUNT).fill(0);
    }
    if (!Array.isArray(sp.chapterBestRotations)) {
      sp.chapterBestRotations = new Array(CHAPTER_COUNT).fill(0);
    }

    if (clearedChapterIdx >= 0 && clearedChapterIdx < CHAPTER_COUNT) {
      sp.chapterBestTimes[clearedChapterIdx] = sp.bestTimes[clearedChapterIdx];
      const prevRot = sp.chapterBestRotations[clearedChapterIdx] || 0;
      if (prevRot === 0 || state.sunRotations < prevRot) {
        sp.chapterBestRotations[clearedChapterIdx] = Number(state.sunRotations.toFixed(2));
      }
      recordChapterScore(sp, clearedChapterIdx, state.score);
    }

    sp.muted = Boolean(state.muted);
    storage.save(sp, {
      chapterCleared: clearedChapterIdx >= 0 && clearedChapterIdx < CHAPTER_COUNT,
    });
  }

  function updateMuteButton() {
    const m = Boolean(state.muted);
    if (cachedMuted === m) return;
    cachedMuted = m;
    if (btnMute) {
      btnMute.setAttribute('aria-pressed', m ? 'true' : 'false');
      btnMute.setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound');
      btnMute.setAttribute('title', m ? 'Unmute sound (M)' : 'Mute sound (M)');
    }
    if (iconSoundOn) iconSoundOn.hidden = m;
    if (iconSoundOff) iconSoundOff.hidden = !m;
  }

  function refreshChapterList() {
    const sp = state.savedProgress;
    const highest = sp ? sp.highestUnlocked : 0;
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const btn = byId(`btn-chapter-${i}`);
      if (!btn) continue;
      const lvl = getLevel(i);
      const marks = sp && sp.chapterMarks ? sp.chapterMarks[i] || 0 : 0;
      const bestTime = sp && sp.bestTimes ? sp.bestTimes[i] || 0 : 0;

      btn.disabled = false;
      btn.classList.toggle('is-current', i === state.chapterIndex && state.phase !== PHASES.TITLE);
      btn.classList.toggle('is-cleared', marks > 0);

      const marksEl = btn.querySelector('.chapter-marks');
      if (marksEl) {
        let glyphs = '';
        for (let k = 0; k < 3; k++) {
          glyphs += k < marks ? '<span>◆</span>' : '<span class="is-empty">◇</span>';
        }
        marksEl.innerHTML = glyphs;
      }

      const metaSpans = btn.querySelectorAll('.chapter-meta span');
      if (metaSpans.length >= 2) {
        metaSpans[0].textContent = lvl.palette.name;
        metaSpans[1].textContent = bestTime > 0 ? formatTime(bestTime) : i > highest ? 'Open' : '';
      }
    }
  }

  function populateClearOverlay() {
    const lvl = getLevel(state.chapterIndex);
    if (clearTitle) {
      clearTitle.textContent = `${lvl.roman} · ${lvl.title}`;
    }
    if (clearMarks) {
      clearMarks.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const pip = document.createElement('span');
        pip.className = `mark-pip${i < state.chapterMarks ? ' is-earned' : ''}`;
        pip.innerHTML = MARK_DIAMOND_SVG;
        clearMarks.appendChild(pip);
      }
      const caption = document.createElement('span');
      caption.className = 'marks-caption';
      caption.textContent = `${state.chapterMarks} / 3 Marks`;
      clearMarks.appendChild(caption);
    }
    if (clearStats) {
      clearStats.innerHTML = '';
      const savedMoths = state.moths.filter((m) => m.rescued).length;
      clearStats.appendChild(makeStatItem('Score', String(Math.floor(state.score || 0))));
      clearStats.appendChild(makeStatItem('Ink-Moths', `${savedMoths} / ${state.moths.length}`));
      clearStats.appendChild(makeStatItem('Time', formatTime(state.timeElapsed)));
      clearStats.appendChild(makeStatItem('Sun Turns', state.sunRotations.toFixed(1)));
    }
  }

  function populateVictoryOverlay() {
    if (!victoryStats) return;
    victoryStats.innerHTML = '';
    const sp = state.savedProgress;
    const totalMarks = computeTotalMarks(sp);
    const totalTime = sp && Array.isArray(sp.bestTimes)
      ? sp.bestTimes.reduce((sum, t) => sum + (Number.isFinite(t) ? t : 0), 0)
      : state.timeElapsed;
    victoryStats.appendChild(makeStatItem('Mastery Marks', `${totalMarks} / ${CHAPTER_COUNT * 3}`));
    victoryStats.appendChild(makeStatItem('Total Score', String(Math.floor((sp && sp.totalScore) || state.score || 0))));
    victoryStats.appendChild(makeStatItem('Total Time', formatTime(totalTime)));
    victoryStats.appendChild(makeStatItem('Finale Turns', state.sunRotations.toFixed(1)));
  }

  function populateGameOverOverlay() {
    if (!gameOverReason) return;
    const bellsLit = state.bells.filter((b) => b.lit).length;
    const base =
      state.gameOverReason || 'The last Ink-Moth was overcome by the noon glare.';
    gameOverReason.textContent =
      bellsLit > 0
        ? `${base} (${bellsLit} of ${state.bells.length} bells awakened.)`
        : base;
  }

  function syncOverlays() {
    const p = state.phase;
    const showHud = p === PHASES.PLAYING || p === PHASES.PAUSED;

    if (hud) hud.hidden = !showHud;
    if (touchControls) touchControls.hidden = p !== PHASES.PLAYING || chaptersOpen;

    if (overlayTitle) overlayTitle.hidden = p !== PHASES.TITLE || chaptersOpen;
    if (overlayPause) overlayPause.hidden = p !== PHASES.PAUSED || chaptersOpen;
    if (overlayChapters) overlayChapters.hidden = !chaptersOpen;
    if (overlayClear) overlayClear.hidden = p !== PHASES.CHAPTER_CLEAR || chaptersOpen;
    if (overlayVictory) overlayVictory.hidden = p !== PHASES.VICTORY || chaptersOpen;
    if (overlayGameOver) overlayGameOver.hidden = p !== PHASES.GAME_OVER || chaptersOpen;

    if (btnContinue) {
      btnContinue.hidden = !hasSavedProgress();
    }

    if (pauseChapter) {
      const lvl = getLevel(state.chapterIndex);
      pauseChapter.textContent = `${lvl.roman} · ${lvl.title}`;
    }

    if (chaptersOpen) {
      refreshChapterList();
    } else if (p === PHASES.CHAPTER_CLEAR) {
      populateClearOverlay();
    } else if (p === PHASES.VICTORY) {
      populateVictoryOverlay();
    } else if (p === PHASES.GAME_OVER) {
      populateGameOverOverlay();
    }
  }

  function updateHud() {
    const lvl = getLevel(state.chapterIndex);
    const chapterText = `${lvl.roman} · ${lvl.title}`;
    if (chapterText !== cachedChapterText) {
      cachedChapterText = chapterText;
      if (hudChapter) hudChapter.textContent = chapterText;
    }

    const mothKey = state.moths
      .map((m) => (m.rescued ? 'r' : !m.alive ? 'x' : m.heat > 0.55 ? 'w' : 'a'))
      .join('');
    if (mothKey !== cachedMothKey) {
      cachedMothKey = mothKey;
      if (hudMoths) {
        hudMoths.innerHTML = state.moths
          .map((m) => {
            const cls = m.rescued
              ? ' is-rescued'
              : !m.alive
                ? ' is-lost'
                : m.heat > 0.55
                  ? ' is-warm'
                  : '';
            return `<span class="hud-pip hud-pip--moth${cls}">${MOTH_SVG}</span>`;
          })
          .join('');
      }
    }

    const bellKey = state.bells
      .map((b) => (b.lit ? 'l' : isBellSealed(state, b.id) ? 's' : 'u'))
      .join('');
    if (bellKey !== cachedBellKey) {
      cachedBellKey = bellKey;
      if (hudBells) {
        hudBells.innerHTML = state.bells
          .map((b) => {
            const cls = b.lit ? ' is-lit' : isBellSealed(state, b.id) ? ' is-sealed' : '';
            return `<span class="hud-pip hud-pip--bell${cls}">${BELL_SVG}</span>`;
          })
          .join('');
      }
    }

    const timeText = formatTime(state.timeElapsed);
    if (timeText !== cachedTimeText) {
      cachedTimeText = timeText;
      if (hudTime) hudTime.textContent = timeText;
    }

    updateMuteButton();
  }

  function handleResize() {
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : null;
    const nextW = Math.max(1, Math.round((rect && rect.width) || window.innerWidth || 1280));
    const nextH = Math.max(1, Math.round((rect && rect.height) || window.innerHeight || 720));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (nextW === viewW && nextH === viewH && nextDpr === currentDpr && state.viewport) {
      return;
    }
    viewW = nextW;
    viewH = nextH;
    currentDpr = nextDpr;
    state.viewport = { w: viewW, h: viewH };
    state.dpr = currentDpr;
    if (engineRef && typeof engineRef.resize === 'function') {
      engineRef.resize(viewW, viewH, currentDpr);
    }
  }

  function startChapter(chapterIdx) {
    audio.unlock();
    audio.playUiClick();
    chaptersOpen = false;
    loadChapterState(state, chapterIdx);
    state.phase = PHASES.PLAYING;
    state.paused = false;
    pendingEvents.length = 0;
    input.resetBuffers();
    audio.setPaused(false);
    lastPhase = state.phase;
    cachedMothKey = '';
    cachedBellKey = '';
    syncOverlays();
    updateHud();
    const lvl = getLevel(state.chapterIndex);
    announce(`Chapter ${lvl.roman}: ${lvl.title}`);
  }

  function restartCurrentChapter() {
    audio.unlock();
    audio.playUiClick();
    chaptersOpen = false;
    resetChapter(state);
    state.phase = PHASES.PLAYING;
    state.paused = false;
    pendingEvents.length = 0;
    input.resetBuffers();
    audio.setPaused(false);
    lastPhase = state.phase;
    cachedMothKey = '';
    cachedBellKey = '';
    syncOverlays();
    updateHud();
    announce('Chapter restarted.');
  }

  function togglePause() {
    if (state.phase === PHASES.PLAYING) {
      state.phase = PHASES.PAUSED;
      state.paused = true;
      input.resetBuffers();
      audio.setPaused(true);
      lastPhase = state.phase;
      syncOverlays();
      announce('Paused.');
    } else if (state.phase === PHASES.PAUSED) {
      state.phase = PHASES.PLAYING;
      state.paused = false;
      input.resetBuffers();
      audio.setPaused(false);
      lastPhase = state.phase;
      syncOverlays();
      announce('Resumed.');
    }
  }

  function toggleMute() {
    audio.unlock();
    state.muted = !state.muted;
    if (state.savedProgress) state.savedProgress.muted = state.muted;
    audio.setMuted(state.muted);
    persistProgress(-1);
    updateMuteButton();
    announce(state.muted ? 'Sound muted.' : 'Sound enabled.');
  }

  function openChapters() {
    audio.unlock();
    audio.playUiClick();
    if (state.phase === PHASES.PLAYING) {
      state.phase = PHASES.PAUSED;
      state.paused = true;
      input.resetBuffers();
      audio.setPaused(true);
      lastPhase = state.phase;
    }
    chaptersOpen = true;
    syncOverlays();
  }

  function closeChapters() {
    audio.unlock();
    audio.playUiClick();
    chaptersOpen = false;
    syncOverlays();
  }

  function returnToTitle() {
    audio.unlock();
    audio.playUiClick();
    chaptersOpen = false;
    loadChapterState(state, 0);
    state.phase = PHASES.TITLE;
    state.paused = false;
    pendingEvents.length = 0;
    input.resetBuffers();
    audio.setPaused(false);
    lastPhase = state.phase;
    syncOverlays();
  }

  function isEntityAtWorld(wx, wy) {
    for (let i = 0; i < state.mirrors.length; i++) {
      const m = state.mirrors[i];
      if (Math.hypot(wx - m.x, wy - m.y) <= MIRROR_HIT_R + 10) return true;
    }
    for (let i = 0; i < state.shutters.length; i++) {
      const s = state.shutters[i];
      const hw = s.w * 0.5 + 14;
      const hh = s.h * 0.5 + 14;
      if (wx >= s.x - hw && wx <= s.x + hw && wy >= s.y - hh && wy <= s.y + hh) return true;
    }
    return false;
  }

  const coordProvider = {
    getRingMetrics: () =>
      engineRef && typeof engineRef.getRingMetrics === 'function'
        ? engineRef.getRingMetrics()
        : null,
    screenToWorld: (clientX, clientY) =>
      engineRef && typeof engineRef.screenToWorld === 'function'
        ? engineRef.screenToWorld(clientX, clientY)
        : null,
  };

  const input = createInputController(
    canvas,
    coordProvider,
    {
      getPhase: () => state.phase,
      isEntityAtWorld,
      isModalOpen: () => chaptersOpen,
      onUserGesture: () => audio.unlock(),
      onEscapeOrPause: () => {
        if (chaptersOpen) {
          closeChapters();
          return true;
        }
        return false;
      },
    },
    signal
  );

  // Wire Button Events
  const bindClick = (id, fn) => {
    const el = byId(id);
    if (el) el.addEventListener('click', fn, { signal });
  };

  bindClick('btn-start', () => startChapter(0));
  bindClick('btn-continue', () => {
    const sp = state.savedProgress;
    startChapter(sp ? sp.highestUnlocked : 0);
  });
  bindClick('btn-chapters-title', openChapters);

  bindClick('btn-restart', restartCurrentChapter);
  bindClick('btn-mute', toggleMute);
  bindClick('btn-chapters', openChapters);
  bindClick('btn-pause', () => {
    audio.unlock();
    audio.playUiClick();
    togglePause();
  });

  bindClick('btn-resume', () => {
    audio.unlock();
    audio.playUiClick();
    if (state.phase === PHASES.PAUSED) togglePause();
  });
  bindClick('btn-restart-pause', restartCurrentChapter);
  bindClick('btn-chapters-pause', openChapters);
  bindClick('btn-title-pause', returnToTitle);

  bindClick('btn-chapters-close', closeChapters);
  for (let i = 0; i < CHAPTER_COUNT; i++) {
    const idx = i;
    bindClick(`btn-chapter-${idx}`, () => {
      startChapter(idx);
    });
  }

  bindClick('btn-next-chapter', () => {
    const nextIdx = Math.min(CHAPTER_COUNT - 1, state.chapterIndex + 1);
    startChapter(nextIdx);
  });
  bindClick('btn-replay-chapter', restartCurrentChapter);

  bindClick('btn-play-again', () => startChapter(0));
  bindClick('btn-victory-chapters', openChapters);

  bindClick('btn-retry', restartCurrentChapter);
  bindClick('btn-gameover-chapters', openChapters);

  // Touch bar bindings (pointer hold/release)
  const bindTouch = (id, actionName) => {
    const el = byId(id);
    if (!el) return;
    const press = (e) => {
      e.preventDefault();
      audio.unlock();
      input.setTouchAction(actionName, true);
    };
    const release = () => {
      input.setTouchAction(actionName, false);
    };
    el.addEventListener('pointerdown', press, { signal });
    el.addEventListener('pointerup', release, { signal });
    el.addEventListener('pointercancel', release, { signal });
    el.addEventListener('pointerleave', release, { signal });
  };
  bindTouch('btn-touch-sun-ccw', 'sun_ccw');
  bindTouch('btn-touch-sun-cw', 'sun_cw');
  bindTouch('btn-touch-action', 'action');

  // Enter activates primary overlay action when no button has focus
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.code !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'button' || tag === 'a') return;
      if (chaptersOpen) return;

      if (state.phase === PHASES.TITLE) {
        e.preventDefault();
        startChapter(0);
      } else if (state.phase === PHASES.PAUSED) {
        e.preventDefault();
        togglePause();
      } else if (state.phase === PHASES.CHAPTER_CLEAR) {
        e.preventDefault();
        startChapter(Math.min(CHAPTER_COUNT - 1, state.chapterIndex + 1));
      } else if (state.phase === PHASES.VICTORY) {
        e.preventDefault();
        startChapter(0);
      } else if (state.phase === PHASES.GAME_OVER) {
        e.preventDefault();
        restartCurrentChapter();
      }
    },
    { signal }
  );

  // Auto-pause when tab loses focus so moths are never scorched while away
  const handleAutoPause = () => {
    input.resetBuffers();
    if (state.phase === PHASES.PLAYING) {
      state.phase = PHASES.PAUSED;
      state.paused = true;
      lastPhase = state.phase;
      audio.setPaused(true);
      syncOverlays();
      announce('Paused while away.');
    }
  };
  window.addEventListener('blur', handleAutoPause, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        handleAutoPause();
      }
    },
    { signal }
  );

  // ResizeObserver + DPR media listener (observe documentElement so canvas resize never loops)
  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(document.documentElement);
  }
  window.addEventListener('resize', handleResize, { signal });

  let dprMedia = null;
  const watchDpr = () => {
    if (typeof window.matchMedia !== 'function') return;
    if (dprMedia) {
      dprMedia.removeEventListener?.('change', onDprChange);
    }
    const dpr = window.devicePixelRatio || 1;
    dprMedia = window.matchMedia(`(resolution: ${dpr}dppx)`);
    dprMedia.addEventListener?.('change', onDprChange, { once: true });
  };
  const onDprChange = () => {
    handleResize();
    watchDpr();
  };
  watchDpr();

  // Fixed-timestep simulation callback
  const onFixedStep = (dt) => {
    const prevMuted = state.muted;
    const sampled = input.sample(state.phase);
    stepGame(state, sampled, dt);

    if (state.muted !== prevMuted) {
      audio.setMuted(state.muted);
      persistProgress(-1);
      updateMuteButton();
      announce(state.muted ? 'Sound muted.' : 'Sound enabled.');
    }

    const drained = drainEvents(state);
    if (drained.length > 0) {
      for (let i = 0; i < drained.length; i++) {
        pendingEvents.push(drained[i]);
      }
    }

    if (state.phase !== lastPhase) {
      const entered = state.phase;
      lastPhase = entered;
      input.resetBuffers();
      audio.setPaused(entered === PHASES.PAUSED);

      if (entered === PHASES.CHAPTER_CLEAR) {
        persistProgress(state.chapterIndex);
        announce(`Chapter cleared with ${state.chapterMarks} of 3 marks.`);
      } else if (entered === PHASES.VICTORY) {
        persistProgress(state.chapterIndex);
        announce('Victory! The Great Gnomon is restored.');
      } else if (entered === PHASES.GAME_OVER) {
        announce('The flock fell silent. Press R to try again.');
      } else if (entered === PHASES.PAUSED) {
        announce('Paused.');
      } else if (entered === PHASES.PLAYING) {
        announce('Playing.');
      }

      syncOverlays();
    }
  };

  // Shared render sync (dispatches audio, announcements, HUD updates)
  const onRenderSync = () => {
    const frameEvents = pendingEvents.length > 0 ? pendingEvents.splice(0, pendingEvents.length) : [];
    if (frameEvents.length > 0) {
      audio.handleEvents(frameEvents);
      for (let i = 0; i < frameEvents.length; i++) {
        const type = frameEvents[i].type;
        if (type === 'bell_lit') announce('Vesper Bell awakened.');
        else if (type === 'archway_open') announce('Cloister Archway opened.');
      }
    }

    audio.updateAmbience(state.sunAngle, state.phase);

    if (state.phase === PHASES.PLAYING || state.phase === PHASES.PAUSED) {
      updateHud();
    }

    return { state, events: frameEvents };
  };

  // Boot Phaser 3.90.0 WebGL2 game engine (with clean Canvas2D fallback if unavailable)
  if (typeof window.Phaser !== 'undefined') {
    engineRef = createPhaserEngine({ canvas, onFixedStep, onRenderSync });
  } else {
    const fallbackRenderer = createRenderer(canvas);
    const fallbackLoop = createGameLoop(onFixedStep, (alpha, dt) => {
      const frame = onRenderSync();
      fallbackRenderer.render(frame.state, alpha, dt, frame.events);
    });
    engineRef = {
      resize: (w, h, dpr) => fallbackRenderer.resize(w, h, dpr),
      screenToWorld: (x, y) => fallbackRenderer.screenToWorld(x, y),
      getRingMetrics: () => fallbackRenderer.getRingMetrics(),
      start: () => fallbackLoop.start(),
      stop: () => fallbackLoop.stop(),
      destroy: () => fallbackLoop.stop(),
      getEngineInfo: () => ({ name: 'Canvas2D', version: 'fallback', renderer: 'Canvas', postFx: false }),
    };
  }

  // Clean teardown on page unload
  window.addEventListener(
    'pagehide',
    () => {
      if (engineRef && typeof engineRef.destroy === 'function') {
        engineRef.destroy();
      }
      if (resizeObserver) resizeObserver.disconnect();
      if (dprMedia) dprMedia.removeEventListener?.('change', onDprChange);
      abortController.abort();
      audio.destroy();
    },
    { signal }
  );

  // Boot sequence (force initial viewport sync even before ResizeObserver fires)
  state.viewport = null;
  handleResize();
  syncOverlays();
  updateHud();
  engineRef.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
