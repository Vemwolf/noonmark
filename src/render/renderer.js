/**
 * 7-Layer Procedural Canvas 2D Renderer for NOONMARK: The Sundial Courtyard.
 *
 * Strictly READ-ONLY on `state`. Zero `ctx.shadowBlur` in render loops.
 * Consumes semantic events for particles, expanding ripples, and trauma shake.
 * Shares exact shadow & glass geometry with `src/sim/geometry.js`.
 */
import { IMAGES } from '../assets/images.js';
import {
  ARCH_R,
  AUTOMATON_R,
  BEAM_HALF_W,
  BELL_R,
  CENTER_X,
  CENTER_Y,
  CHIME_R,
  COURTYARD_R,
  FLARE_WARNING_DURATION,
  GLASS_FOOTPRINT_HALF_W,
  MIRROR_HALF_LEN,
  MOTH_R,
  PHASES,
  RING_INNER_R,
  RING_OUTER_R,
  SEAL_R,
  TWO_PI,
  WORLD_H,
  WORLD_W,
} from '../sim/constants.js';
import {
  getGlassZones,
  getShadowPrimitives,
  getSunVector,
} from '../sim/geometry.js';
import { getLevel } from '../sim/levels.js';
import { getInteractTarget, isBellSealed } from '../sim/state.js';
import { createCamera } from './camera.js';
import { createParticleSystem } from './particles.js';
import { createTextureCache } from './textures.js';

const FONT_DISPLAY =
  '"Iowan Old Style", "Palatino Linotype", "Bitstream Charter", "Liberation Serif", Georgia, serif';

function clipSegmentToRect(x1, y1, x2, y2, rx, ry, rw, rh) {
  const minX = rx - rw * 0.5;
  const maxX = rx + rw * 0.5;
  const minY = ry - rh * 0.5;
  const maxY = ry + rh * 0.5;
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const checks = [
    [-dx, x1 - minX],
    [dx, maxX - x1],
    [-dy, y1 - minY],
    [dy, maxY - y1],
  ];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0];
    const q = checks[i][1];
    if (Math.abs(p) <= 1e-8) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  if (t1 <= t0) return null;
  return {
    ax: x1 + dx * t0,
    ay: y1 + dy * t0,
    bx: x1 + dx * t1,
    by: y1 + dy * t1,
  };
}

function parseHsl(str, fallback) {
  const m = String(str || '').match(/hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/i);
  if (!m) return fallback;
  return { h: parseFloat(m[1]), s: parseFloat(m[2]), l: parseFloat(m[3]) };
}

function hsla(h, s, l, a = 1) {
  const hh = ((h % 360) + 360) % 360;
  return `hsla(${hh.toFixed(1)}, ${Math.max(0, Math.min(100, s)).toFixed(1)}%, ${Math.max(0, Math.min(100, l)).toFixed(1)}%, ${a.toFixed(3)})`;
}

function drawGlow(ctx, stamp, x, y, radius, alpha) {
  if (!stamp || alpha <= 0.01) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  const d = radius * 2;
  ctx.drawImage(stamp, x - radius, y - radius, d, d);
  ctx.globalAlpha = prev;
}

/**
 * Draws the carved terracotta sun-hood canopy over `beamOnly: true` bells & wax seals,
 * communicating clearly that unbounced overhead sun is blocked while side mirror beams enter.
 */
function drawTerracottaSunHood(ctx, x, y, r, sunAngle) {
  ctx.save();
  ctx.translate(x, y);

  // Subtle shaded underside crescent cast beneath hood eaves
  ctx.fillStyle = 'hsla(206, 28%, 18%, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.25, r * 1.12, r * 0.56, 0, Math.PI, TWO_PI);
  ctx.fill();

  // Arched terracotta curved tile awning crowning the north half
  const hoodGrad = ctx.createLinearGradient(-r, -r * 1.3, r, -r * 0.25);
  hoodGrad.addColorStop(0, 'hsl(20, 56%, 62%)');
  hoodGrad.addColorStop(0.5, 'hsl(18, 48%, 52%)');
  hoodGrad.addColorStop(1, 'hsl(15, 42%, 38%)');

  ctx.fillStyle = hoodGrad;
  ctx.beginPath();
  ctx.arc(0, -r * 0.28, r * 1.12, Math.PI * 1.06, Math.PI * 1.94, false);
  ctx.quadraticCurveTo(0, -r * 0.56, -r * 1.10 * Math.cos(0.18), -r * 0.28 - r * 1.10 * Math.sin(0.18));
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'hsla(24, 34%, 20%, 0.68)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Fluted barrel-tile ribs along the terracotta hood
  ctx.strokeStyle = 'hsla(14, 42%, 28%, 0.42)';
  ctx.lineWidth = 1.1;
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI * 1.5 + i * 0.34;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.58, -r * 0.28 + Math.sin(a) * r * 0.42);
    ctx.lineTo(Math.cos(a) * r * 1.10, -r * 0.28 + Math.sin(a) * r * 1.08);
    ctx.stroke();
  }

  // Sunlit brass ridge trim crest along top edge
  const L = getSunVector(sunAngle);
  ctx.strokeStyle = hsla(44, 72, 72, 0.55 + Math.max(0, -L.y) * 0.25);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -r * 0.28, r * 1.09, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();

  // Tiny brass side-aperture chevrons hinting horizontal mirror beam entry
  ctx.fillStyle = 'hsla(44, 78%, 74%, 0.78)';
  ctx.beginPath();
  ctx.arc(0, -r * 1.38, 2.3, 0, TWO_PI);
  ctx.fill();

  ctx.restore();
}

function loadPaintedImage(src) {
  if (typeof Image === 'undefined' || !src) return null;
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img;
}

function drawImageCover(ctx, img, w, h, alpha) {
  if (!img || !img.complete || !img.naturalWidth) return false;
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.restore();
  return true;
}

export function createRenderer(canvas, options = {}) {
  const transparentBackdrop = Boolean(options && options.transparentBackdrop);
  const paintedBackdrops = transparentBackdrop
    ? { day: null, eclipse: null }
    : {
        day: loadPaintedImage(IMAGES.backdropDay),
        eclipse: loadPaintedImage(IMAGES.backdropEclipse),
      };
  const paintedTravertine = IMAGES.texTravertine ? loadPaintedImage(IMAGES.texTravertine) : null;
  const ctx = canvas.getContext('2d');
  const camera = createCamera();
  const textures = createTextureCache(paintedTravertine);
  const particles = createParticleSystem(7331);

  // Offscreen union shadow buffer in exact logical world coordinates (1000x1000)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = WORLD_W;
  shadowCanvas.height = WORLD_H;
  const shadowCtx = shadowCanvas.getContext('2d');

  // Cached patterns bound to respective contexts
  const stipplePattern = shadowCtx.createPattern(textures.stippleTile, 'repeat');
  const travertinePattern = ctx.createPattern(textures.travertineTile, 'repeat');
  const paperPattern = ctx.createPattern(textures.paperTile, 'repeat');

  // Private visual-only animation states (never written back to simulation `state`)
  let time = 0;
  let lastChapterIndex = -1;
  let lastTick = -1;
  let archOpenAnim = 0;
  let gnomonWeldAnim = 0;
  let flareFlashAlpha = 0;
  let sunHandleGlow = 0;
  let screenGlow = 0;
  const mirrorPulse = new Map();
  const bellSwing = new Map();
  const waxFlash = new Map();
  const prevBellCharge = new Map();
  const rescuedGhost = new Map(); // mothId -> { x, y, life }
  let bellSparkTimer = 0;

  function resetVisualCaches() {
    particles.reset();
    camera.resetShake();
    archOpenAnim = 0;
    gnomonWeldAnim = 0;
    flareFlashAlpha = 0;
    sunHandleGlow = 0;
    screenGlow = 0;
    bellSparkTimer = 0;
    mirrorPulse.clear();
    bellSwing.clear();
    waxFlash.clear();
    prevBellCharge.clear();
    rescuedGhost.clear();
  }

  function resize(cssW, cssH, dpr) {
    const safeW = Math.max(1, Number.isFinite(cssW) ? cssW : 1280);
    const safeH = Math.max(1, Number.isFinite(cssH) ? cssH : 720);
    const safeDpr = Math.max(1, Math.min(2, Number.isFinite(dpr) ? dpr : 1));
    camera.resize(safeW, safeH, safeDpr);

    const backingW = Math.round(safeW * safeDpr);
    const backingH = Math.round(safeH * safeDpr);
    if (canvas.width !== backingW) canvas.width = backingW;
    if (canvas.height !== backingH) canvas.height = backingH;

    // Warm vignette cache rebuilt ONLY on resize
    textures.getVignette(safeW, safeH, safeDpr);
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return camera.localToWorld(clientX - rect.left, clientY - rect.top);
  }

  function getRingMetrics() {
    return camera.getRingMetrics();
  }

  function handleEvents(events) {
    if (!events || events.length === 0) return;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!ev) continue;
      particles.emitFromEvent(ev);

      switch (ev.type) {
        case 'sun_tick':
          sunHandleGlow = Math.min(1, sunHandleGlow + 0.35);
          break;
        case 'chime_call':
          camera.addTrauma(0.08);
          break;
        case 'mirror_flip':
          if (ev.meta && ev.meta.id) mirrorPulse.set(ev.meta.id, 1);
          break;
        case 'shutter_slide':
          camera.addTrauma(0.11);
          break;
        case 'wax_melt':
          camera.addTrauma(0.18);
          if (ev.meta && ev.meta.id) waxFlash.set(ev.meta.id, 1);
          break;
        case 'bell_lit':
          camera.addTrauma(0.32);
          screenGlow = Math.min(1, screenGlow + 0.26);
          if (ev.meta && ev.meta.id) bellSwing.set(ev.meta.id, 1);
          break;
        case 'archway_open':
          camera.addTrauma(0.28);
          screenGlow = Math.min(1, screenGlow + 0.32);
          break;
        case 'moth_scorch':
          camera.addTrauma(0.45);
          break;
        case 'moth_rescue':
          if (ev.meta && ev.meta.id) {
            rescuedGhost.set(ev.meta.id, { x: ev.x, y: ev.y, life: 0 });
          }
          break;
        case 'flare_warn':
          camera.addTrauma(0.16);
          break;
        case 'flare_pulse':
          camera.addTrauma(0.38);
          flareFlashAlpha = 0.82;
          break;
        case 'chapter_clear':
          camera.addTrauma(0.22);
          break;
        case 'victory':
          camera.addTrauma(0.42);
          screenGlow = 1;
          break;
        default:
          break;
      }
    }
  }

  function updateVisualTimers(dt, state) {
    time += dt;
    camera.updateShake(dt);

    sunHandleGlow = Math.max(0, sunHandleGlow - dt * 2.4);
    screenGlow = Math.max(0, screenGlow - dt * 1.15);
    flareFlashAlpha = Math.max(0, flareFlashAlpha - dt * 1.6);

    const archTarget = state.archwayOpen ? 1 : 0;
    archOpenAnim += (archTarget - archOpenAnim) * Math.min(1, dt * 4.2);

    const weldTarget = state.chapterIndex === 7 && state.archwayOpen ? 1 : 0;
    gnomonWeldAnim += (weldTarget - gnomonWeldAnim) * Math.min(1, dt * 2.4);

    for (const [k, v] of mirrorPulse) {
      const nv = v - dt * 3.8;
      if (nv <= 0) mirrorPulse.delete(k);
      else mirrorPulse.set(k, nv);
    }
    for (const [k, v] of bellSwing) {
      const nv = v - dt * 1.1;
      if (nv <= 0) bellSwing.delete(k);
      else bellSwing.set(k, nv);
    }
    for (const [k, v] of waxFlash) {
      const nv = v - dt * 2.2;
      if (nv <= 0) waxFlash.delete(k);
      else waxFlash.set(k, nv);
    }
    for (const [k, g] of rescuedGhost) {
      g.life += dt;
      if (g.life >= 0.95) rescuedGhost.delete(k);
    }

    bellSparkTimer += dt;
    const emitSpark = bellSparkTimer >= 0.16;
    if (emitSpark) bellSparkTimer = 0;
    if (state.bells) {
      for (let i = 0; i < state.bells.length; i++) {
        const b = state.bells[i];
        const prev = prevBellCharge.get(b.id) || 0;
        if (emitSpark && !b.lit && b.charge > prev + 0.002) {
          particles.spawnGlints(b.x, b.y, 2, 'hsl(46, 96%, 84%)');
        }
        prevBellCharge.set(b.id, b.charge);
      }
    }
  }

  // --- Layer 0: Coastal Aegean Sea Horizon & Atmospheric Wash ---
  function drawCoastalBackdrop(level, state) {
    const cssW = camera.state.cssW;
    const cssH = camera.state.cssH;
    camera.applyScreenTransform(ctx);

    const wash = parseHsl(level.palette.sunWash, { h: 40, s: 60, l: 84 });
    const isEclipse = state.chapterIndex === 7;
    const flareWarn = state.flareWarning ? 0.5 + 0.5 * Math.sin(time * 8) : 0;

    // Base coastal sea-to-horizon gradient (never flat, never purple-on-dark)
    const bgGrad = ctx.createRadialGradient(
      camera.state.cx,
      camera.state.cy,
      camera.state.scale * 360,
      camera.state.cx,
      camera.state.cy,
      Math.hypot(cssW, cssH) * 0.62
    );
    if (isEclipse) {
      bgGrad.addColorStop(0, hsla(wash.h, wash.s * 0.68, Math.min(72, wash.l + 4), 1));
      bgGrad.addColorStop(0.42, hsla(200, 26, 48 + flareWarn * 6, 1));
      bgGrad.addColorStop(1, hsla(204, 30, 32, 1));
    } else {
      bgGrad.addColorStop(0, hsla(wash.h, wash.s * 0.62, Math.min(90, wash.l + 3), 1));
      bgGrad.addColorStop(0.38, hsla(200, 28, 66, 1));
      bgGrad.addColorStop(0.82, hsla(202, 26, 56, 1));
      bgGrad.addColorStop(1, hsla(205, 28, 46, 1));
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Painted gouache caldera backdrop (generated art) over the base gradient
    drawImageCover(
      ctx,
      isEclipse ? paintedBackdrops.eclipse : paintedBackdrops.day,
      cssW,
      cssH,
      isEclipse ? 0.88 : 0.82
    );

    // Subtle sunlit directional horizon glow pointing toward sunAngle
    const L = getSunVector(state.sunAngle);
    const sunPxX = camera.state.cx + L.x * Math.max(cssW, cssH) * 0.42;
    const sunPxY = camera.state.cy + L.y * Math.max(cssW, cssH) * 0.42;
    const sunWashGrad = ctx.createRadialGradient(
      sunPxX,
      sunPxY,
      0,
      sunPxX,
      sunPxY,
      Math.max(cssW, cssH) * 0.62
    );
    sunWashGrad.addColorStop(0, hsla(wash.h, Math.min(82, wash.s + 14), Math.min(92, wash.l + 8), isEclipse ? 0.34 : 0.42));
    sunWashGrad.addColorStop(1, hsla(wash.h, wash.s, wash.l, 0));
    ctx.fillStyle = sunWashGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle copper warmth during Ch. 8 solar flare warning/pulse
    if (state.flareWarning || state.flareActive) {
      const fAlpha = state.flareActive
        ? 0.24
        : 0.08 + flareWarn * 0.09;
      ctx.fillStyle = hsla(20, 82, 52, fAlpha);
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // Layered Aegean shoreline contour bands & gentle chalk ripples (in world space)
    camera.applyWorldTransform(ctx);
    ctx.save();

    // Soft distant rhumb navigation hairlines radiating beyond the ring (nautical chart motif)
    ctx.strokeStyle = isEclipse
      ? 'hsla(38, 42%, 82%, 0.065)'
      : 'hsla(34, 28%, 22%, 0.055)';
    ctx.lineWidth = 1.0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TWO_PI;
      ctx.beginPath();
      ctx.moveTo(CENTER_X + Math.cos(a) * (RING_OUTER_R + 12), CENTER_Y + Math.sin(a) * (RING_OUTER_R + 12));
      ctx.lineTo(CENTER_X + Math.cos(a) * 1100, CENTER_Y + Math.sin(a) * 1100);
      ctx.stroke();
    }

    // Concentric gently breathing coastal sea-depth contours & white foam arcs
    const waveRings = [
      { r: 472, amp: 2.5, speed: 0.65, width: 14, color: isEclipse ? 'hsla(196, 30%, 58%, 0.16)' : 'hsla(196, 40%, 84%, 0.24)' },
      { r: 506, amp: 3.5, speed: 0.52, width: 2.2, color: isEclipse ? 'hsla(36, 46%, 80%, 0.18)' : 'hsla(42, 48%, 94%, 0.34)' },
      { r: 548, amp: 4.5, speed: 0.42, width: 1.5, color: isEclipse ? 'hsla(198, 32%, 68%, 0.14)' : 'hsla(198, 36%, 90%, 0.22)' },
      { r: 604, amp: 5.5, speed: 0.35, width: 1.2, color: isEclipse ? 'hsla(198, 28%, 62%, 0.10)' : 'hsla(198, 30%, 88%, 0.16)' },
    ];
    for (let wi = 0; wi < waveRings.length; wi++) {
      const wr = waveRings[wi];
      ctx.strokeStyle = wr.color;
      ctx.lineWidth = wr.width;
      ctx.beginPath();
      const steps = 72;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * TWO_PI;
        const wobble =
          Math.sin(a * 6 + time * wr.speed + wi * 1.3) * wr.amp +
          Math.cos(a * 11 - time * wr.speed * 0.7) * (wr.amp * 0.45);
        const rad = wr.r + wobble;
        const px = CENTER_X + Math.cos(a) * rad;
        const py = CENTER_Y + Math.sin(a) * rad;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Subtle parchment corner deckle wash in CSS space framing the chart
    ctx.restore();
    camera.applyScreenTransform(ctx);
    const frameW = Math.min(28, cssW * 0.03);
    if (frameW > 8) {
      ctx.strokeStyle = isEclipse
        ? 'hsla(36, 38%, 74%, 0.18)'
        : 'hsla(36, 36%, 90%, 0.30)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(10, 10, cssW - 20, cssH - 20);
    }
  }

  // --- Layer 1: Baked Courtyard Floor + Animated Cistern Water ---
  function drawCisterns(level, state, beams) {
    if (!level.cisterns || level.cisterns.length === 0) return;
    const L = getSunVector(state.sunAngle);

    for (let i = 0; i < level.cisterns.length; i++) {
      const w = level.cisterns[i];
      const x = w.x - w.w * 0.5;
      const y = w.y - w.h * 0.5;

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w.w, w.h);
      ctx.clip();

      // Deep Aegean cistern gradient shifting subtly with sun angle
      const grad = ctx.createLinearGradient(
        w.x + L.x * w.w * 0.5,
        w.y + L.y * w.h * 0.5,
        w.x - L.x * w.w * 0.5,
        w.y - L.y * w.h * 0.5
      );
      grad.addColorStop(0, 'hsl(190, 40%, 60%)');
      grad.addColorStop(0.55, 'hsl(192, 34%, 50%)');
      grad.addColorStop(1, 'hsl(196, 38%, 38%)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w.w, w.h);

      // Gentle tiled submerged mosaic hints (subtle diagonal diamond, zero graph grid)
      ctx.strokeStyle = 'hsla(194, 42%, 82%, 0.08)';
      ctx.lineWidth = 1;
      for (let d = -w.h; d < w.w + w.h; d += 34) {
        ctx.beginPath();
        ctx.moveTo(x + d, y);
        ctx.lineTo(x + d - w.h * 0.7, y + w.h);
        ctx.stroke();
      }

      // Animated sinusoidal caustic light ribbons
      ctx.strokeStyle = 'hsla(186, 62%, 84%, 0.22)';
      ctx.lineWidth = 2.0;
      for (let r = 0; r < 5; r++) {
        const baseY = y + 20 + (r / 4) * (w.h - 40);
        ctx.beginPath();
        for (let px = x - 4; px <= x + w.w + 4; px += 12) {
          const wave =
            Math.sin((px * 0.055) + time * 1.45 + r * 1.7) * 5.2 +
            Math.cos((px * 0.03) - time * 0.9 + r * 0.9) * 3.0;
          const py = baseY + wave;
          if (px === x - 4) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Specular drifting sky glints
      ctx.fillStyle = 'hsla(48, 88%, 94%, 0.42)';
      const spanW = Math.max(16, w.w - 32);
      const spanH = Math.max(16, w.h - 36);
      for (let g = 0; g < 9; g++) {
        const rawX = g * 47.3 + Math.sin(time * 0.8 + g) * 14;
        const rawY = g * 31.7 + Math.cos(time * 0.65 + g * 1.4) * 12;
        const gx = x + 16 + (((rawX % spanW) + spanW) % spanW);
        const gy = y + 18 + (((rawY % spanH) + spanH) % spanH);
        const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.2 + g * 2.1));
        ctx.globalAlpha = pulse * 0.55;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 5.5 + pulse * 3, 1.5, -0.25, 0, TWO_PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Dancing cyan-gold caustic sparkles wherever a reflected beam crosses the pool
      if (beams && beams.length > 0) {
        for (let bi = 0; bi < beams.length; bi++) {
          const seg = beams[bi];
          const clipped = clipSegmentToRect(seg.x1, seg.y1, seg.x2, seg.y2, w.x, w.y, w.w, w.h);
          if (!clipped) continue;
          const len = Math.hypot(clipped.bx - clipped.ax, clipped.by - clipped.ay);
          const count = Math.max(4, Math.floor(len / 20));
          for (let si = 0; si < count; si++) {
            const frac = ((si / count) + time * 0.22) % 1;
            const sx = clipped.ax + (clipped.bx - clipped.ax) * frac;
            const sy = clipped.ay + (clipped.by - clipped.ay) * frac;
            const shimmer = 0.4 + 0.6 * Math.sin(time * 6 + si * 1.9);
            drawGlow(ctx, textures.glowStamps.gold, sx, sy, 14 + shimmer * 6, 0.38 * shimmer);
          }
        }
      }

      // Recessed inner basin wall lip shadow cast along sun direction
      ctx.fillStyle = 'hsla(200, 38%, 16%, 0.34)';
      ctx.fillRect(x, y, w.w, 6);
      ctx.fillRect(x, y, 5, w.h);

      ctx.restore();

      // Crisp inner carved rim highlight
      ctx.strokeStyle = 'hsla(192, 40%, 84%, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 0.5, y + 0.5, w.w - 1, w.h - 1);
    }
  }

  // --- Layer 2: Unified Overlap-Free Union Shadow Pass + Woodcut Stipple ---
  function drawUnionShadows(level, primitives, state) {
    shadowCtx.setTransform(1, 0, 0, 1, 0, 0);
    shadowCtx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Draw ALL shadow primitives opaque once so overlaps never double-darken!
    shadowCtx.globalCompositeOperation = 'source-over';
    shadowCtx.fillStyle = level.palette.shadow || 'hsl(208, 28%, 27%)';

    const { polygons, circles, capsules } = primitives;
    for (let i = 0; i < polygons.length; i++) {
      const poly = polygons[i];
      if (!poly || poly.length < 3) continue;
      shadowCtx.beginPath();
      shadowCtx.moveTo(poly[0].x, poly[0].y);
      for (let j = 1; j < poly.length; j++) {
        shadowCtx.lineTo(poly[j].x, poly[j].y);
      }
      shadowCtx.closePath();
      shadowCtx.fill();
    }

    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      shadowCtx.beginPath();
      shadowCtx.arc(c.x, c.y, c.r, 0, TWO_PI);
      shadowCtx.fill();
    }

    for (let i = 0; i < capsules.length; i++) {
      const cap = capsules[i];
      shadowCtx.lineCap = 'round';
      shadowCtx.lineWidth = cap.r * 2;
      shadowCtx.strokeStyle = level.palette.shadow || 'hsl(208, 28%, 27%)';
      shadowCtx.beginPath();
      shadowCtx.moveTo(cap.ax, cap.ay);
      shadowCtx.lineTo(cap.bx, cap.by);
      shadowCtx.stroke();
    }

    // Clip shadow canvas to playable circular courtyard
    shadowCtx.globalCompositeOperation = 'destination-in';
    shadowCtx.fillStyle = '#000';
    shadowCtx.beginPath();
    shadowCtx.arc(CENTER_X, CENTER_Y, COURTYARD_R - 1, 0, TWO_PI);
    shadowCtx.fill();

    // Overlay diagonal woodcut / etching stipple mask strictly inside cast shadows
    if (stipplePattern) {
      shadowCtx.globalCompositeOperation = 'source-atop';
      shadowCtx.fillStyle = stipplePattern;
      shadowCtx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    shadowCtx.globalCompositeOperation = 'source-over';

    // Composite unified shadow mask ONCE onto main world canvas
    const baseAlpha = Number.isFinite(level.palette.shadowAlpha)
      ? level.palette.shadowAlpha
      : 0.58;
    const finalAlpha = state.flareActive ? Math.min(0.76, baseAlpha + 0.12) : baseAlpha;

    ctx.save();
    ctx.globalAlpha = finalAlpha;
    ctx.drawImage(shadowCanvas, 0, 0);
    ctx.restore();
  }

  // --- Layer 3: Tinted Conservatory Glass Zones & Sunlit Beams ---
  function drawGlassZonesAndPanes(level, state, primitives) {
    if (!level.glass || level.glass.length === 0) return;
    const zones = getGlassZones(level, state.sunAngle, primitives);

    // 1. Veridian sanctuary footprints (ALWAYS active!) + projected trapezoids
    for (let i = 0; i < zones.veridian.length; i++) {
      const { pane, trapezoid } = zones.veridian[i];

      ctx.save();
      // Exact pixel-to-hitbox sanctuary footprint using GLASS_FOOTPRINT_HALF_W = 26
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'hsla(156, 44%, 48%, 0.34)';
      ctx.lineWidth = GLASS_FOOTPRINT_HALF_W * 2;
      ctx.beginPath();
      ctx.moveTo(pane.x1, pane.y1);
      ctx.lineTo(pane.x2, pane.y2);
      ctx.stroke();

      // Subtle inner cooling shimmer core
      ctx.strokeStyle = 'hsla(156, 62%, 72%, 0.16)';
      ctx.lineWidth = GLASS_FOOTPRINT_HALF_W * 1.4;
      ctx.stroke();

      // Crisp breathing sanctuary capsule rim outline
      const dx = pane.x2 - pane.x1;
      const dy = pane.y2 - pane.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate((pane.x1 + pane.x2) * 0.5, (pane.y1 + pane.y2) * 0.5);
      ctx.rotate(ang);
      ctx.strokeStyle = `hsla(156, 66%, 78%, ${0.44 + 0.18 * Math.sin(time * 2.1 + i)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.roundRect(-len * 0.5 - GLASS_FOOTPRINT_HALF_W, -GLASS_FOOTPRINT_HALF_W, len + GLASS_FOOTPRINT_HALF_W * 2, GLASS_FOOTPRINT_HALF_W * 2, GLASS_FOOTPRINT_HALF_W);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (trapezoid) {
        const gGrad = ctx.createLinearGradient(
          (pane.x1 + pane.x2) * 0.5,
          (pane.y1 + pane.y2) * 0.5,
          (trapezoid[2].x + trapezoid[3].x) * 0.5,
          (trapezoid[2].y + trapezoid[3].y) * 0.5
        );
        gGrad.addColorStop(0, 'hsla(156, 48%, 50%, 0.44)');
        gGrad.addColorStop(0.75, 'hsla(156, 42%, 48%, 0.24)');
        gGrad.addColorStop(1, 'hsla(156, 40%, 46%, 0.04)');
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.moveTo(trapezoid[0].x, trapezoid[0].y);
        for (let j = 1; j < trapezoid.length; j++) ctx.lineTo(trapezoid[j].x, trapezoid[j].y);
        ctx.closePath();
        ctx.fill();

        // Colorblind-safe diamond-leaf lattice hint inside projected zone
        ctx.strokeStyle = 'hsla(156, 62%, 82%, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Amber focusing glass projected trapezoids (2x charge, 1.35x moth heat)
    for (let i = 0; i < zones.amber.length; i++) {
      const { pane, trapezoid } = zones.amber[i];
      if (!trapezoid) continue;

      ctx.save();
      const aGrad = ctx.createLinearGradient(
        (pane.x1 + pane.x2) * 0.5,
        (pane.y1 + pane.y2) * 0.5,
        (trapezoid[2].x + trapezoid[3].x) * 0.5,
        (trapezoid[2].y + trapezoid[3].y) * 0.5
      );
      aGrad.addColorStop(0, 'hsla(36, 92%, 62%, 0.46)');
      aGrad.addColorStop(0.7, 'hsla(34, 86%, 56%, 0.26)');
      aGrad.addColorStop(1, 'hsla(32, 82%, 52%, 0.05)');
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(trapezoid[0].x, trapezoid[0].y);
      for (let j = 1; j < trapezoid.length; j++) ctx.lineTo(trapezoid[j].x, trapezoid[j].y);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'hsla(42, 92%, 80%, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGlassFrames(level) {
    if (!level.glass || level.glass.length === 0) return;

    for (let i = 0; i < level.glass.length; i++) {
      const pane = level.glass[i];
      const isVeridian = pane.tint === 'veridian';
      const dx = pane.x2 - pane.x1;
      const dy = pane.y2 - pane.y1;
      const len = Math.hypot(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      const midX = (pane.x1 + pane.x2) * 0.5;
      const midY = (pane.y1 + pane.y2) * 0.5;

      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(ang);

      // Soft ambient base glow stamp distinguishing sanctuary vs focusing glass
      drawGlow(
        ctx,
        isVeridian ? textures.glowStamps.veridian : textures.glowStamps.amber,
        0,
        0,
        len * 0.46,
        isVeridian ? 0.32 : 0.28
      );

      // Brass glass frame channel
      ctx.fillStyle = 'hsl(36, 44%, 30%)';
      ctx.beginPath();
      ctx.roundRect(-len * 0.5 - 3, -6.5, len + 6, 13, 4);
      ctx.fill();

      // Translucent stained conservatory glass strip
      ctx.fillStyle = isVeridian
        ? 'hsla(156, 46%, 52%, 0.88)'
        : 'hsla(34, 86%, 60%, 0.90)';
      ctx.beginPath();
      ctx.roundRect(-len * 0.5, -4.2, len, 8.4, 2);
      ctx.fill();

      // Colorblind-safe distinct mullion etching motifs
      if (isVeridian) {
        // Diamond-leaf lattice mullions
        ctx.strokeStyle = 'hsla(156, 72%, 88%, 0.72)';
        ctx.lineWidth = 1.1;
        const count = Math.max(3, Math.floor(len / 18));
        for (let k = 0; k < count; k++) {
          const sx = -len * 0.5 + ((k + 0.5) / count) * len;
          ctx.beginPath();
          ctx.moveTo(sx - 4, 0);
          ctx.lineTo(sx, -3.5);
          ctx.lineTo(sx + 4, 0);
          ctx.lineTo(sx, 3.5);
          ctx.closePath();
          ctx.stroke();
        }
      } else {
        // Concentric sun-arc ticks for Amber 2x boost
        ctx.strokeStyle = 'hsla(46, 98%, 92%, 0.78)';
        ctx.lineWidth = 1.15;
        const count = Math.max(3, Math.floor(len / 18));
        for (let k = 0; k < count; k++) {
          const sx = -len * 0.5 + ((k + 0.5) / count) * len;
          ctx.beginPath();
          ctx.arc(sx, 0, 3.4, 0, TWO_PI);
          ctx.stroke();
        }
      }

      // Twin ornate brass end-posts
      for (let side = -1; side <= 1; side += 2) {
        const px = side * len * 0.5;
        ctx.fillStyle = 'hsl(42, 62%, 52%)';
        ctx.beginPath();
        ctx.arc(px, 0, 6.2, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'hsl(28, 30%, 18%)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = 'hsl(48, 88%, 84%)';
        ctx.beginPath();
        ctx.arc(px - 1.2, -1.2, 1.8, 0, TWO_PI);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function drawBeams(beams) {
    if (!beams || beams.length === 0) return;

    ctx.save();
    for (let i = 0; i < beams.length; i++) {
      const seg = beams[i];
      const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
      if (len < 1) continue;

      const isVeridian = seg.tint === 'veridian';
      const isAmber = seg.tint === 'amber';
      const wScale = isAmber ? 1.18 : 1.0;

      const outerColor = isVeridian
        ? 'hsla(156, 54%, 52%, 0.24)'
        : isAmber
        ? 'hsla(32, 92%, 56%, 0.32)'
        : 'hsla(42, 90%, 62%, 0.25)';
      const midColor = isVeridian
        ? 'hsla(154, 68%, 68%, 0.44)'
        : isAmber
        ? 'hsla(36, 96%, 68%, 0.56)'
        : 'hsla(44, 94%, 74%, 0.46)';
      const coreColor = isVeridian
        ? 'hsla(152, 86%, 90%, 0.86)'
        : isAmber
        ? 'hsla(44, 100%, 92%, 0.92)'
        : 'hsla(48, 98%, 92%, 0.88)';
      const stamp = isVeridian
        ? textures.glowStamps.veridian
        : isAmber
        ? textures.glowStamps.amber
        : textures.glowStamps.gold;

      ctx.lineCap = 'round';

      // Outer feathered shaft matching BEAM_HALF_W = 14
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = BEAM_HALF_W * 2 * wScale;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Inner luminous ribbon
      ctx.strokeStyle = midColor;
      ctx.lineWidth = BEAM_HALF_W * 0.95 * wScale;
      ctx.stroke();

      // Crisp specular solar core
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 3.6 * wScale;
      ctx.stroke();

      // Scrolling sunlit motes racing along the beam vector
      const moteSpacing = 36;
      const count = Math.max(2, Math.floor(len / moteSpacing));
      const dirX = (seg.x2 - seg.x1) / len;
      const dirY = (seg.y2 - seg.y1) / len;
      ctx.fillStyle = coreColor;
      for (let k = 0; k < count; k++) {
        const u = ((k / count) + time * 0.72) % 1;
        const mx = seg.x1 + dirX * len * u;
        const my = seg.y1 + dirY * len * u;
        const alpha = Math.sin(u * Math.PI) * 0.72;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.ellipse(mx, my, isAmber ? 4.4 : 3.2, 1.5, Math.atan2(dirY, dirX), 0, TWO_PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Glint flares at origin bounce & impact points
      drawGlow(ctx, stamp, seg.x1, seg.y1, 20 * wScale, 0.52);
      const impactR =
        seg.hitType === 'bell' || seg.hitType === 'wax_seal'
          ? 34 * wScale
          : seg.hitType === 'mirror'
          ? 24 * wScale
          : 18 * wScale;
      const impactA =
        seg.hitType === 'bell' || seg.hitType === 'wax_seal' ? 0.78 : 0.46;
      drawGlow(ctx, stamp, seg.x2, seg.y2, impactR, impactA);
    }
    ctx.restore();
  }

  // --- Layer 4: 2.5D Extruded Architecture, Shutters & Olive Trunks ---
  function drawArchitecture(level, state) {
    const L = getSunVector(state.sunAngle);

    // 1. Pillars, walls, and Ch. 8 Shattered Gnomon pedestal
    const obstacles = level.obstacles || [];
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.kind === 'gnomon') {
        drawShatteredGnomon(ob, state, L);
        continue;
      }

      const x = ob.x - ob.w * 0.5;
      const y = ob.y - ob.h * 0.5;
      const extrude = Math.min(18, Math.max(10, (ob.height || 88) * 0.16));
      const isWall = ob.kind === 'wall';

      ctx.save();
      // Ground contact ambient occlusion rim
      ctx.fillStyle = 'hsla(28, 28%, 16%, 0.24)';
      ctx.beginPath();
      ctx.roundRect(x - 2.5, y - 1.5, ob.w + 5, ob.h + 5, 4);
      ctx.fill();

      // Vertical masonry front wall connecting footprint base to extruded cornice cap
      const frontShade = L.y > 0 ? 6 : -14;
      ctx.fillStyle = hsla(32, 26, 56 + frontShade, 1);
      ctx.fillRect(x, y + ob.h - extrude, ob.w, extrude);

      // Stone course joint on vertical face
      ctx.strokeStyle = 'hsla(28, 24%, 24%, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + ob.h - extrude * 0.5);
      ctx.lineTo(x + ob.w, y + ob.h - extrude * 0.5);
      ctx.stroke();

      // Sunlit / shaded side bevels
      ctx.fillStyle = L.x < 0 ? 'hsla(42, 46%, 80%, 0.55)' : 'hsla(206, 22%, 34%, 0.35)';
      ctx.fillRect(x, y - extrude, 4, ob.h);
      ctx.fillStyle = L.x > 0 ? 'hsla(42, 46%, 80%, 0.55)' : 'hsla(206, 22%, 34%, 0.35)';
      ctx.fillRect(x + ob.w - 4, y - extrude, 4, ob.h);

      // Top cornice cap (warm terracotta for walls, sunlit travertine/terracotta for pillars)
      const capY = y - extrude;
      if (isWall) {
        const capGrad = ctx.createLinearGradient(x, capY, x + ob.w, capY + ob.h);
        capGrad.addColorStop(0, 'hsl(20, 52%, 58%)');
        capGrad.addColorStop(0.55, 'hsl(18, 48%, 50%)');
        capGrad.addColorStop(1, 'hsl(15, 42%, 40%)');
        ctx.fillStyle = capGrad;
      } else {
        const capGrad = ctx.createLinearGradient(x, capY, x + ob.w, capY + ob.h);
        capGrad.addColorStop(0, 'hsl(42, 48%, 88%)');
        capGrad.addColorStop(0.6, 'hsl(38, 38%, 78%)');
        capGrad.addColorStop(1, 'hsl(34, 30%, 66%)');
        ctx.fillStyle = capGrad;
      }
      ctx.fillRect(x, capY, ob.w, ob.h);

      // Travertine grain overlay on pillar caps
      if (!isWall && travertinePattern) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = travertinePattern;
        ctx.fillRect(x, capY, ob.w, ob.h);
        ctx.globalAlpha = 1;
      }

      // Decorative recessed inner cornice panel
      const inset = isWall ? 5 : 8;
      if (ob.w > inset * 2 + 8 && ob.h > inset * 2 + 6) {
        ctx.strokeStyle = isWall
          ? 'hsla(14, 42%, 28%, 0.45)'
          : 'hsla(32, 26%, 40%, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + inset, capY + inset, ob.w - inset * 2, ob.h - inset * 2);

        if (!isWall) {
          // Subtle terracotta pyramidal obelisk cap inlay
          ctx.fillStyle = 'hsla(18, 48%, 52%, 0.24)';
          ctx.fillRect(x + inset + 3, capY + inset + 3, ob.w - (inset + 3) * 2, ob.h - (inset + 3) * 2);
          ctx.fillStyle = 'hsl(42, 58%, 54%)';
          ctx.beginPath();
          ctx.arc(ob.x, ob.y - extrude, 3.2, 0, TWO_PI);
          ctx.fill();
        } else {
          // Fluted clay roof tiles across terracotta wall eaves
          ctx.strokeStyle = 'hsla(14, 40%, 28%, 0.34)';
          ctx.lineWidth = 1;
          for (let rx = x + 14; rx < x + ob.w - 8; rx += 16) {
            ctx.beginPath();
            ctx.moveTo(rx, capY + 2);
            ctx.lineTo(rx, capY + ob.h - 2);
            ctx.stroke();
          }
        }
      }

      // Crisp directional sunlit top rim & espresso ink outline
      ctx.strokeStyle = 'hsla(46, 72%, 94%, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 1, capY + ob.h - 1);
      ctx.lineTo(x + 1, capY + 1);
      ctx.lineTo(x + ob.w - 1, capY + 1);
      ctx.stroke();

      ctx.strokeStyle = 'hsla(28, 28%, 18%, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, capY, ob.w, ob.h);
      ctx.beginPath();
      ctx.moveTo(x, y + ob.h);
      ctx.lineTo(x + ob.w, y + ob.h);
      ctx.stroke();

      ctx.restore();
    }

    // 2. Pushable Sandstone Shutters on inlaid brass rails
    const interact = state.phase === PHASES.PLAYING ? getInteractTarget(state) : null;
    for (let i = 0; i < state.shutters.length; i++) {
      const s = state.shutters[i];
      const x = s.x - s.w * 0.5;
      const y = s.y - s.h * 0.5;
      const extrude = 11;
      const isTarget = interact && interact.kind === 'shutter' && interact.id === s.id;

      ctx.save();
      if (isTarget) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 5.2);
        ctx.strokeStyle = hsla(42, 76, 62, 0.55 + pulse * 0.35);
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.roundRect(x - 6, y - extrude - 6, s.w + 12, s.h + extrude + 12, 8);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Ground contact AO
      ctx.fillStyle = 'hsla(28, 26%, 16%, 0.25)';
      ctx.beginPath();
      ctx.roundRect(x - 2, y - 1, s.w + 4, s.h + 4, 3);
      ctx.fill();

      // Extruded side body
      ctx.fillStyle = 'hsl(32, 26%, 54%)';
      ctx.fillRect(x, y + s.h - extrude, s.w, extrude);

      // Carved sandstone shutter top face
      const shGrad = ctx.createLinearGradient(x, y - extrude, x, y + s.h - extrude);
      shGrad.addColorStop(0, 'hsl(38, 40%, 82%)');
      shGrad.addColorStop(1, 'hsl(34, 30%, 66%)');
      ctx.fillStyle = shGrad;
      ctx.fillRect(x, y - extrude, s.w, s.h);

      if (travertinePattern) {
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = travertinePattern;
        ctx.fillRect(x, y - extrude, s.w, s.h);
        ctx.globalAlpha = 1;
      }

      // Carved horizontal stone louver grooves
      ctx.strokeStyle = 'hsla(28, 24%, 28%, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 12, s.y - extrude - 3);
      ctx.lineTo(x + s.w - 12, s.y - extrude - 3);
      ctx.moveTo(x + 12, s.y - extrude + 3);
      ctx.lineTo(x + s.w - 12, s.y - extrude + 3);
      ctx.stroke();

      // Raised brass slide-handle studs at each end
      for (let side = -1; side <= 1; side += 2) {
        const hx = s.x + side * (s.w * 0.5 - 12);
        const hy = s.y - extrude;
        ctx.fillStyle = 'hsl(36, 48%, 34%)';
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = 'hsl(42, 68%, 60%)';
        ctx.beginPath();
        ctx.arc(hx - 0.8, hy - 0.8, 3.2, 0, TWO_PI);
        ctx.fill();
      }

      ctx.strokeStyle = 'hsla(28, 28%, 18%, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y - extrude, s.w, s.h);
      ctx.restore();
    }

    // 3. Olive Tree Trunks (canopies float overhead in Layer 5)
    if (level.canopies && level.canopies.length > 0) {
      for (let i = 0; i < level.canopies.length; i++) {
        const c = level.canopies[i];
        ctx.save();
        ctx.fillStyle = 'hsla(28, 26%, 16%, 0.25)';
        ctx.beginPath();
        ctx.ellipse(c.x + 2, c.y + 3, 12, 9, 0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = 'hsl(30, 26%, 30%)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 9.5, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'hsl(28, 24%, 18%)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * Chapter 8 centerpiece: Shattered Bronze Gnomon pedestal + golden harmonic
   * energy arcs bridging locked receiver bells into the re-forging socket.
   */
  function drawShatteredGnomon(ob, state, L) {
    const x = ob.x;
    const y = ob.y;
    const extrude = 14;
    let litCount = 0;
    for (let i = 0; i < state.bells.length; i++) {
      if (state.bells[i].lit) litCount++;
    }

    // Standing golden resonance arcs connecting each locked receiver bell into the center
    for (let i = 0; i < state.bells.length; i++) {
      const b = state.bells[i];
      if (!b.lit) continue;
      ctx.save();
      const pulse = 0.72 + 0.28 * Math.sin(time * 5.6 + i * 2.1);
      ctx.strokeStyle = hsla(42, 90, 62, 0.42 * pulse);
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(x, y - extrude);
      ctx.stroke();

      ctx.strokeStyle = hsla(48, 98, 90, 0.92 * pulse);
      ctx.lineWidth = 3.0;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    // Stepped octagonal travertine & bronze altar base
    ctx.fillStyle = 'hsla(28, 26%, 14%, 0.30)';
    ctx.beginPath();
    ctx.arc(x, y + 3, 40, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = 'hsl(34, 28%, 54%)';
    ctx.beginPath();
    ctx.roundRect(ob.x - ob.w * 0.5, ob.y - ob.h * 0.5, ob.w, ob.h, 8);
    ctx.fill();

    const pedGrad = ctx.createRadialGradient(
      x - 10,
      y - extrude - 10,
      4,
      x,
      y - extrude,
      ob.w * 0.65
    );
    pedGrad.addColorStop(0, 'hsl(40, 38%, 80%)');
    pedGrad.addColorStop(0.65, 'hsl(34, 30%, 64%)');
    pedGrad.addColorStop(1, 'hsl(30, 26%, 46%)');
    ctx.fillStyle = pedGrad;
    ctx.beginPath();
    ctx.roundRect(ob.x - ob.w * 0.5, ob.y - ob.h * 0.5 - extrude, ob.w, ob.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'hsla(28, 28%, 18%, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner inlaid bronze socket ring
    ctx.fillStyle = 'hsl(34, 42%, 28%)';
    ctx.beginPath();
    ctx.arc(x, y - extrude, 21, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = litCount > 0 ? 'hsl(44, 84%, 64%)' : 'hsl(38, 48%, 44%)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Molten golden forge glow rising as receivers lock in (0..3)
    if (litCount > 0) {
      drawGlow(
        ctx,
        textures.glowStamps.gold,
        x,
        y - extrude,
        28 + litCount * 14 + gnomonWeldAnim * 18,
        0.3 + litCount * 0.16 + gnomonWeldAnim * 0.25
      );
    }

    // Broken bronze gnomon stub -> smoothly welds whole when all 3 lock!
    const spireY = y - extrude;
    if (gnomonWeldAnim < 0.99) {
      ctx.strokeStyle = litCount > 0 ? 'hsl(42, 86%, 64%)' : 'hsl(28, 32%, 20%)';
      ctx.lineWidth = 1.6;
      // Jagged cracked fracture lines across the socket
      ctx.beginPath();
      ctx.moveTo(x - 10, spireY - 8);
      ctx.lineTo(x - 2, spireY - 1);
      ctx.lineTo(x + 8, spireY + 7);
      ctx.moveTo(x + 9, spireY - 9);
      ctx.lineTo(x + 1, spireY + 2);
      ctx.lineTo(x - 7, spireY + 10);
      ctx.stroke();
    }

    // Re-forging spire finial rising upward
    const spireH = 14 + gnomonWeldAnim * 24;
    const tipX = x - L.x * spireH * 0.45 * gnomonWeldAnim;
    const tipY = spireY - spireH * 0.85;
    const spireGrad = ctx.createLinearGradient(x - 8, spireY, x + 8, tipY);
    spireGrad.addColorStop(0, 'hsl(36, 48%, 32%)');
    spireGrad.addColorStop(0.55, gnomonWeldAnim > 0.2 ? 'hsl(44, 78%, 62%)' : 'hsl(38, 52%, 44%)');
    spireGrad.addColorStop(1, 'hsl(48, 96%, 86%)');
    ctx.fillStyle = spireGrad;
    ctx.beginPath();
    ctx.moveTo(x - 9, spireY + 6);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(x + 9, spireY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'hsla(28, 28%, 18%, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  // --- Layer 5: Interactive Elements & Living Actors ---
  function drawArchway(level) {
    const ax = level.archway.x;
    const ay = level.archway.y;
    const ang = Math.atan2(ay - CENTER_Y, ax - CENTER_X);

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang + Math.PI * 0.5); // orient doors facing inward toward courtyard center

    const halfW = ARCH_R;
    const openOffset = archOpenAnim * (halfW * 0.84);

    // Warm golden threshold sanctuary glow when archway opens
    if (archOpenAnim > 0.02) {
      drawGlow(
        ctx,
        textures.glowStamps.gold,
        0,
        6,
        ARCH_R * 1.9 * (0.7 + archOpenAnim * 0.45),
        0.52 * archOpenAnim
      );
      ctx.fillStyle = hsla(46, 94, 84, 0.72 * archOpenAnim);
      ctx.beginPath();
      ctx.roundRect(-halfW + 4, -14, (halfW - 4) * 2, 28, 4);
      ctx.fill();

      // Gentle drifting chevron inviting the flock through
      const bob = Math.sin(time * 4.2) * 3.5;
      ctx.strokeStyle = hsla(42, 86, 48, 0.75 * archOpenAnim);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 26 + bob);
      ctx.lineTo(0, 16 + bob);
      ctx.lineTo(10, 26 + bob);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'hsl(28, 24%, 24%)';
      ctx.beginPath();
      ctx.roundRect(-halfW + 4, -14, (halfW - 4) * 2, 28, 4);
      ctx.fill();
    }

    // Twin sliding carved bronze doors (clipped inside doorway frame)
    ctx.save();
    ctx.beginPath();
    ctx.rect(-halfW + 3, -15, (halfW - 3) * 2, 30);
    ctx.clip();

    for (let side = -1; side <= 1; side += 2) {
      const doorW = halfW - 3;
      const dx = side === -1 ? -doorW - openOffset : openOffset;
      const doorGrad = ctx.createLinearGradient(dx, -13, dx + doorW, 13);
      doorGrad.addColorStop(0, 'hsl(38, 48%, 42%)');
      doorGrad.addColorStop(0.5, 'hsl(34, 42%, 34%)');
      doorGrad.addColorStop(1, 'hsl(28, 36%, 24%)');
      ctx.fillStyle = doorGrad;
      ctx.fillRect(dx, -12, doorW, 24);

      // Door bronze rivets & recessed panel
      ctx.strokeStyle = 'hsla(42, 58%, 62%, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(dx + 4, -8, doorW - 8, 16);
      ctx.fillStyle = 'hsl(42, 66%, 56%)';
      ctx.beginPath();
      ctx.arc(side === -1 ? dx + doorW - 6 : dx + 6, 0, 2.6, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Carved flanking limestone arch pillars + terracotta keystone pediment
    for (let side = -1; side <= 1; side += 2) {
      ctx.fillStyle = 'hsl(38, 36%, 76%)';
      ctx.beginPath();
      ctx.roundRect(side * (halfW - 4) - 9, -20, 18, 40, 4);
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 28%, 18%)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Terracotta lintel crown bridging the archway
    const lintelGrad = ctx.createLinearGradient(-halfW - 10, -24, halfW + 10, -10);
    lintelGrad.addColorStop(0, 'hsl(20, 52%, 58%)');
    lintelGrad.addColorStop(0.5, 'hsl(18, 48%, 50%)');
    lintelGrad.addColorStop(1, 'hsl(15, 42%, 40%)');
    ctx.fillStyle = lintelGrad;
    ctx.beginPath();
    ctx.roundRect(-halfW - 10, -23, (halfW + 10) * 2, 13, 3);
    ctx.fill();
    ctx.strokeStyle = 'hsl(28, 28%, 18%)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Keystone medallion
    ctx.fillStyle = archOpenAnim > 0.5 ? 'hsl(44, 86%, 64%)' : 'hsl(38, 40%, 72%)';
    ctx.beginPath();
    ctx.arc(0, -16.5, 5.2, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawWaxSealsAndConduits(state) {
    if (!state.waxSeals || state.waxSeals.length === 0) return;

    // 1. Inlaid brass conduits linking each wax seal to its target bell
    for (let i = 0; i < state.waxSeals.length; i++) {
      const ws = state.waxSeals[i];
      const targetBell = state.bells.find((b) => b.id === ws.unlocksId);
      if (!targetBell) continue;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = ws.melted
        ? hsla(44, 86, 60, 0.85)
        : hsla(14, 48, 42, 0.58);
      ctx.lineWidth = ws.melted ? 3.2 : 2.2;
      ctx.setLineDash(ws.melted ? [] : [5, 5]);
      ctx.beginPath();
      ctx.moveTo(ws.x, ws.y);
      ctx.lineTo(targetBell.x, targetBell.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Wax Seal rosettes
    for (let i = 0; i < state.waxSeals.length; i++) {
      const ws = state.waxSeals[i];
      const flash = waxFlash.get(ws.id) || 0;

      ctx.save();
      ctx.translate(ws.x, ws.y);

      if (ws.melted) {
        // Cooled recessed crimson wax puddle & unlocked gleaming brass latch
        ctx.fillStyle = 'hsla(10, 48%, 34%, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-2, 1, SEAL_R * 0.92, SEAL_R * 0.72, 0.2, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = 'hsl(42, 66%, 58%)';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'hsl(28, 28%, 18%)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        if (flash > 0) {
          drawGlow(ctx, textures.glowStamps.amber, 0, 0, 32 * (1 + (1 - flash) * 0.4), flash * 0.8);
        }
        ctx.restore();
        continue;
      }

      // Base brass collar plinth
      ctx.fillStyle = 'hsla(28, 24%, 16%, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 2, SEAL_R + 4, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = 'hsl(36, 44%, 34%)';
      ctx.beginPath();
      ctx.arc(0, 0, SEAL_R + 2, 0, TWO_PI);
      ctx.fill();

      // Melting glow halo when progress > 0
      if (ws.meltProgress > 0.02) {
        drawGlow(
          ctx,
          textures.glowStamps.crimson,
          0,
          0,
          SEAL_R * 1.9,
          0.25 + ws.meltProgress * 0.45
        );
      }

      // Scalloped crimson sealing wax rosette
      const scale = 1 - ws.meltProgress * 0.16;
      const waxGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, SEAL_R);
      waxGrad.addColorStop(0, 'hsl(12, 68%, 54%)');
      waxGrad.addColorStop(0.7, 'hsl(8, 58%, 40%)');
      waxGrad.addColorStop(1, 'hsl(6, 52%, 28%)');
      ctx.fillStyle = waxGrad;
      ctx.beginPath();
      const lobes = 10;
      for (let l = 0; l <= lobes * 2; l++) {
        const a = (l / (lobes * 2)) * TWO_PI;
        const rad = SEAL_R * scale * (l % 2 === 0 ? 1.0 : 0.88);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (l === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'hsla(28, 30%, 16%, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Stamped wax emblem ring
      ctx.strokeStyle = 'hsla(22, 64%, 72%, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, SEAL_R * 0.56 * scale, 0, TWO_PI);
      ctx.stroke();

      // Radial melt progress arc
      if (ws.meltProgress > 0.01) {
        ctx.strokeStyle = 'hsl(42, 92%, 68%)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, SEAL_R + 5, -Math.PI * 0.5, -Math.PI * 0.5 + TWO_PI * ws.meltProgress);
        ctx.stroke();
      }

      ctx.restore();

      // Carved terracotta sun-hood canopy if beamOnly
      if (ws.beamOnly) {
        drawTerracottaSunHood(ctx, ws.x, ws.y, SEAL_R + 2, state.sunAngle);
      }
    }
  }

  function drawBells(state) {
    for (let i = 0; i < state.bells.length; i++) {
      const b = state.bells[i];
      const sealed = isBellSealed(state, b.id);
      const swingAmt = bellSwing.get(b.id) || 0;
      const sway = swingAmt * Math.sin(time * 22) * 0.14;

      ctx.save();
      ctx.translate(b.x, b.y);

      // Resonance halo when lit or actively charging
      if (b.lit) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 3.4 + i);
        drawGlow(ctx, textures.glowStamps.gold, 0, 0, BELL_R * 2.25 * pulse, 0.58);
      } else if (b.charge > 0.04) {
        drawGlow(ctx, textures.glowStamps.amber, 0, 0, BELL_R * 1.7, 0.25 + b.charge * 0.35);
      }

      // Stepped circular travertine bell plinth
      ctx.fillStyle = 'hsla(28, 24%, 14%, 0.26)';
      ctx.beginPath();
      ctx.arc(0, 2.5, BELL_R + 6, 0, TWO_PI);
      ctx.fill();

      const plinthGrad = ctx.createRadialGradient(-6, -6, 4, 0, 0, BELL_R + 4);
      plinthGrad.addColorStop(0, 'hsl(40, 38%, 82%)');
      plinthGrad.addColorStop(1, 'hsl(34, 28%, 62%)');
      ctx.fillStyle = plinthGrad;
      ctx.beginPath();
      ctx.arc(0, 0, BELL_R + 4, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsla(28, 28%, 18%, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Recessed inlaid harmonic charge gauge track
      ctx.strokeStyle = 'hsla(32, 26%, 28%, 0.42)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, BELL_R - 1, 0, TWO_PI);
      ctx.stroke();

      if (b.charge > 0.01) {
        ctx.strokeStyle = b.lit ? 'hsl(44, 92%, 66%)' : 'hsl(38, 88%, 58%)';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, BELL_R - 1, -Math.PI * 0.5, -Math.PI * 0.5 + TWO_PI * b.charge);
        ctx.stroke();
      }

      // Patinated bronze hanging bell dome
      ctx.save();
      ctx.rotate(sway);
      const bellGrad = ctx.createRadialGradient(-5, -6, 2, 0, 0, BELL_R * 0.72);
      if (b.lit) {
        bellGrad.addColorStop(0, 'hsl(48, 94%, 86%)');
        bellGrad.addColorStop(0.55, 'hsl(42, 74%, 56%)');
        bellGrad.addColorStop(1, 'hsl(34, 54%, 34%)');
      } else {
        bellGrad.addColorStop(0, 'hsl(42, 46%, 56%)');
        bellGrad.addColorStop(0.6, 'hsl(36, 36%, 38%)');
        bellGrad.addColorStop(1, 'hsl(30, 32%, 22%)');
      }
      ctx.fillStyle = bellGrad;
      ctx.beginPath();
      ctx.arc(0, 0, BELL_R * 0.68, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsla(28, 30%, 16%, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Inner crown rim & bronze clapper boss
      ctx.strokeStyle = b.lit ? 'hsla(48, 96%, 92%, 0.75)' : 'hsla(42, 46%, 64%, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, BELL_R * 0.42, 0, TWO_PI);
      ctx.stroke();

      ctx.fillStyle = b.lit ? 'hsl(48, 98%, 92%)' : 'hsl(38, 48%, 50%)';
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      // Crossed brass lock chain & crimson seal if locked by an unmelted Wax Seal
      if (sealed) {
        ctx.strokeStyle = 'hsl(34, 46%, 30%)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-16, -16);
        ctx.lineTo(16, 16);
        ctx.moveTo(16, -16);
        ctx.lineTo(-16, 16);
        ctx.stroke();

        ctx.fillStyle = 'hsl(10, 62%, 44%)';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'hsl(28, 28%, 18%)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.restore();

      // Carved terracotta sun-hood canopy for beamOnly bells
      if (b.beamOnly) {
        drawTerracottaSunHood(ctx, b.x, b.y, BELL_R + 2, state.sunAngle);
      }
    }
  }

  function drawMirrors(state) {
    if (!state.mirrors || state.mirrors.length === 0) return;
    const interact = state.phase === PHASES.PLAYING ? getInteractTarget(state) : null;

    for (let i = 0; i < state.mirrors.length; i++) {
      const m = state.mirrors[i];
      const pulse = mirrorPulse.get(m.id) || 0;
      const isTarget = interact && interact.kind === 'mirror' && interact.id === m.id;

      ctx.save();
      ctx.translate(m.x, m.y);

      // Subtle pulsing brass ring on active Space interact target
      if (isTarget) {
        const beat = 0.5 + 0.5 * Math.sin(time * 5.2);
        ctx.strokeStyle = hsla(42, 82, 64, 0.52 + beat * 0.36);
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, MIRROR_HALF_LEN + 11, 0, TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Stepped circular bronze turntable base
      ctx.fillStyle = 'hsla(28, 26%, 14%, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 2, 22, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = 'hsl(35, 36%, 36%)';
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsla(28, 30%, 16%, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 16 subtle detent angle ticks matching 22.5 deg snap increment
      ctx.strokeStyle = 'hsla(44, 68%, 74%, 0.45)';
      ctx.lineWidth = 1.0;
      for (let t = 0; t < 16; t++) {
        const a = (t / 16) * TWO_PI;
        const r0 = t % 4 === 0 ? 12.5 : 14.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.stroke();
      }

      if (pulse > 0) {
        drawGlow(ctx, textures.glowStamps.gold, 0, 0, 28 + (1 - pulse) * 14, pulse * 0.6);
      }

      // Rotate mirror frame so local +X points along mirror normal n
      ctx.rotate(m.angle);
      const scaleBump = 1 + pulse * 0.1;
      ctx.scale(scaleBump, scaleBump);

      // Matte dark-bronze rear backing bar (colorblind-safe front/back contrast)
      ctx.fillStyle = 'hsl(30, 32%, 24%)';
      ctx.beginPath();
      ctx.roundRect(-7, -MIRROR_HALF_LEN - 2, 7, (MIRROR_HALF_LEN + 2) * 2, 3);
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 30%, 14%)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Polished brushed-brass side bracket rim
      ctx.fillStyle = 'hsl(42, 62%, 52%)';
      ctx.beginPath();
      ctx.roundRect(-1.5, -MIRROR_HALF_LEN, 4.5, MIRROR_HALF_LEN * 2, 2);
      ctx.fill();

      // Bright silvered specular glass face pointing along +X normal
      const glassGrad = ctx.createLinearGradient(0, -MIRROR_HALF_LEN, 0, MIRROR_HALF_LEN);
      glassGrad.addColorStop(0, 'hsl(198, 42%, 86%)');
      glassGrad.addColorStop(0.5, 'hsl(48, 92%, 96%)');
      glassGrad.addColorStop(1, 'hsl(198, 38%, 78%)');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.roundRect(1.5, -MIRROR_HALF_LEN + 2, 4.2, (MIRROR_HALF_LEN - 2) * 2, 2);
      ctx.fill();

      // Crisp normal chevron tick pointing outward along reflective face
      ctx.strokeStyle = 'hsla(46, 96%, 92%, 0.88)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -5);
      ctx.lineTo(13.5, 0);
      ctx.lineTo(8, 5);
      ctx.stroke();

      // Central brass pivot rivet
      ctx.fillStyle = 'hsl(42, 72%, 62%)';
      ctx.beginPath();
      ctx.arc(-1.5, 0, 4.0, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 30%, 16%)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawAutomatons(state) {
    if (!state.automatons || state.automatons.length === 0) return;

    for (let i = 0; i < state.automatons.length; i++) {
      const a = state.automatons[i];
      const r = a.r || AUTOMATON_R;
      const bob = Math.sin(time * 7.2 + i * 2.1) * 1.4;
      const gearRot = (a.distance || 0) * 0.045;

      ctx.save();
      ctx.translate(a.x, a.y);

      // Ground contact shadow
      ctx.fillStyle = 'hsla(28, 28%, 14%, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 3, r + 3, r + 1.5, 0, 0, TWO_PI);
      ctx.fill();

      // Subtle rotating toothed bronze gear rim beneath dome
      ctx.save();
      ctx.rotate(gearRot);
      ctx.fillStyle = 'hsl(34, 42%, 30%)';
      const teeth = 12;
      ctx.beginPath();
      for (let t = 0; t < teeth * 2; t++) {
        const ang = (t / (teeth * 2)) * TWO_PI;
        const rad = t % 2 === 0 ? r + 2.5 : r - 1.5;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 30%, 14%)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      // Domed brushed-brass clockwork carapace
      ctx.translate(0, bob - 3);
      const domeGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.36, 2, 0, 0, r);
      domeGrad.addColorStop(0, 'hsl(46, 78%, 78%)');
      domeGrad.addColorStop(0.5, 'hsl(42, 62%, 52%)');
      domeGrad.addColorStop(1, 'hsl(32, 46%, 28%)');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 30%, 16%)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Riveted meridian bronze seams
      ctx.strokeStyle = 'hsla(30, 36%, 22%, 0.42)';
      ctx.lineWidth = 1.1;
      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * TWO_PI + a.angle;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ka) * 6, Math.sin(ka) * 6);
        ctx.lineTo(Math.cos(ka) * (r - 2), Math.sin(ka) * (r - 2));
        ctx.stroke();
      }

      // Directional sun-crest finial & warm amber lantern eye-slit
      ctx.rotate(a.angle || 0);
      ctx.fillStyle = 'hsl(42, 86%, 68%)';
      ctx.beginPath();
      ctx.moveTo(r * 0.42, -5.5);
      ctx.lineTo(r * 0.88, 0);
      ctx.lineTo(r * 0.42, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 30%, 16%)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Central spire cap rivet
      ctx.fillStyle = 'hsl(46, 90%, 84%)';
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 30%, 16%)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawChimeBeacon(state) {
    const cx = state.chime.x;
    const cy = state.chime.y;
    const burstAmt = state.burstTimer > 0 ? Math.min(1, state.burstTimer / 0.85) : 0;

    // Delicate dotted path indicator toward pointer target flagstone
    if (state.chimeTarget && state.phase === PHASES.PLAYING) {
      ctx.save();
      ctx.strokeStyle = 'hsla(42, 68%, 52%, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(state.chimeTarget.x, state.chimeTarget.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const pip = 0.7 + 0.3 * Math.sin(time * 6);
      ctx.strokeStyle = hsla(42, 74, 58, 0.65 * pip);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(state.chimeTarget.x, state.chimeTarget.y, 7.5 * pip, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);

    // Warm golden beacon aura
    drawGlow(
      ctx,
      textures.glowStamps.gold,
      0,
      0,
      CHIME_R * (2.4 + burstAmt * 1.4),
      0.42 + burstAmt * 0.34
    );

    // Subtle ground contact ring
    ctx.strokeStyle = hsla(42, 72, 62, 0.38 + burstAmt * 0.45);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, CHIME_R + 5 + Math.sin(time * 3.2) * 1.6, 0, TWO_PI);
    ctx.stroke();

    // Rotating fine compass tick halo
    ctx.save();
    ctx.rotate(time * 0.65);
    ctx.strokeStyle = 'hsla(44, 78%, 78%, 0.68)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TWO_PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (CHIME_R - 1), Math.sin(a) * (CHIME_R - 1));
      ctx.lineTo(Math.cos(a) * (CHIME_R + 3.5), Math.sin(a) * (CHIME_R + 3.5));
      ctx.stroke();
    }
    ctx.restore();

    // Handheld brass compass lantern rim
    const rimGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, CHIME_R * 0.85);
    rimGrad.addColorStop(0, 'hsl(46, 86%, 82%)');
    rimGrad.addColorStop(0.65, 'hsl(42, 66%, 52%)');
    rimGrad.addColorStop(1, 'hsl(34, 52%, 30%)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, CHIME_R * 0.78, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = 'hsl(28, 30%, 16%)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Luminous ivory-gold tallow jewel core
    ctx.fillStyle = 'hsl(48, 98%, 94%)';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2 + burstAmt * 1.4, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }

  function drawMoths(state) {
    for (let i = 0; i < state.moths.length; i++) {
      const m = state.moths[i];

      // Subtle ascending translucent shimmer for recently rescued moths
      if (m.rescued) {
        const ghost = rescuedGhost.get(m.id);
        if (ghost) {
          const t = ghost.life / 0.95;
          ctx.save();
          ctx.translate(ghost.x, ghost.y - t * 28);
          ctx.globalAlpha = (1 - t) * 0.85;
          drawGlow(ctx, textures.glowStamps.ivory, 0, 0, 26, 0.7);
          ctx.fillStyle = 'hsl(46, 94%, 94%)';
          ctx.beginPath();
          ctx.ellipse(-6, 0, 8, 4.5, -0.3, 0, TWO_PI);
          ctx.ellipse(6, 0, 8, 4.5, 0.3, 0, TWO_PI);
          ctx.fill();
          ctx.restore();
        }
        continue;
      }

      // Faint cooling ash ring for scorched moths
      if (!m.alive) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = 'hsl(20, 24%, 34%)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(m.x, m.y, MOTH_R + 2, 0, TWO_PI);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const heat = Math.max(0, Math.min(1, m.heat || 0));
      const nervous = !m.inShade || heat > 0.3 || (m.guardrailTimer || 0) > 0;
      const flapHz = nervous ? 10.5 + heat * 3.5 : 4.2 + (state.burstTimer > 0 ? 4.5 : 0);
      const wingScale = 0.42 + 0.58 * Math.abs(Math.sin(time * flapHz * TWO_PI * 0.5 + i * 1.4));
      const shiverX = nervous ? Math.sin(time * 54 + i * 3.1) * (1.2 + heat * 1.8) : 0;
      const shiverY = nervous ? Math.cos(time * 49 + i * 2.2) * (0.9 + heat * 1.4) : Math.sin(time * 3.2 + i * 2.1) * 1.8;
      const heading =
        Math.hypot(m.vx || 0, m.vy || 0) > 12
          ? Math.atan2(m.vy, m.vx) + Math.PI * 0.5
          : Math.atan2(state.chime.y - m.y, state.chime.x - m.x) + Math.PI * 0.5;

      ctx.save();
      ctx.translate(m.x + shiverX, m.y + shiverY);

      // Soft radial glow stamp core (cool veridian sheen when healing, ivory-gold when cool, amber when heating!)
      const glowStamp = m.cooling
        ? textures.glowStamps.veridian
        : heat > 0.45
        ? textures.glowStamps.copper
        : textures.glowStamps.ivory;
      drawGlow(ctx, glowStamp, 0, 0, 22 + heat * 8, m.cooling ? 0.56 : 0.48 + heat * 0.2);

      // Tiny cooling Veridian halo ring
      if (m.cooling) {
        ctx.strokeStyle = hsla(156, 62, 68, 0.65);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, MOTH_R + 7 + Math.sin(time * 5 + i) * 1.4, 0, TWO_PI);
        ctx.stroke();
      }

      // Draw expressive Noctiluca paper wings & delicate ink veins
      ctx.save();
      ctx.rotate(heading);

      const wingHue = 45 - heat * 24;
      const wingSat = 78 + heat * 14;
      const wingLit = 94 - heat * 32;
      const wingFill = m.cooling
        ? 'hsl(154, 62%, 90%)'
        : hsla(wingHue, wingSat, wingLit, 0.96);

      for (let side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.scale(side * wingScale, 1);

        // Forewing (graceful sweeping paper crescent)
        ctx.fillStyle = wingFill;
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.bezierCurveTo(9, -11, 17, -6, 15, 2);
        ctx.bezierCurveTo(13, 6, 6, 4, 0, 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'hsla(28, 28%, 18%, 0.68)';
        ctx.lineWidth = 1.05;
        ctx.stroke();

        // Delicate espresso-ink wing vein
        ctx.strokeStyle = 'hsla(28, 26%, 24%, 0.4)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(2, -1);
        ctx.quadraticCurveTo(8, -4, 13, -1);
        ctx.stroke();

        // Hindwing (smaller scalloped teardrop)
        ctx.fillStyle = wingFill;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.bezierCurveTo(7, 3, 11, 10, 6, 12);
        ctx.bezierCurveTo(2, 13, 1, 7, 0, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'hsla(28, 28%, 18%, 0.58)';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        ctx.restore();
      }

      // Warm tallow lantern thorax core
      ctx.fillStyle = heat > 0.6 ? 'hsl(18, 92%, 58%)' : 'hsl(36, 90%, 64%)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 2.9, 5.2, 0, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsl(28, 28%, 18%)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Tiny curled antennae
      ctx.strokeStyle = 'hsl(28, 26%, 20%)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-1.2, -3.5);
      ctx.quadraticCurveTo(-4, -8, -5.5, -6.5);
      ctx.moveTo(1.2, -3.5);
      ctx.quadraticCurveTo(4, -8, 5.5, -6.5);
      ctx.stroke();

      ctx.restore();

      // Crisp diegetic Sun-Heat arc wrapping cleanly around the moth (heat > 0.08)
      if (heat > 0.08) {
        const arcR = MOTH_R + 9;
        ctx.strokeStyle = 'hsla(28, 26%, 16%, 0.35)';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, 0, TWO_PI);
        ctx.stroke();

        ctx.strokeStyle =
          heat > 0.65
            ? 'hsl(14, 88%, 54%)'
            : heat > 0.35
            ? 'hsl(28, 92%, 56%)'
            : 'hsl(40, 92%, 62%)';
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, arcR, -Math.PI * 0.5, -Math.PI * 0.5 + TWO_PI * heat);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawOliveCanopies(level, state) {
    if (!level.canopies || level.canopies.length === 0) return;
    const L = getSunVector(state.sunAngle);

    for (let i = 0; i < level.canopies.length; i++) {
      const c = level.canopies[i];
      const swayX = Math.sin(time * 1.15 + i * 1.7) * 2.4;
      const swayY = Math.cos(time * 0.92 + i * 2.3) * 1.6;
      const cx = c.x + swayX;
      const cy = c.y + swayY;

      // Slight translucency if a living moth shelters beneath so flock stays readable!
      let mothUnder = false;
      for (let mi = 0; mi < state.moths.length; mi++) {
        const m = state.moths[mi];
        if (m.alive && !m.rescued && Math.hypot(m.x - c.x, m.y - c.y) <= c.r + 6) {
          mothUnder = true;
          break;
        }
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = mothUnder ? 0.72 : 0.94;

      // Underside dark shaded olive cluster lobes
      const lobes = 9;
      ctx.fillStyle = 'hsl(92, 24%, 24%)';
      ctx.beginPath();
      for (let l = 0; l < lobes; l++) {
        const a = (l / lobes) * TWO_PI + 0.15;
        const lr = c.r * (0.44 + (l % 2) * 0.08);
        const dist = c.r * 0.52;
        ctx.moveTo(Math.cos(a) * dist + lr, Math.sin(a) * dist);
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, lr, 0, TWO_PI);
      }
      ctx.arc(0, 0, c.r * 0.62, 0, TWO_PI);
      ctx.fill();

      // Main mid-tone Mediterranean olive crown
      ctx.fillStyle = 'hsl(86, 22%, 38%)';
      ctx.beginPath();
      for (let l = 0; l < lobes; l++) {
        const a = (l / lobes) * TWO_PI;
        const lr = c.r * (0.40 + (l % 3) * 0.05);
        const dist = c.r * 0.44;
        const ox = Math.cos(a) * dist + L.x * 3;
        const oy = Math.sin(a) * dist + L.y * 3 - 2;
        ctx.moveTo(ox + lr, oy);
        ctx.arc(ox, oy, lr, 0, TWO_PI);
      }
      ctx.arc(L.x * 3, L.y * 3 - 2, c.r * 0.56, 0, TWO_PI);
      ctx.fill();

      // Sunlit silver-olive leaf highlights biased toward sunAngle
      ctx.fillStyle = 'hsl(82, 26%, 50%)';
      for (let l = 0; l < 5; l++) {
        const a = state.sunAngle + (l - 2) * 0.52;
        const dist = c.r * (0.28 + (l % 2) * 0.16);
        const lr = c.r * (0.24 - (l % 2) * 0.04);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist - 2, lr, 0, TWO_PI);
        ctx.fill();
      }

      // Delicate pale silver-sage leaf flecks
      ctx.fillStyle = 'hsla(78, 34%, 74%, 0.45)';
      for (let f = 0; f < 10; f++) {
        const a = (f / 10) * TWO_PI + 0.4;
        const dist = c.r * (0.2 + (f % 3) * 0.18);
        ctx.save();
        ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist - 2);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.8, 2.0, 0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  // --- Layer 6: Brushed-Brass Horizon Ring & Tactile Sun Medallion Handle ---
  function drawHorizonRing(state) {
    // Blit cached brushed-brass dial bezel
    ctx.drawImage(textures.ringCanvas, 0, 0);

    const midR = (RING_INNER_R + RING_OUTER_R) * 0.5;
    const sunAngle = state.sunAngle;
    const sx = CENTER_X + Math.cos(sunAngle) * midR;
    const sy = CENTER_Y + Math.sin(sunAngle) * midR;

    ctx.save();
    // Subtle warm sunlit sheen arc hugging the brass ring near current sunAngle
    ctx.strokeStyle = 'hsla(46, 94%, 84%, 0.48)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, midR, sunAngle - 0.34, sunAngle + 0.34);
    ctx.stroke();

    // Soft radial glow around the Sun Medallion handle
    drawGlow(ctx, textures.glowStamps.gold, sx, sy, 46 + sunHandleGlow * 12, 0.58 + sunHandleGlow * 0.25);

    // Ch. 1 zero-text diegetic onboarding hint: curved drag-me arc arrows beside handle
    if (
      state.chapterIndex === 0 &&
      state.phase === PHASES.PLAYING &&
      (state.onboardingSunDelta || 0) < 0.35
    ) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 4.0);
      ctx.strokeStyle = hsla(46, 96, 88, 0.55 + pulse * 0.38);
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';

      // Twin curved arc arrows flanking the sun medallion
      for (let dir = -1; dir <= 1; dir += 2) {
        const aStart = sunAngle + dir * 0.14;
        const aEnd = sunAngle + dir * (0.28 + pulse * 0.04);
        ctx.beginPath();
        ctx.arc(CENTER_X, CENTER_Y, midR, Math.min(aStart, aEnd), Math.max(aStart, aEnd));
        ctx.stroke();

        // Crisp arrowhead pointing along tangent
        const ex = CENTER_X + Math.cos(aEnd) * midR;
        const ey = CENTER_Y + Math.sin(aEnd) * midR;
        const tang = aEnd + dir * Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(tang - 0.55) * 9, ey - Math.sin(tang - 0.55) * 9);
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(tang + 0.55) * 9, ey - Math.sin(tang + 0.55) * 9);
        ctx.stroke();
      }
    }

    // Ornate draggable Sun Medallion Handle perched on midR
    ctx.translate(sx, sy);
    ctx.rotate(sunAngle);

    // Subtle inward pointer ray triangle aimed directly at courtyard center
    ctx.fillStyle = 'hsl(44, 92%, 72%)';
    ctx.beginPath();
    ctx.moveTo(-24, -7);
    ctx.lineTo(-37, 0);
    ctx.lineTo(-24, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'hsl(28, 30%, 16%)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Scalloped radiating sun rays bezel
    const rayGrad = ctx.createRadialGradient(-4, -4, 4, 0, 0, 27);
    rayGrad.addColorStop(0, 'hsl(48, 96%, 88%)');
    rayGrad.addColorStop(0.55, 'hsl(42, 74%, 56%)');
    rayGrad.addColorStop(1, 'hsl(34, 52%, 34%)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    const rays = 12;
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * TWO_PI;
      const rad = i % 2 === 0 ? 27 : 20;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'hsl(28, 30%, 16%)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Luminous ivory solar jewel core
    const coreGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 14);
    coreGrad.addColorStop(0, 'hsl(50, 100%, 98%)');
    coreGrad.addColorStop(0.65, 'hsl(44, 94%, 76%)');
    coreGrad.addColorStop(1, 'hsl(36, 86%, 54%)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = 'hsla(32, 42%, 26%, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  // --- Layer 7: Ch. 8 Solar Flare Telegraph, Vignette & Paper Grain ---
  function drawSolarFlareOverlay(state) {
    if (!state.flareWarning && !state.flareActive && flareFlashAlpha <= 0.01) return;

    ctx.save();
    if (state.flareWarning) {
      const progress = Math.max(
        0,
        Math.min(1, 1 - state.flareTimer / FLARE_WARNING_DURATION)
      );
      const ringR = RING_OUTER_R - (RING_OUTER_R - COURTYARD_R) * progress;
      const pulse = 0.5 + 0.5 * Math.sin(time * 12);

      // Contracting etched copper-amber warning ring around the Horizon Ring
      ctx.strokeStyle = hsla(18, 86, 56, 0.45 + pulse * 0.45);
      ctx.lineWidth = 4.5;
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.arc(CENTER_X, CENTER_Y, ringR, 0, TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warm pulsing halo along outer courtyard parapet
      ctx.strokeStyle = hsla(22, 82, 58, 0.16 + progress * 0.24);
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(CENTER_X, CENTER_Y, COURTYARD_R - 8, 0, TWO_PI);
      ctx.stroke();
    }

    if (state.flareActive || flareFlashAlpha > 0.01) {
      const intensity = state.flareActive ? 0.22 + 0.08 * Math.sin(time * 18) : flareFlashAlpha * 0.24;
      // Subtle copper-gold light wash keeping cool dark safe shadows crisp & legible
      ctx.fillStyle = hsla(26, 90, 62, intensity);
      ctx.beginPath();
      ctx.arc(CENTER_X, CENTER_Y, COURTYARD_R, 0, TWO_PI);
      ctx.fill();

      ctx.strokeStyle = hsla(22, 92, 60, Math.min(0.85, intensity * 2.4));
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(CENTER_X, CENTER_Y, COURTYARD_R - 3, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPostProcessOverlay() {
    camera.applyScreenTransform(ctx);
    const cssW = camera.state.cssW;
    const cssH = camera.state.cssH;

    // Gentle celebration light pulse on bell_lit / archway_open / victory
    if (screenGlow > 0.01) {
      ctx.save();
      ctx.globalAlpha = screenGlow * 0.14;
      ctx.fillStyle = 'hsl(46, 96%, 84%)';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.restore();
    }

    // Cached coastal sepia radial vignette
    const vig = textures.getVignette(cssW, cssH, camera.state.dpr);
    ctx.drawImage(vig, 0, 0, cssW, cssH);

    // Fine cotton-rag paper grain overlay (alpha ~0.045) unifying the whole print
    if (paperPattern) {
      ctx.save();
      ctx.globalAlpha = 0.045;
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.restore();
    }
  }

  function render(state, alpha, dt, events) {
    if (!state) return;
    void alpha;
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 1 / 60;

    // Detect chapter switch or instant restart (`tick` rewound) to cleanly reset visuals
    if (state.chapterIndex !== lastChapterIndex || state.tick < lastTick) {
      lastChapterIndex = state.chapterIndex;
      resetVisualCaches();
    }
    lastTick = state.tick;

    // Process semantic events & advance visual timers/particles
    handleEvents(events);
    updateVisualTimers(safeDt, state);
    particles.update(safeDt, state);

    const level = getLevel(state.chapterIndex);
    const primitives =
      state.lastPrimitives || getShadowPrimitives(level, state, state.sunAngle);
    const beams = state.lastBeams || [];

    // Ensure backing store matches viewport cleanly if resize wasn't called yet
    if (canvas.width === 0 || canvas.height === 0) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        resize(rect.width, rect.height, window.devicePixelRatio || 1);
      } else {
        resize(1280, 720, 1);
      }
    }

    // Layer 0: Coastal Aegean sea horizon & atmospheric wash (or transparent clear for Phaser)
    if (transparentBackdrop) {
      camera.applyScreenTransform(ctx);
      ctx.clearRect(0, 0, camera.state.cssW, camera.state.cssH);
    } else {
      drawCoastalBackdrop(level, state);
    }

    // Enter uniform world space (1000x1000) with trauma shake
    camera.applyWorldTransform(ctx);

    // Layer 1: Baked static courtyard floor + live animated cistern water
    const floorCanvas = textures.getOrBakeFloor(level);
    ctx.drawImage(floorCanvas, 0, 0);
    drawCisterns(level, state, beams);

    // Layer 2: Unified overlap-free union shadows + woodcut stipple engraving
    drawUnionShadows(level, primitives, state);

    // Layer 3: Tinted conservatory glass zones & sunlit directional mirror beams
    drawGlassZonesAndPanes(level, state, primitives);
    drawBeams(beams);

    // Layer 4: 2.5D extruded architecture, shutters, glass frames & olive trunks
    drawGlassFrames(level);
    drawArchitecture(level, state);

    // Layer 5: Interactive elements & living actors + overhead swaying olive canopies
    drawArchway(level);
    drawWaxSealsAndConduits(state);
    drawBells(state);
    drawMirrors(state);
    drawAutomatons(state);
    particles.drawRipples(ctx);
    drawChimeBeacon(state);
    drawMoths(state);
    drawOliveCanopies(level, state);

    // Layer 6: Brushed-brass Horizon Ring & Sun Medallion Handle
    drawHorizonRing(state);

    // Layer 7: Ch. 8 Solar Flare telegraph, pooled particles, vignette & paper grain
    drawSolarFlareOverlay(state);
    particles.drawParticles(ctx, textures.glowStamps, primitives);
    if (!transparentBackdrop) {
      drawPostProcessOverlay();
    }
  }

  return {
    resize,
    screenToWorld,
    getRingMetrics,
    render,
  };
}
