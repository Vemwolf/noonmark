/**
 * Uniform world<->screen camera projection and deterministic trauma shake
 * for NOONMARK: The Sundial Courtyard.
 *
 * Keeps the 1000x1000 courtyard + brushed-brass Horizon Ring + Sun Medallion
 * handle comfortably framed on both 1280x720 landscape and 390x844 mobile portrait.
 */
import {
  CENTER_X,
  CENTER_Y,
  COURTYARD_R,
  RING_INNER_R,
  RING_OUTER_R,
} from '../sim/constants.js';

// Logical frame diameter covering RING_OUTER_R (448) + sun medallion overhang + sea margin
const FIT_DIAMETER = 968;
const MAX_SHAKE_POS = 11; // logical world px at trauma=1
const MAX_SHAKE_ROT = 0.0085; // radians at trauma=1
const TRAUMA_DECAY = 1.9; // per second

export function createCamera() {
  const cam = {
    cssW: 1280,
    cssH: 720,
    dpr: 1,
    scale: 1,
    cx: 640,
    cy: 360,
    offsetX: 140,
    offsetY: -140,
    trauma: 0,
    shakeTime: 0,
    shakeX: 0,
    shakeY: 0,
    shakeRot: 0,
  };

  function recompute() {
    const padX = Math.max(8, Math.min(28, cam.cssW * 0.02));
    const padY = Math.max(8, Math.min(28, cam.cssH * 0.02));
    const availW = Math.max(120, cam.cssW - padX * 2);
    const availH = Math.max(120, cam.cssH - padY * 2);
    cam.scale = Math.min(availW / FIT_DIAMETER, availH / FIT_DIAMETER);
    cam.cx = cam.cssW * 0.5;
    cam.cy = cam.cssH * 0.5;
    cam.offsetX = cam.cx - CENTER_X * cam.scale;
    cam.offsetY = cam.cy - CENTER_Y * cam.scale;
  }

  function resize(cssW, cssH, dpr = 1) {
    cam.cssW = Math.max(1, Number.isFinite(cssW) ? cssW : 1280);
    cam.cssH = Math.max(1, Number.isFinite(cssH) ? cssH : 720);
    const clampedDpr = Number.isFinite(dpr) ? dpr : 1;
    cam.dpr = Math.max(1, Math.min(2, clampedDpr));
    recompute();
  }

  /**
   * Converts canvas-local CSS pixel coordinates to logical world coordinates.
   */
  function localToWorld(localX, localY) {
    const inv = cam.scale > 1e-6 ? 1 / cam.scale : 1;
    return {
      x: (localX - cam.offsetX) * inv,
      y: (localY - cam.offsetY) * inv,
    };
  }

  function worldToLocal(wx, wy) {
    return {
      x: wx * cam.scale + cam.offsetX,
      y: wy * cam.scale + cam.offsetY,
    };
  }

  function getRingMetrics() {
    return {
      cx: cam.cx,
      cy: cam.cy,
      scale: cam.scale,
      ringInnerPx: RING_INNER_R * cam.scale,
      ringOuterPx: RING_OUTER_R * cam.scale,
      courtyardPx: COURTYARD_R * cam.scale,
    };
  }

  function addTrauma(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    cam.trauma = Math.min(1, cam.trauma + amount);
  }

  function updateShake(dt) {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0;
    cam.shakeTime += safeDt;
    if (cam.trauma > 0) {
      cam.trauma = Math.max(0, cam.trauma - TRAUMA_DECAY * safeDt);
      const power = cam.trauma * cam.trauma;
      const t = cam.shakeTime;
      // Deterministic multi-frequency harmonic tremor (no Math.random())
      cam.shakeX =
        (Math.sin(t * 47.3) * 0.65 + Math.sin(t * 89.1 + 1.4) * 0.35) * MAX_SHAKE_POS * power;
      cam.shakeY =
        (Math.cos(t * 53.7 + 0.8) * 0.65 + Math.sin(t * 77.9 + 2.3) * 0.35) * MAX_SHAKE_POS * power;
      cam.shakeRot =
        Math.sin(t * 41.2 + 0.5) * MAX_SHAKE_ROT * power;
    } else {
      cam.shakeX = 0;
      cam.shakeY = 0;
      cam.shakeRot = 0;
    }
  }

  function resetShake() {
    cam.trauma = 0;
    cam.shakeX = 0;
    cam.shakeY = 0;
    cam.shakeRot = 0;
  }

  /**
   * Applies DPR + uniform world projection + subtle trauma shake to ctx.
   */
  function applyWorldTransform(ctx) {
    const dpr = cam.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cam.trauma > 0.001) {
      ctx.translate(cam.cx + cam.shakeX * cam.scale, cam.cy + cam.shakeY * cam.scale);
      ctx.rotate(cam.shakeRot);
      ctx.scale(cam.scale, cam.scale);
      ctx.translate(-CENTER_X, -CENTER_Y);
    } else {
      ctx.translate(cam.offsetX, cam.offsetY);
      ctx.scale(cam.scale, cam.scale);
    }
  }

  /**
   * Applies DPR screen-space transform (in CSS pixels) to ctx.
   */
  function applyScreenTransform(ctx) {
    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
  }

  recompute();

  return {
    state: cam,
    resize,
    localToWorld,
    worldToLocal,
    getRingMetrics,
    addTrauma,
    updateShake,
    resetShake,
    applyWorldTransform,
    applyScreenTransform,
  };
}
