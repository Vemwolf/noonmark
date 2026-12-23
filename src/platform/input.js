/**
 * Unified Keyboard + Pointer (Mouse + Touch) + Scroll Wheel + Touch Bar input
 * controller for NOONMARK: The Sundial Courtyard.
 *
 * Uses AbortController signal for deterministic teardown, targeted
 * preventDefault(), ~120ms Space action press buffer, and full buffer reset
 * on blur/visibilitychange/phase changes so keys never stick.
 */
import {
  CENTER_X,
  CENTER_Y,
  COURTYARD_R,
  PHASES,
  SUN_KEY_SPEED,
  SUN_WHEEL_STEP,
  FIXED_DT,
} from '../sim/constants.js';

const ACTION_BUFFER_MS = 120;

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

const SUN_CCW_KEYS = new Set(['KeyQ', 'BracketLeft', 'KeyZ']);
const SUN_CW_KEYS = new Set(['KeyE', 'BracketRight', 'KeyX']);

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function createInputController(canvas, renderer, callbacks = {}, signal) {
  const heldKeys = new Set();
  const touchState = {
    sunCcw: false,
    sunCw: false,
    action: false,
  };

  let actionBufferUntil = -Infinity;
  let queuedSunDelta = 0;
  let queuedChimeTarget = null;
  let queuedInteractTarget = null;
  let queuedPause = false;
  let queuedRestart = false;
  let queuedMute = false;

  let activePointerId = null;
  let pointerMode = null; // 'ring' | 'courtyard'
  let sunDragTarget = null;

  function notifyGesture() {
    if (typeof callbacks.onUserGesture === 'function') {
      callbacks.onUserGesture();
    }
  }

  function clearAllInputs() {
    heldKeys.clear();
    touchState.sunCcw = false;
    touchState.sunCw = false;
    touchState.action = false;
    actionBufferUntil = -Infinity;
    queuedSunDelta = 0;
    queuedChimeTarget = null;
    queuedInteractTarget = null;
    queuedPause = false;
    queuedRestart = false;
    queuedMute = false;
    activePointerId = null;
    pointerMode = null;
    sunDragTarget = null;
  }

  function getRingMetricsSafe() {
    if (renderer && typeof renderer.getRingMetrics === 'function') {
      return renderer.getRingMetrics();
    }
    return null;
  }

  function screenToWorldSafe(clientX, clientY) {
    if (renderer && typeof renderer.screenToWorld === 'function') {
      return renderer.screenToWorld(clientX, clientY);
    }
    return { x: CENTER_X, y: CENTER_Y };
  }

  function computeRingAngleFromClient(clientX, clientY) {
    const metrics = getRingMetricsSafe();
    if (metrics && Number.isFinite(metrics.cx) && Number.isFinite(metrics.cy)) {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      return Math.atan2(py - metrics.cy, px - metrics.cx);
    }
    const world = screenToWorldSafe(clientX, clientY);
    return Math.atan2(world.y - CENTER_Y, world.x - CENTER_X);
  }

  function isPointerOnHorizonRing(clientX, clientY) {
    const metrics = getRingMetricsSafe();
    if (!metrics) return false;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dist = Math.hypot(px - metrics.cx, py - metrics.cy);
    return dist >= metrics.ringInnerPx - 22 && dist <= metrics.ringOuterPx + 34;
  }

  function handleKeyDown(e) {
    notifyGesture();
    const code = e.code;

    // Never interfere with browser shortcuts (F5, F12, Ctrl/Cmd+R, etc.)
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    const onButton = tag === 'button' || tag === 'a';

    // Targeted preventDefault on navigation/game keys so arrows/Space never scroll
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      (code === 'Space' && !onButton)
    ) {
      e.preventDefault();
    }

    if (e.repeat) {
      // Allow held movement/rotation keys, skip duplicate edge triggers
      if (MOVE_KEYS.has(code) || SUN_CCW_KEYS.has(code) || SUN_CW_KEYS.has(code)) {
        heldKeys.add(code);
      }
      return;
    }

    if (code === 'KeyM') {
      queuedMute = true;
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (typeof callbacks.onEscapeOrPause === 'function') {
        if (callbacks.onEscapeOrPause()) return;
      }
      queuedPause = true;
      return;
    }

    if (code === 'KeyR') {
      if (typeof callbacks.isModalOpen === 'function' && callbacks.isModalOpen()) {
        return;
      }
      queuedRestart = true;
      return;
    }

    if (code === 'Space' && !onButton) {
      actionBufferUntil = nowMs() + ACTION_BUFFER_MS;
      return;
    }

    if (MOVE_KEYS.has(code) || SUN_CCW_KEYS.has(code) || SUN_CW_KEYS.has(code)) {
      heldKeys.add(code);
    }
  }

  function handleKeyUp(e) {
    heldKeys.delete(e.code);
  }

  function handlePointerDown(e) {
    notifyGesture();
    if (e.button !== 0 && e.button !== 2) return;

    const phase = typeof callbacks.getPhase === 'function' ? callbacks.getPhase() : PHASES.PLAYING;
    if (phase !== PHASES.PLAYING) return;

    const isRightClick = e.button === 2;
    const isReverseDir = isRightClick || e.shiftKey;

    if (!isRightClick && isPointerOnHorizonRing(e.clientX, e.clientY)) {
      activePointerId = e.pointerId;
      pointerMode = 'ring';
      sunDragTarget = computeRingAngleFromClient(e.clientX, e.clientY);
      try {
        if (typeof canvas.setPointerCapture === 'function') {
          canvas.setPointerCapture(e.pointerId);
        }
      } catch {
        // Ignore capture errors in synthetic test events
      }
      return;
    }

    const world = screenToWorldSafe(e.clientX, e.clientY);
    const distFromCenter = Math.hypot(world.x - CENTER_X, world.y - CENTER_Y);

    if (distFromCenter <= COURTYARD_R + 18) {
      // Pass direct interaction attempt (sim checks Mirror / Shutter radii first)
      queuedInteractTarget = {
        x: world.x,
        y: world.y,
        dir: isReverseDir ? -1 : 1,
      };

      // Right-click is strictly for rotating mirrors backward, not walking chime
      if (isRightClick) return;

      // Only steer the Chime if click is not directly on a mirror or shutter
      const hitEntity =
        typeof callbacks.isEntityAtWorld === 'function'
          ? callbacks.isEntityAtWorld(world.x, world.y)
          : false;

      if (!hitEntity) {
        queuedChimeTarget = { x: world.x, y: world.y };
        activePointerId = e.pointerId;
        pointerMode = 'courtyard';
        try {
          if (typeof canvas.setPointerCapture === 'function') {
            canvas.setPointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
      }
    }
  }

  function handlePointerMove(e) {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    if (pointerMode === 'ring') {
      sunDragTarget = computeRingAngleFromClient(e.clientX, e.clientY);
    } else if (pointerMode === 'courtyard') {
      const world = screenToWorldSafe(e.clientX, e.clientY);
      queuedChimeTarget = { x: world.x, y: world.y };
    }
  }

  function handlePointerUp(e) {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    try {
      if (typeof canvas.releasePointerCapture === 'function' && canvas.hasPointerCapture?.(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    activePointerId = null;
    pointerMode = null;
    sunDragTarget = null;
  }

  function handleWheel(e) {
    const phase = typeof callbacks.getPhase === 'function' ? callbacks.getPhase() : PHASES.PLAYING;
    if (phase !== PHASES.PLAYING) return;
    notifyGesture();
    e.preventDefault();
    if (e.deltaY === 0) return;
    const sign = e.deltaY > 0 ? 1 : -1;
    queuedSunDelta += sign * SUN_WHEEL_STEP;
  }

  function handleContextMenu(e) {
    e.preventDefault();
  }

  function handleBlur() {
    clearAllInputs();
  }

  function handleVisibilityChange() {
    if (typeof document !== 'undefined' && document.hidden) {
      clearAllInputs();
    }
  }

  const opts = signal ? { signal } : undefined;
  const wheelOpts = signal ? { passive: false, signal } : { passive: false };

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeyDown, opts);
    window.addEventListener('keyup', handleKeyUp, opts);
    window.addEventListener('blur', handleBlur, opts);
    window.addEventListener('pointerup', handlePointerUp, opts);
    window.addEventListener('pointercancel', handlePointerUp, opts);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange, opts);
  }
  if (canvas) {
    canvas.addEventListener('pointerdown', handlePointerDown, opts);
    canvas.addEventListener('pointermove', handlePointerMove, opts);
    canvas.addEventListener('wheel', handleWheel, wheelOpts);
    canvas.addEventListener('contextmenu', handleContextMenu, opts);
  }

  function setTouchAction(name, active) {
    const isActive = Boolean(active);
    if (isActive) notifyGesture();
    if (name === 'sun_ccw') {
      touchState.sunCcw = isActive;
    } else if (name === 'sun_cw') {
      touchState.sunCw = isActive;
    } else if (name === 'action') {
      if (isActive && !touchState.action) {
        actionBufferUntil = nowMs() + ACTION_BUFFER_MS;
      }
      touchState.action = isActive;
    }
  }

  function sample(phase) {
    const mutePressed = queuedMute;
    const pausePressed = queuedPause;
    const restartPressed = queuedRestart;
    queuedMute = false;
    queuedPause = false;
    queuedRestart = false;

    if (phase !== PHASES.PLAYING) {
      return {
        sunDeltaRad: 0,
        sunTargetRad: null,
        chimeMoveX: 0,
        chimeMoveY: 0,
        chimeTargetWorld: null,
        actionPressed: false,
        interactTargetWorld: null,
        pausePressed,
        restartPressed,
        mutePressed,
      };
    }

    let moveX = 0;
    let moveY = 0;
    if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) moveX -= 1;
    if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) moveX += 1;
    if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) moveY -= 1;
    if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    let keySunDir = 0;
    if (touchState.sunCcw) keySunDir -= 1;
    if (touchState.sunCw) keySunDir += 1;
    for (const k of SUN_CCW_KEYS) {
      if (heldKeys.has(k)) { keySunDir -= 1; break; }
    }
    for (const k of SUN_CW_KEYS) {
      if (heldKeys.has(k)) { keySunDir += 1; break; }
    }
    keySunDir = Math.max(-1, Math.min(1, keySunDir));

    const sunDeltaRad = queuedSunDelta + keySunDir * SUN_KEY_SPEED * FIXED_DT;
    queuedSunDelta = 0;

    const chimeTargetWorld = queuedChimeTarget;
    queuedChimeTarget = null;

    const interactTargetWorld = queuedInteractTarget;
    queuedInteractTarget = null;

    const t = nowMs();
    const actionPressed = t <= actionBufferUntil;
    if (actionPressed) {
      actionBufferUntil = -Infinity;
    }

    return {
      sunDeltaRad,
      sunTargetRad: sunDragTarget,
      chimeMoveX: moveX,
      chimeMoveY: moveY,
      chimeTargetWorld,
      actionPressed,
      interactTargetWorld,
      pausePressed,
      restartPressed,
      mutePressed,
    };
  }

  return {
    sample,
    resetBuffers: clearAllInputs,
    setTouchAction,
  };
}
