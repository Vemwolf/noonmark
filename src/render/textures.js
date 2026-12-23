/**
 * Deterministic offscreen procedural texture caches for NOONMARK:
 * - Seamless travertine limestone grain (256x256)
 * - Diagonal woodcut/halftone shadow engraving stipple (128x128)
 * - Fine cotton-rag paper/parchment grain (128x128)
 * - Brushed brass micro-texture (128x128)
 * - Pre-rendered radial soft glow stamps (replaces slow ctx.shadowBlur!)
 * - Baked per-chapter ashlar courtyard floor (1000x1000, zero square graph grid)
 * - Baked brushed-brass Horizon Ring bezel & engraved cardinal dial (1000x1000)
 * - Viewport-sized coastal vignette overlay (rebuilt only on resize)
 */
import {
  CENTER_X,
  CENTER_Y,
  COURTYARD_R,
  DEG_TO_RAD,
  RING_INNER_R,
  RING_OUTER_R,
  TWO_PI,
  WORLD_H,
  WORLD_W,
} from '../sim/constants.js';

const FONT_DISPLAY =
  '"Iowan Old Style", "Palatino Linotype", "Bitstream Charter", "Liberation Serif", Georgia, serif';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makeRng(seed) {
  let s = seed | 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

/**
 * Generates a tileable 256x256 warm Roman travertine limestone texture
 * with subtle horizontal strata, speckles, and tiny fossil pores.
 */
function buildTravertineTile() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = makeRng(104729);

  ctx.clearRect(0, 0, size, size);

  // Subtle horizontal sedimentary mineral strata (seamless wrap)
  for (let i = 0; i < 42; i++) {
    const y = rand() * size;
    const h = 1.5 + rand() * 5.5;
    const light = rand() > 0.45;
    const a = 0.025 + rand() * 0.04;
    ctx.fillStyle = light
      ? `hsla(44, 48%, 94%, ${a})`
      : `hsla(32, 26%, 48%, ${a})`;
    ctx.fillRect(0, y, size, h);
    if (y + h > size) {
      ctx.fillRect(0, y - size, size, h);
    }
  }

  // Soft cloudy mineral blotches (wrapped edges)
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 24;
    const light = rand() > 0.5;
    const color = light ? 'hsla(45, 50%, 95%, 0.055)' : 'hsla(33, 28%, 46%, 0.048)';
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'hsla(40, 30%, 70%, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, TWO_PI);
        ctx.fill();
      }
    }
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.45 + rand() * 1.15;
    const roll = rand();
    if (roll < 0.55) {
      ctx.fillStyle = `hsla(32, 24%, 40%, ${0.04 + rand() * 0.075})`;
    } else {
      ctx.fillStyle = `hsla(45, 55%, 96%, ${0.05 + rand() * 0.08})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  // Tiny authentic travertine fossil pores (dark pit + crisp lower rim highlight)
  for (let i = 0; i < 85; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.6 + rand() * 4.4;
    const h = 0.7 + rand() * 1.4;
    ctx.fillStyle = `hsla(30, 22%, 34%, ${0.07 + rand() * 0.07})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, (rand() - 0.5) * 0.2, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = 'hsla(46, 60%, 96%, 0.08)';
    ctx.fillRect(x - w * 0.35, y + h * 0.4, w * 0.7, 0.7);
  }

  return c;
}

/**
 * Diagonal woodcut / etching stipple mask (128x128 seamless) composited
 * strictly inside cast shadows via source-atop for rich printmaking feel
 * and 100% colorblind-safe shade readability.
 */
function buildWoodcutStippleTile() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = makeRng(22901);

  ctx.clearRect(0, 0, size, size);

  // Primary diagonal copperplate hatch strokes (45 deg)
  const step = 8;
  ctx.lineWidth = 0.9;
  for (let offset = -size; offset < size * 2; offset += step) {
    ctx.strokeStyle = 'hsla(210, 32%, 10%, 0.145)';
    ctx.beginPath();
    // Subtle segmented hand-engraved feel
    let t = 0;
    while (t < size) {
      const seg = 14 + rand() * 24;
      const gap = 2 + rand() * 4;
      const x1 = offset + t;
      const y1 = t;
      const x2 = offset + t + seg;
      const y2 = t + seg;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      t += seg + gap;
    }
    ctx.stroke();

    // Very delicate highlight counter-line alongside for intaglio texture
    ctx.strokeStyle = 'hsla(204, 30%, 72%, 0.045)';
    ctx.beginPath();
    ctx.moveTo(offset + 1.5, 0);
    ctx.lineTo(offset + size + 1.5, size);
    ctx.stroke();
  }

  // Secondary sparse cross-hatch accents
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = 'hsla(210, 30%, 8%, 0.06)';
  for (let offset = -size; offset < size * 2; offset += 24) {
    ctx.beginPath();
    ctx.moveTo(offset, size);
    ctx.lineTo(offset + size, 0);
    ctx.stroke();
  }

  // Fine staggered halftone stipple dots
  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.45 + rand() * 0.7;
    ctx.fillStyle =
      rand() > 0.25
        ? 'hsla(208, 30%, 8%, 0.12)'
        : 'hsla(202, 28%, 82%, 0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  return c;
}

/**
 * Fine cotton-rag paper/parchment grain (128x128 tile) overlaid very softly
 * across the entire frame to bind sea, stone, shadows, and brass together.
 */
function buildPaperGrainTile() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = makeRng(88123);

  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const dark = rand() > 0.48;
    ctx.fillStyle = dark
      ? `hsla(30, 26%, 22%, ${0.05 + rand() * 0.08})`
      : `hsla(44, 52%, 96%, ${0.05 + rand() * 0.08})`;
    ctx.fillRect(x, y, 1, 1);
  }

  // Subtle short paper fibers
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI;
    const len = 3 + rand() * 8;
    ctx.strokeStyle =
      rand() > 0.5
        ? 'hsla(32, 28%, 34%, 0.06)'
        : 'hsla(44, 48%, 95%, 0.07)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  return c;
}

/**
 * Brushed brass directional micro-sheen tile (128x128).
 */
function buildBrushedBrassTile() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = makeRng(55109);

  for (let y = 0; y < size; y++) {
    const v = rand();
    ctx.fillStyle =
      v > 0.5
        ? `hsla(48, 82%, 88%, ${(v - 0.5) * 0.14})`
        : `hsla(32, 46%, 22%, ${(0.5 - v) * 0.14})`;
    ctx.fillRect(0, y, size, 1);
  }
  return c;
}

/**
 * Pre-renders a smooth 128x128 radial glow stamp sprite.
 */
function buildGlowStamp(innerColor, midColor, outerColor) {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(0.68, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function parseHsl(str, fallback) {
  const m = String(str || '').match(/hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/i);
  if (!m) return fallback;
  return { h: parseFloat(m[1]), s: parseFloat(m[2]), l: parseFloat(m[3]) };
}

function hslStr(h, s, l, a = 1) {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s));
  const ll = Math.max(0, Math.min(100, l));
  return a < 1
    ? `hsla(${hh.toFixed(1)}, ${ss.toFixed(1)}%, ${ll.toFixed(1)}%, ${a.toFixed(3)})`
    : `hsl(${hh.toFixed(1)}, ${ss.toFixed(1)}%, ${ll.toFixed(1)}%)`;
}

/**
 * Draws a single curved hand-jittered ashlar limestone slab inside a concentric ring.
 */
function traceAshlarSlab(ctx, rIn, rOut, a0, a1, jIn0, jIn1, jOut0, jOut1) {
  const midA = (a0 + a1) * 0.5;
  const gapR = 1.6;
  const r0 = rIn + gapR * 0.5;
  const r1 = rOut - gapR * 0.5;
  const angGap = Math.min(0.012, 1.35 / Math.max(24, (r0 + r1) * 0.5));
  const s0 = a0 + angGap * 0.5;
  const s1 = a1 - angGap * 0.5;
  if (s1 <= s0 || r1 <= r0) return false;

  const p0x = CENTER_X + Math.cos(s0) * (r0 + jIn0);
  const p0y = CENTER_Y + Math.sin(s0) * (r0 + jIn0);
  const p1x = CENTER_X + Math.cos(midA) * (r0 + (jIn0 + jIn1) * 0.5 + (jIn1 - jIn0) * 0.25);
  const p1y = CENTER_Y + Math.sin(midA) * (r0 + (jIn0 + jIn1) * 0.5 + (jIn1 - jIn0) * 0.25);
  const p2x = CENTER_X + Math.cos(s1) * (r0 + jIn1);
  const p2y = CENTER_Y + Math.sin(s1) * (r0 + jIn1);

  const p3x = CENTER_X + Math.cos(s1) * (r1 + jOut1);
  const p3y = CENTER_Y + Math.sin(s1) * (r1 + jOut1);
  const p4x = CENTER_X + Math.cos(midA) * (r1 + (jOut0 + jOut1) * 0.5 - (jOut1 - jOut0) * 0.2);
  const p4y = CENTER_Y + Math.sin(midA) * (r1 + (jOut0 + jOut1) * 0.5 - (jOut1 - jOut0) * 0.2);
  const p5x = CENTER_X + Math.cos(s0) * (r1 + jOut0);
  const p5y = CENTER_Y + Math.sin(s0) * (r1 + jOut0);

  ctx.beginPath();
  ctx.moveTo(p0x, p0y);
  ctx.quadraticCurveTo(p1x, p1y, p2x, p2y);
  ctx.lineTo(p3x, p3y);
  ctx.quadraticCurveTo(p4x, p4y, p5x, p5y);
  ctx.closePath();
  return true;
}

/**
 * Draws inlaid architectural floor tracks, shutter rails, conduits, and cistern beds.
 */
function bakeFloorDetails(ctx, level) {
  // 1. Inlaid brass automaton rail tracks
  if (level.automatons && level.automatons.length > 0) {
    for (let i = 0; i < level.automatons.length; i++) {
      const a = level.automatons[i];
      const pts = a.track;
      if (!pts || pts.length < 2) continue;

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Dark recessed stone groove
      ctx.strokeStyle = 'hsla(30, 22%, 28%, 0.42)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
      if (a.loop) ctx.closePath();
      ctx.stroke();

      // Lighter cut stone track bed
      ctx.strokeStyle = 'hsla(35, 22%, 56%, 0.58)';
      ctx.lineWidth = 10;
      ctx.stroke();

      // Subtle cross-tie brass sleepers along each segment
      const segCount = a.loop ? pts.length : pts.length - 1;
      ctx.strokeStyle = 'hsla(34, 34%, 34%, 0.55)';
      ctx.lineWidth = 1.6;
      for (let s = 0; s < segCount; s++) {
        const p0 = pts[s];
        const p1 = pts[(s + 1) % pts.length];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const nx = -dy / len;
        const ny = dx / len;
        const step = 18;
        for (let d = 9; d < len - 6; d += step) {
          const tx = p0.x + (dx / len) * d;
          const ty = p0.y + (dy / len) * d;
          ctx.beginPath();
          ctx.moveTo(tx - nx * 5.2, ty - ny * 5.2);
          ctx.lineTo(tx + nx * 5.2, ty + ny * 5.2);
          ctx.stroke();
        }
      }

      // Twin inlaid brushed brass rail lines
      for (let rail = -1; rail <= 1; rail += 2) {
        ctx.strokeStyle = rail === -1 ? 'hsla(42, 62%, 54%, 0.88)' : 'hsla(36, 48%, 36%, 0.85)';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        for (let s = 0; s < segCount; s++) {
          const p0 = pts[s];
          const p1 = pts[(s + 1) % pts.length];
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const len = Math.hypot(dx, dy) || 1;
          const offX = (-dy / len) * 3.4 * rail;
          const offY = (dx / len) * 3.4 * rail;
          ctx.moveTo(p0.x + offX, p0.y + offY);
          ctx.lineTo(p1.x + offX, p1.y + offY);
        }
        ctx.stroke();
      }

      // Waypoint brass corner/end bumpers
      for (let j = 0; j < pts.length; j++) {
        ctx.fillStyle = 'hsl(36, 44%, 32%)';
        ctx.beginPath();
        ctx.arc(pts[j].x, pts[j].y, 6.2, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = 'hsl(42, 66%, 58%)';
        ctx.beginPath();
        ctx.arc(pts[j].x, pts[j].y, 3.6, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 2. Inlaid sandstone shutter sliding rails
  if (level.shutters && level.shutters.length > 0) {
    for (let i = 0; i < level.shutters.length; i++) {
      const s = level.shutters[i];
      ctx.save();
      ctx.lineCap = 'round';
      // Recessed trench
      ctx.strokeStyle = 'hsla(30, 22%, 26%, 0.45)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(s.ax, s.ay);
      ctx.lineTo(s.bx, s.by);
      ctx.stroke();

      // Inner brushed brass guide bar
      ctx.strokeStyle = 'hsla(40, 56%, 50%, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(s.ax, s.ay);
      ctx.lineTo(s.bx, s.by);
      ctx.stroke();

      // Endpoint detent sockets A and B
      const ends = [
        { x: s.ax, y: s.ay },
        { x: s.bx, y: s.by },
      ];
      for (let e = 0; e < ends.length; e++) {
        ctx.fillStyle = 'hsl(32, 32%, 34%)';
        ctx.beginPath();
        ctx.arc(ends[e].x, ends[e].y, 6.5, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'hsl(42, 64%, 58%)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 3. Recessed cistern water basin coping stone (water drawn live per frame)
  if (level.cisterns && level.cisterns.length > 0) {
    for (let i = 0; i < level.cisterns.length; i++) {
      const w = level.cisterns[i];
      const x = w.x - w.w * 0.5;
      const y = w.y - w.h * 0.5;
      const lip = 11;

      ctx.save();
      // Subtle ambient outer base shadow around coping stone
      ctx.fillStyle = 'hsla(30, 24%, 24%, 0.16)';
      ctx.beginPath();
      ctx.roundRect(x - lip - 2, y - lip + 2, w.w + lip * 2 + 4, w.h + lip * 2 + 4, 8);
      ctx.fill();

      // Outer carved travertine coping apron
      const copingGrad = ctx.createLinearGradient(x - lip, y - lip, x + w.w + lip, y + w.h + lip);
      copingGrad.addColorStop(0, 'hsl(42, 42%, 88%)');
      copingGrad.addColorStop(0.5, 'hsl(38, 32%, 78%)');
      copingGrad.addColorStop(1, 'hsl(34, 26%, 68%)');
      ctx.fillStyle = copingGrad;
      ctx.beginPath();
      ctx.roundRect(x - lip, y - lip, w.w + lip * 2, w.h + lip * 2, 7);
      ctx.fill();

      ctx.strokeStyle = 'hsla(30, 22%, 34%, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Coping block seam joints
      ctx.strokeStyle = 'hsla(30, 20%, 38%, 0.35)';
      ctx.lineWidth = 1;
      for (let bx = x + 28; bx < x + w.w - 10; bx += 36) {
        ctx.beginPath();
        ctx.moveTo(bx, y - lip);
        ctx.lineTo(bx, y);
        ctx.moveTo(bx, y + w.h);
        ctx.lineTo(bx, y + w.h + lip);
        ctx.stroke();
      }
      for (let by = y + 26; by < y + w.h - 10; by += 34) {
        ctx.beginPath();
        ctx.moveTo(x - lip, by);
        ctx.lineTo(x, by);
        ctx.moveTo(x + w.w, by);
        ctx.lineTo(x + w.w + lip, by);
        ctx.stroke();
      }

      // Recessed inner basin base
      ctx.fillStyle = 'hsl(196, 36%, 34%)';
      ctx.fillRect(x, y, w.w, w.h);
      ctx.restore();
    }
  }
}

/**
 * Bakes the entire static courtyard floor once per chapter load.
 */
function buildChapterFloorCanvas(level, travertineTile, paintedTravertineImg = null) {
  const c = makeCanvas(WORLD_W, WORLD_H);
  const ctx = c.getContext('2d');
  const rand = makeRng(hashString(level.id + ':' + level.title));

  const floorHsl = parseHsl(level.palette.floor, { h: 40, s: 44, l: 83 });
  const altHsl = parseHsl(level.palette.floorAlt, { h: 37, s: 36, l: 76 });

  ctx.clearRect(0, 0, WORLD_W, WORLD_H);

  // Outer trench shadow rim beneath the brushed-brass Horizon Ring (r = 370..396)
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, RING_INNER_R + 4, 0, TWO_PI);
  const trenchGrad = ctx.createRadialGradient(
    CENTER_X,
    CENTER_Y,
    COURTYARD_R - 4,
    CENTER_X,
    CENTER_Y,
    RING_INNER_R + 4
  );
  trenchGrad.addColorStop(0, hslStr(floorHsl.h - 4, floorHsl.s - 10, floorHsl.l - 28));
  trenchGrad.addColorStop(0.45, hslStr(30, 22, 30));
  trenchGrad.addColorStop(1, hslStr(28, 22, 20));
  ctx.fillStyle = trenchGrad;
  ctx.fill();
  ctx.restore();

  // Clip strictly to playable circular courtyard
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, COURTYARD_R, 0, TWO_PI);
  ctx.clip();

  // Recessed warm mortar bed underneath ashlar slabs
  ctx.fillStyle = hslStr(33, 22, Math.max(44, floorHsl.l - 24));
  ctx.fillRect(CENTER_X - COURTYARD_R, CENTER_Y - COURTYARD_R, COURTYARD_R * 2, COURTYARD_R * 2);

  // Concentric hand-jittered staggered ashlar courtyard flagstones (NEVER a square graph grid!)
  const ringRadii = [0, 38, 76, 118, 160, 204, 248, 294, 336, 370];
  for (let ri = 0; ri < ringRadii.length - 1; ri++) {
    const rIn = ringRadii[ri];
    const rOut = ringRadii[ri + 1];

    if (ri === 0) {
      // Carved central octagonal sundial medallion slab
      const grad = ctx.createRadialGradient(
        CENTER_X - 8,
        CENTER_Y - 10,
        4,
        CENTER_X,
        CENTER_Y,
        rOut
      );
      grad.addColorStop(0, hslStr(floorHsl.h + 2, floorHsl.s + 2, floorHsl.l + 4));
      grad.addColorStop(1, hslStr(altHsl.h, altHsl.s - 2, altHsl.l - 1));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(CENTER_X, CENTER_Y, rOut - 1.2, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'hsla(32, 24%, 40%, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      continue;
    }

    const midR = (rIn + rOut) * 0.5;
    const approxSlabArc = ri < 3 ? 52 : 58;
    const count = Math.max(8, Math.round((TWO_PI * midR) / approxSlabArc));
    const phaseOffset = (ri % 2 === 0 ? 0.5 : 0.17) * (TWO_PI / count);

    for (let si = 0; si < count; si++) {
      const a0 = phaseOffset + (si / count) * TWO_PI;
      const a1 = phaseOffset + ((si + 1) / count) * TWO_PI;
      const jIn0 = (rand() - 0.5) * 2.2;
      const jIn1 = (rand() - 0.5) * 2.2;
      const jOut0 = (rand() - 0.5) * 2.4;
      const jOut1 = (rand() - 0.5) * 2.4;

      if (!traceAshlarSlab(ctx, rIn, rOut, a0, a1, jIn0, jIn1, jOut0, jOut1)) continue;

      // Subtle warm per-stone value shift & radial edge darkening toward parapet
      const edgeT = midR / COURTYARD_R;
      const blendAlt = rand() * 0.85;
      const h = floorHsl.h * (1 - blendAlt) + altHsl.h * blendAlt + (rand() - 0.5) * 4;
      const s = floorHsl.s * (1 - blendAlt) + altHsl.s * blendAlt + (rand() - 0.5) * 5;
      const l =
        floorHsl.l * (1 - blendAlt) +
        altHsl.l * blendAlt +
        (rand() - 0.5) * 5.2 -
        edgeT * 3.8;

      ctx.fillStyle = hslStr(h, s, l);
      ctx.fill();

      // Subtle sunlit bevel on NW side, shaded crease on SE side
      ctx.strokeStyle = 'hsla(46, 56%, 94%, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.strokeStyle = hslStr(31, 22, Math.max(36, l - 24), 0.34);
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  // Overlay seamless travertine mineral grain across the entire stone court
  const travPat = ctx.createPattern(travertineTile, 'repeat');
  if (travPat) {
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = travPat;
    ctx.fillRect(CENTER_X - COURTYARD_R, CENTER_Y - COURTYARD_R, COURTYARD_R * 2, COURTYARD_R * 2);
    ctx.globalAlpha = 1;
  }

  // Optional painted gouache travertine glaze (multiply blend) when decoded
  if (paintedTravertineImg && paintedTravertineImg.complete && paintedTravertineImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(
      paintedTravertineImg,
      CENTER_X - COURTYARD_R,
      CENTER_Y - COURTYARD_R,
      COURTYARD_R * 2,
      COURTYARD_R * 2
    );
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  // Soft radial sunlit dome shading across the courtyard floor
  const courtLight = ctx.createRadialGradient(
    CENTER_X - 40,
    CENTER_Y - 50,
    30,
    CENTER_X,
    CENTER_Y,
    COURTYARD_R
  );
  courtLight.addColorStop(0, 'hsla(46, 62%, 96%, 0.14)');
  courtLight.addColorStop(0.68, 'hsla(40, 30%, 60%, 0)');
  courtLight.addColorStop(1, 'hsla(28, 28%, 24%, 0.18)');
  ctx.fillStyle = courtLight;
  ctx.fillRect(CENTER_X - COURTYARD_R, CENTER_Y - COURTYARD_R, COURTYARD_R * 2, COURTYARD_R * 2);

  // Subtle carved astronomical sundial inlay (compass rosette, hour arcs, faint Roman numerals)
  ctx.save();
  ctx.strokeStyle = 'hsla(34, 34%, 34%, 0.20)';
  ctx.lineWidth = 1.15;

  // Fine concentric solstice arcs
  const dialRings = [42, 118, 204, 294, 336];
  for (let i = 0; i < dialRings.length; i++) {
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, dialRings[i], 0, TWO_PI);
    ctx.stroke();
  }

  // Subtle inlaid brass ring at mid-courtyard
  ctx.strokeStyle = 'hsla(40, 52%, 44%, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 204, 0, TWO_PI);
  ctx.stroke();

  // 8-point carved compass star centerpiece
  ctx.strokeStyle = 'hsla(34, 32%, 34%, 0.22)';
  ctx.fillStyle = 'hsla(40, 52%, 46%, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TWO_PI - Math.PI * 0.5;
    const rad = i % 2 === 0 ? 34 : 12;
    const px = CENTER_X + Math.cos(a) * rad;
    const py = CENTER_Y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle cardinal & ordinal etched dial spokes
  ctx.strokeStyle = 'hsla(34, 30%, 34%, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TWO_PI;
    const r0 = i % 3 === 0 ? 44 : 294;
    const r1 = 336;
    ctx.beginPath();
    ctx.moveTo(CENTER_X + Math.cos(a) * r0, CENTER_Y + Math.sin(a) * r0);
    ctx.lineTo(CENTER_X + Math.cos(a) * r1, CENTER_Y + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Faint incised Roman numerals around the outer solstice band
  const romans = ['III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II'];
  ctx.font = `600 13px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'hsla(30, 26%, 28%, 0.24)';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TWO_PI;
    const rx = CENTER_X + Math.cos(a) * 315;
    const ry = CENTER_Y + Math.sin(a) * 315;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a + Math.PI * 0.5);
    ctx.fillText(romans[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // Inlaid tracks, shutter rails, and cistern stone coping
  bakeFloorDetails(ctx, level);

  // Scalloped outer courtyard parapet coping wall ring (r = 358..370)
  ctx.save();
  ctx.strokeStyle = hslStr(floorHsl.h - 2, floorHsl.s - 6, floorHsl.l + 4, 0.72);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, COURTYARD_R - 5, 0, TWO_PI);
  ctx.stroke();

  // Parapet stone joints every 15 degrees
  ctx.strokeStyle = 'hsla(30, 22%, 34%, 0.34)';
  ctx.lineWidth = 1.1;
  for (let deg = 0; deg < 360; deg += 15) {
    const a = deg * DEG_TO_RAD;
    ctx.beginPath();
    ctx.moveTo(CENTER_X + Math.cos(a) * (COURTYARD_R - 11), CENTER_Y + Math.sin(a) * (COURTYARD_R - 11));
    ctx.lineTo(CENTER_X + Math.cos(a) * COURTYARD_R, CENTER_Y + Math.sin(a) * COURTYARD_R);
    ctx.stroke();
  }

  // Crisp inner rim edge shadow where courtyard meets parapet
  ctx.strokeStyle = 'hsla(28, 24%, 22%, 0.38)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, COURTYARD_R - 1, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end courtyard clip

  // Subtle decorative sunlit travertine coping lip sitting cleanly around r = 370
  ctx.save();
  ctx.strokeStyle = 'hsla(44, 52%, 88%, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, COURTYARD_R + 1, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();

  return c;
}

/**
 * Bakes the stationary machined brushed-brass Horizon Ring (RING_INNER_R..RING_OUTER_R)
 * with radial metallic sheen, degree ticks, 8 mounting clasps, and serif cardinal glyphs.
 */
function buildHorizonRingCanvas(brushedTile) {
  const c = makeCanvas(WORLD_W, WORLD_H);
  const ctx = c.getContext('2d');
  const midR = (RING_INNER_R + RING_OUTER_R) * 0.5;
  const ringW = RING_OUTER_R - RING_INNER_R;

  ctx.clearRect(0, 0, WORLD_W, WORLD_H);

  // Outer coastal drop shadow under the elevated brass dial
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER_X + 3, CENTER_Y + 6, RING_OUTER_R + 6, 0, TWO_PI);
  ctx.arc(CENTER_X + 3, CENTER_Y + 6, RING_INNER_R - 4, 0, TWO_PI, true);
  ctx.fillStyle = 'hsla(204, 30%, 16%, 0.32)';
  ctx.fill('evenodd');
  ctx.restore();

  // Main brushed brass annulus body
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, RING_OUTER_R, 0, TWO_PI);
  ctx.arc(CENTER_X, CENTER_Y, RING_INNER_R, 0, TWO_PI, true);
  ctx.clip('evenodd');

  // Linear metallic directional sheen (sunlit NW brass -> warm aged SE bronze)
  const brassGrad = ctx.createLinearGradient(
    CENTER_X - RING_OUTER_R,
    CENTER_Y - RING_OUTER_R,
    CENTER_X + RING_OUTER_R,
    CENTER_Y + RING_OUTER_R
  );
  brassGrad.addColorStop(0, 'hsl(44, 68%, 68%)');
  brassGrad.addColorStop(0.28, 'hsl(42, 62%, 54%)');
  brassGrad.addColorStop(0.54, 'hsl(39, 54%, 44%)');
  brassGrad.addColorStop(0.78, 'hsl(42, 60%, 52%)');
  brassGrad.addColorStop(1, 'hsl(34, 46%, 32%)');
  ctx.fillStyle = brassGrad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle concentric lathe brushing hairlines
  const brushedPat = ctx.createPattern(brushedTile, 'repeat');
  if (brushedPat) {
    ctx.globalAlpha = 0.48;
    ctx.fillStyle = brushedPat;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.globalAlpha = 1;
  }

  // Concentric lathe sheen rings
  for (let r = RING_INNER_R + 5; r < RING_OUTER_R - 4; r += 3.5) {
    const bright = Math.sin(r * 0.55) > 0;
    ctx.strokeStyle = bright
      ? 'hsla(48, 84%, 92%, 0.14)'
      : 'hsla(30, 46%, 20%, 0.12)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, r, 0, TWO_PI);
    ctx.stroke();
  }

  // Subtle recessed engraved track channel running through midR
  ctx.strokeStyle = 'hsla(32, 42%, 24%, 0.34)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, midR, 0, TWO_PI);
  ctx.stroke();
  ctx.strokeStyle = 'hsla(45, 72%, 78%, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, midR + 5.5, 0, TWO_PI);
  ctx.stroke();

  // Outer stepped bronze bevel & inner chamfer highlight
  ctx.strokeStyle = 'hsla(46, 78%, 88%, 0.58)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, RING_OUTER_R - 2.5, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = 'hsla(30, 48%, 22%, 0.58)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, RING_INNER_R + 2, 0, TWO_PI);
  ctx.stroke();

  // Precision degree engraving ticks (7.5 / 15 / 45 deg)
  for (let i = 0; i < 48; i++) {
    const deg = i * 7.5;
    const rad = deg * DEG_TO_RAD;
    const isCardinal = i % 12 === 0;
    const isOrdinal = i % 6 === 0;
    const isMedium = i % 2 === 0;

    if (isCardinal) continue; // space reserved for N E S W glyphs

    const tickLen = isOrdinal ? 14 : isMedium ? 9 : 5.5;
    const r0 = RING_INNER_R + 5;
    const r1 = r0 + tickLen;

    ctx.strokeStyle = isOrdinal
      ? 'hsla(28, 30%, 16%, 0.85)'
      : 'hsla(28, 28%, 18%, 0.52)';
    ctx.lineWidth = isOrdinal ? 2.1 : isMedium ? 1.3 : 0.9;
    ctx.beginPath();
    ctx.moveTo(CENTER_X + Math.cos(rad) * r0, CENTER_Y + Math.sin(rad) * r0);
    ctx.lineTo(CENTER_X + Math.cos(rad) * r1, CENTER_Y + Math.sin(rad) * r1);
    ctx.stroke();

    // Small outer counter-tick on ordinals
    if (isOrdinal) {
      const or0 = RING_OUTER_R - 13;
      const or1 = RING_OUTER_R - 5;
      ctx.beginPath();
      ctx.moveTo(CENTER_X + Math.cos(rad) * or0, CENTER_Y + Math.sin(rad) * or0);
      ctx.lineTo(CENTER_X + Math.cos(rad) * or1, CENTER_Y + Math.sin(rad) * or1);
      ctx.stroke();

      // Engraved diamond marker at NE / SE / SW / NW
      const dx = CENTER_X + Math.cos(rad) * midR;
      const dy = CENTER_Y + Math.sin(rad) * midR;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rad + Math.PI * 0.25);
      ctx.fillStyle = 'hsl(28, 28%, 18%)';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
  }

  // Engraved serif cardinal glyphs (N, E, S, W)
  const cardinals = [
    { label: 'E', ang: 0 },
    { label: 'S', ang: Math.PI * 0.5 },
    { label: 'W', ang: Math.PI },
    { label: 'N', ang: Math.PI * 1.5 },
  ];
  ctx.font = `700 22px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < cardinals.length; i++) {
    const { label, ang } = cardinals[i];
    const gx = CENTER_X + Math.cos(ang) * midR;
    const gy = CENTER_Y + Math.sin(ang) * midR;
    ctx.save();
    ctx.translate(gx, gy);
    // Subtle recessed highlight emboss beneath letterpress glyph
    ctx.fillStyle = 'hsla(48, 86%, 90%, 0.45)';
    ctx.fillText(label, 0.8, 1.0);
    ctx.fillStyle = 'hsl(28, 28%, 16%)';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  ctx.restore(); // end annulus clip

  // Crisp outer & inner espresso hairline borders
  ctx.save();
  ctx.strokeStyle = 'hsla(28, 32%, 18%, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, RING_OUTER_R, 0, TWO_PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, RING_INNER_R, 0, TWO_PI);
  ctx.stroke();

  // 8 riveted brass mounting clasps anchoring the outer ring
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TWO_PI + Math.PI / 8;
    const px = CENTER_X + Math.cos(ang) * (RING_OUTER_R + 1.5);
    const py = CENTER_Y + Math.sin(ang) * (RING_OUTER_R + 1.5);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = 'hsl(35, 44%, 34%)';
    ctx.beginPath();
    ctx.roundRect(-6, -9, 12, 18, 3);
    ctx.fill();
    ctx.strokeStyle = 'hsla(28, 30%, 16%, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'hsl(44, 72%, 68%)';
    ctx.beginPath();
    ctx.arc(1, 0, 2.8, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  // Tiny decorative ring thickness reference check (unused linter safe)
  void ringW;
  ctx.restore();

  return c;
}

/**
 * Builds the viewport-sized soft warm-sepia coastal vignette overlay.
 */
function buildVignetteCanvas(cssW, cssH, dpr) {
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const cx = w * 0.5;
  const cy = h * 0.5;
  const innerR = Math.min(w, h) * 0.34;
  const outerR = Math.hypot(w, h) * 0.56;

  const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.68, 'hsla(28, 24%, 18%, 0.08)');
  grad.addColorStop(1, 'hsla(26, 28%, 14%, 0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  return c;
}

export function createTextureCache(paintedTravertineImg = null) {
  const travertineTile = buildTravertineTile();
  const stippleTile = buildWoodcutStippleTile();
  const paperTile = buildPaperGrainTile();
  const brushedTile = buildBrushedBrassTile();
  const ringCanvas = buildHorizonRingCanvas(brushedTile);

  const glowStamps = {
    gold: buildGlowStamp(
      'hsla(48, 100%, 92%, 0.92)',
      'hsla(42, 92%, 68%, 0.42)',
      'hsla(38, 86%, 56%, 0.09)'
    ),
    amber: buildGlowStamp(
      'hsla(40, 100%, 90%, 0.92)',
      'hsla(34, 92%, 60%, 0.46)',
      'hsla(28, 84%, 50%, 0.10)'
    ),
    veridian: buildGlowStamp(
      'hsla(156, 76%, 86%, 0.88)',
      'hsla(156, 52%, 52%, 0.40)',
      'hsla(158, 42%, 40%, 0.08)'
    ),
    ivory: buildGlowStamp(
      'hsla(46, 96%, 96%, 0.95)',
      'hsla(40, 88%, 74%, 0.45)',
      'hsla(36, 80%, 60%, 0.08)'
    ),
    copper: buildGlowStamp(
      'hsla(28, 96%, 78%, 0.92)',
      'hsla(18, 84%, 54%, 0.46)',
      'hsla(14, 72%, 42%, 0.10)'
    ),
    crimson: buildGlowStamp(
      'hsla(18, 90%, 74%, 0.85)',
      'hsla(8, 70%, 48%, 0.38)',
      'hsla(6, 58%, 36%, 0.08)'
    ),
  };

  let cachedFloorKey = '';
  let cachedFloorCanvas = null;
  let cachedVignetteKey = '';
  let cachedVignetteCanvas = null;

  function getOrBakeFloor(level) {
    const travertineReady = Boolean(
      paintedTravertineImg &&
        paintedTravertineImg.complete &&
        paintedTravertineImg.naturalWidth > 0
    );
    const key = `${level.id}|${level.palette.floor}|${level.palette.floorAlt}|${travertineReady ? 1 : 0}`;
    if (key !== cachedFloorKey || !cachedFloorCanvas) {
      cachedFloorCanvas = buildChapterFloorCanvas(level, travertineTile, paintedTravertineImg);
      cachedFloorKey = key;
    }
    return cachedFloorCanvas;
  }

  function getVignette(cssW, cssH, dpr) {
    const key = `${Math.round(cssW)}x${Math.round(cssH)}@${dpr.toFixed(2)}`;
    if (key !== cachedVignetteKey || !cachedVignetteCanvas) {
      cachedVignetteCanvas = buildVignetteCanvas(cssW, cssH, dpr);
      cachedVignetteKey = key;
    }
    return cachedVignetteCanvas;
  }

  return {
    travertineTile,
    stippleTile,
    paperTile,
    brushedTile,
    ringCanvas,
    glowStamps,
    getOrBakeFloor,
    getVignette,
  };
}
