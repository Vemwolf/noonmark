/**
 * Versioned try/catch localStorage persistence wrapper for NOONMARK.
 * Falls back transparently to in-memory storage when localStorage is blocked
 * or throws (private browsing, sandboxed file:// frames).
 */
import { CHAPTER_COUNT } from '../sim/levels.js';

const STORAGE_KEY = 'noonmark_save_v1';

function createEmptySave() {
  return {
    version: 1,
    highestUnlocked: 0,
    chapterMarks: new Array(CHAPTER_COUNT).fill(0),
    bestTimes: new Array(CHAPTER_COUNT).fill(0),
    chapterBestTimes: new Array(CHAPTER_COUNT).fill(0),
    chapterBestRotations: new Array(CHAPTER_COUNT).fill(0),
    chapterBestScores: new Array(CHAPTER_COUNT).fill(0),
    bestScore: 0,
    totalScore: 0,
    muted: false,
  };
}

function sanitizeSave(raw) {
  const clean = createEmptySave();
  if (!raw || typeof raw !== 'object') return clean;

  if (Number.isFinite(raw.highestUnlocked)) {
    clean.highestUnlocked = Math.max(0, Math.min(CHAPTER_COUNT - 1, Math.floor(raw.highestUnlocked)));
  }

  if (Array.isArray(raw.chapterMarks)) {
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const v = raw.chapterMarks[i];
      clean.chapterMarks[i] = Number.isFinite(v) ? Math.max(0, Math.min(3, Math.floor(v))) : 0;
    }
  }

  const timesSrc = Array.isArray(raw.chapterBestTimes)
    ? raw.chapterBestTimes
    : Array.isArray(raw.bestTimes)
      ? raw.bestTimes
      : null;
  if (timesSrc) {
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const v = timesSrc[i];
      const safe = Number.isFinite(v) && v >= 0 ? v : 0;
      clean.bestTimes[i] = safe;
      clean.chapterBestTimes[i] = safe;
    }
  }

  if (Array.isArray(raw.chapterBestRotations)) {
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const v = raw.chapterBestRotations[i];
      clean.chapterBestRotations[i] = Number.isFinite(v) && v >= 0 ? v : 0;
    }
  }

  if (Number.isFinite(raw.bestScore) && raw.bestScore >= 0) {
    clean.bestScore = Math.floor(raw.bestScore);
  }
  if (Array.isArray(raw.chapterBestScores)) {
    let sum = 0;
    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const v = raw.chapterBestScores[i];
      const safe = Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
      clean.chapterBestScores[i] = safe;
      sum += safe;
    }
    clean.totalScore = sum;
  } else if (Number.isFinite(raw.totalScore) && raw.totalScore >= 0) {
    clean.totalScore = Math.floor(raw.totalScore);
  }
  if (typeof raw.muted === 'boolean') {
    clean.muted = raw.muted;
  }

  return clean;
}

function cloneSave(src) {
  return {
    version: src.version,
    highestUnlocked: src.highestUnlocked,
    chapterMarks: src.chapterMarks.slice(),
    bestTimes: src.bestTimes.slice(),
    chapterBestTimes: src.chapterBestTimes.slice(),
    chapterBestRotations: src.chapterBestRotations.slice(),
    chapterBestScores: src.chapterBestScores.slice(),
    bestScore: src.bestScore,
    totalScore: src.totalScore,
    muted: src.muted,
  };
}

export function createStorage() {
  let memoryFallback = createEmptySave();
  let legacyTotalPending = false;

  function load() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const rawText = window.localStorage.getItem(STORAGE_KEY);
        if (!rawText) {
          return cloneSave(memoryFallback);
        }
        const parsed = JSON.parse(rawText);
        const validated = sanitizeSave(parsed);
        legacyTotalPending = Boolean(
          parsed &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed.chapterBestScores) &&
          validated.totalScore > 0
        );
        memoryFallback = validated;
        return cloneSave(validated);
      }
    } catch {
      // Fallback seamlessly to in-memory save
    }
    return cloneSave(memoryFallback);
  }

  function save(data, opts) {
    const validated = sanitizeSave(data);
    const chapterCleared = Boolean(opts && opts.chapterCleared);
    const preserveLegacy =
      legacyTotalPending &&
      !chapterCleared &&
      validated.totalScore === 0 &&
      memoryFallback.totalScore > 0;
    if (preserveLegacy) {
      validated.totalScore = memoryFallback.totalScore;
    } else if (chapterCleared || (data && Array.isArray(data.chapterBestScores))) {
      legacyTotalPending = false;
    }
    memoryFallback = validated;
    const toStore = preserveLegacy
      ? { ...validated, chapterBestScores: undefined }
      : validated;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
        return true;
      }
    } catch {
      // Kept safely in memoryFallback
    }
    return false;
  }

  return { load, save };
}
