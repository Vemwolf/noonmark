/**
 * Unified analytical geometry, shadow projection, glass zone math, and
 * 2D mirror ray-casting for NOONMARK: The Sundial Courtyard.
 *
 * CRITICAL CONTRACT: Both collision queries (`isPointInShade`) and the
 * renderer's overlap-free shadow pass consume the exact same output of
 * `getShadowPrimitives(level, dynamicState, sunAngle)`.
 */
import {
  BEAM_BELL_HIT_R,
  BEAM_MAX_BOUNCES,
  BEAM_MAX_GLASS_PASSES,
  BEAM_SEAL_HIT_R,
  BEAM_SELF_EPS,
  CENTER_X,
  CENTER_Y,
  COURTYARD_R,
  DEG_TO_RAD,
  GLASS_CAST_BASE_LEN,
  GLASS_FOOTPRINT_HALF_W,
  MIRROR_BOUNCE_DOT_MIN,
  MIRROR_DIRECT_DOT_MIN,
  MIRROR_HALF_LEN,
  TWO_PI,
} from './constants.js';

export function normalizeAngle(rad) {
  let a = rad % TWO_PI;
  if (a < 0) a += TWO_PI;
  if (a >= TWO_PI) a = 0;
  return a === 0 ? 0 : a;
}

export function shortestAngleDiff(from, to) {
  let d = (to - from) % TWO_PI;
  if (d > Math.PI) d -= TWO_PI;
  if (d <= -Math.PI) d += TWO_PI;
  return d;
}

export function getSunVector(sunAngle) {
  return { x: Math.cos(sunAngle), y: Math.sin(sunAngle) };
}

export function getShadowScale(elevationDeg) {
  return 1 / Math.tan(elevationDeg * DEG_TO_RAD);
}

export function getShutterCenter(shutterDef, pos) {
  const t = Math.max(0, Math.min(1, pos));
  return {
    x: shutterDef.ax + (shutterDef.bx - shutterDef.ax) * t,
    y: shutterDef.ay + (shutterDef.by - shutterDef.ay) * t,
  };
}

export function getTrackLength(track, loop) {
  if (!track || track.length < 2) return 0;
  let total = 0;
  const count = loop ? track.length : track.length - 1;
  for (let i = 0; i < count; i++) {
    const a = track[i];
    const b = track[(i + 1) % track.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

export function sampleTrack(track, loop, rawDist) {
  if (!track || track.length === 0) return { x: CENTER_X, y: CENTER_Y, angle: 0 };
  if (track.length === 1) return { x: track[0].x, y: track[0].y, angle: 0 };

  const total = getTrackLength(track, loop);
  if (total <= 1e-6) return { x: track[0].x, y: track[0].y, angle: 0 };

  let d;
  let reversed = false;
  if (loop) {
    d = ((rawDist % total) + total) % total;
  } else {
    const cycle = total * 2;
    const phase = ((rawDist % cycle) + cycle) % cycle;
    if (phase <= total) {
      d = phase;
    } else {
      d = cycle - phase;
      reversed = true;
    }
  }

  const count = loop ? track.length : track.length - 1;
  let acc = 0;
  for (let i = 0; i < count; i++) {
    const a = track[i];
    const b = track[(i + 1) % track.length];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= acc + segLen || i === count - 1) {
      const localT = segLen > 1e-6 ? Math.max(0, Math.min(1, (d - acc) / segLen)) : 0;
      const dx = reversed ? a.x - b.x : b.x - a.x;
      const dy = reversed ? a.y - b.y : b.y - a.y;
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
        angle: Math.atan2(dy, dx),
      };
    }
    acc += segLen;
  }
  return { x: track[0].x, y: track[0].y, angle: 0 };
}

/**
 * Returns active opaque rectangular obstacles (pillars, walls, and shutters at
 * their current interpolated positions).
 */
export function getSolidRects(level, dynamicState) {
  const rects = [];
  if (level.obstacles) {
    for (let i = 0; i < level.obstacles.length; i++) {
      rects.push(level.obstacles[i]);
    }
  }
  if (level.shutters && dynamicState && dynamicState.shutters) {
    for (let i = 0; i < level.shutters.length; i++) {
      const def = level.shutters[i];
      const st = dynamicState.shutters[i];
      const center = getShutterCenter(def, st ? st.pos : def.startPos || 0);
      rects.push({
        id: def.id,
        kind: 'shutter',
        x: center.x,
        y: center.y,
        w: def.w,
        h: def.h,
        height: def.height,
      });
    }
  }
  return rects;
}

function getRectCorners(rect) {
  const hw = rect.w * 0.5;
  const hh = rect.h * 0.5;
  // Clockwise in screen space (+y downward)
  return [
    { x: rect.x - hw, y: rect.y - hh }, // TL
    { x: rect.x + hw, y: rect.y - hh }, // TR
    { x: rect.x + hw, y: rect.y + hh }, // BR
    { x: rect.x - hw, y: rect.y + hh }, // BL
  ];
}

/**
 * Computes the single authoritative set of shadow primitives for a frame.
 * Used identically by `isPointInShade` and the offscreen union `shadowCanvas`.
 */
export function getShadowPrimitives(level, dynamicState, sunAngle) {
  const L = getSunVector(sunAngle);
  const sScale = getShadowScale(level.elevationDeg);
  const polygons = [];
  const circles = [];
  const capsules = [];

  // 1. Extruded rectangular obstacles (pillars, walls, shutters)
  const rects = getSolidRects(level, dynamicState);
  for (let i = 0; i < rects.length; i++) {
    const rect = rects[i];
    const corners = getRectCorners(rect);
    polygons.push(corners);

    const castLen = rect.height * sScale;
    const sx = -L.x * castLen;
    const sy = -L.y * castLen;

    for (let e = 0; e < 4; e++) {
      const a = corners[e];
      const b = corners[(e + 1) % 4];
      // Outward normal in screen space (+y down) for CW winding
      const nx = b.y - a.y;
      const ny = -(b.x - a.x);
      if (nx * L.x + ny * L.y <= 1e-6) {
        polygons.push([
          { x: a.x, y: a.y },
          { x: b.x, y: b.y },
          { x: b.x + sx, y: b.y + sy },
          { x: a.x + sx, y: a.y + sy },
        ]);
      }
    }
  }

  // 2. Olive canopies (elevated circles casting smooth stadium shadows)
  if (level.canopies) {
    for (let i = 0; i < level.canopies.length; i++) {
      const c = level.canopies[i];
      const castLen = c.height * sScale;
      const cx2 = c.x - L.x * castLen;
      const cy2 = c.y - L.y * castLen;
      circles.push({ x: cx2, y: cy2, r: c.r });
      capsules.push({ ax: c.x, ay: c.y, bx: cx2, by: cy2, r: c.r });
    }
  }

  // 3. Patrolling brass automatons (moving stadium shadow bridges)
  if (level.automatons && dynamicState && dynamicState.automatons) {
    for (let i = 0; i < level.automatons.length; i++) {
      const def = level.automatons[i];
      const st = dynamicState.automatons[i];
      const ax = st ? st.x : def.track[0].x;
      const ay = st ? st.y : def.track[0].y;
      const castLen = def.height * sScale;
      const bx = ax - L.x * castLen;
      const by = ay - L.y * castLen;
      circles.push({ x: bx, y: by, r: def.r });
      capsules.push({ ax, ay, bx, by, r: def.r });
    }
  }

  return { polygons, circles, capsules };
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-12) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  return Math.hypot(px - cx, py - cy);
}

export function pointInPolygon(px, py, poly) {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    // Boundary inclusion prevents cracks between adjacent quads
    if (distToSegment(px, py, xi, yi, xj, yj) <= 1e-5) {
      return true;
    }

    const intersect =
      (yi > py) !== (yj > py) &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInShade(px, py, primitives) {
  const { polygons, circles, capsules } = primitives;
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const dx = px - c.x;
    const dy = py - c.y;
    if (dx * dx + dy * dy <= c.r * c.r) return true;
  }
  for (let i = 0; i < capsules.length; i++) {
    const cap = capsules[i];
    if (distToSegment(px, py, cap.ax, cap.ay, cap.bx, cap.by) <= cap.r) {
      return true;
    }
  }
  for (let i = 0; i < polygons.length; i++) {
    if (pointInPolygon(px, py, polygons[i])) return true;
  }
  return false;
}

function isGlassPaneSunlit(pane, primitives) {
  const samples = [0.2, 0.5, 0.8];
  for (let i = 0; i < samples.length; i++) {
    const t = samples[i];
    const sx = pane.x1 + (pane.x2 - pane.x1) * t;
    const sy = pane.y1 + (pane.y2 - pane.y1) * t;
    if (!isPointInShade(sx, sy, primitives)) return true;
  }
  return false;
}

function getGlassTrapezoid(pane, L, sScale) {
  const castLen = GLASS_CAST_BASE_LEN * sScale;
  const sx = -L.x * castLen;
  const sy = -L.y * castLen;
  return [
    { x: pane.x1, y: pane.y1 },
    { x: pane.x2, y: pane.y2 },
    { x: pane.x2 + sx, y: pane.y2 + sy },
    { x: pane.x1 + sx, y: pane.y1 + sy },
  ];
}

/**
 * Returns active tinted conservatory glass zones for both sim queries and
 * renderer overlay drawing.
 */
export function getGlassZones(level, sunAngle, primitives) {
  const veridian = [];
  const amber = [];
  if (!level.glass || level.glass.length === 0) {
    return { veridian, amber };
  }
  const L = getSunVector(sunAngle);
  const sScale = getShadowScale(level.elevationDeg);

  for (let i = 0; i < level.glass.length; i++) {
    const pane = level.glass[i];
    const sunlit = isGlassPaneSunlit(pane, primitives);
    const trapezoid = sunlit ? getGlassTrapezoid(pane, L, sScale) : null;
    if (pane.tint === 'veridian') {
      veridian.push({ pane, sunlit, trapezoid });
    } else if (pane.tint === 'amber') {
      amber.push({ pane, sunlit, trapezoid });
    }
  }
  return { veridian, amber };
}

export function isPointInVeridianZone(px, py, level, sunAngle, primitives) {
  if (!level.glass || level.glass.length === 0) return false;
  const L = getSunVector(sunAngle);
  const sScale = getShadowScale(level.elevationDeg);
  for (let i = 0; i < level.glass.length; i++) {
    const pane = level.glass[i];
    if (pane.tint !== 'veridian') continue;
    // Always cools inside its pane footprint even if behind a pillar shadow
    if (distToSegment(px, py, pane.x1, pane.y1, pane.x2, pane.y2) <= GLASS_FOOTPRINT_HALF_W) {
      return true;
    }
    if (isGlassPaneSunlit(pane, primitives)) {
      const trap = getGlassTrapezoid(pane, L, sScale);
      if (pointInPolygon(px, py, trap)) return true;
    }
  }
  return false;
}

export function isPointInAmberZone(px, py, level, sunAngle, primitives) {
  if (!level.glass || level.glass.length === 0) return false;
  if (isPointInShade(px, py, primitives)) return false;
  const L = getSunVector(sunAngle);
  const sScale = getShadowScale(level.elevationDeg);
  for (let i = 0; i < level.glass.length; i++) {
    const pane = level.glass[i];
    if (pane.tint !== 'amber') continue;
    if (isGlassPaneSunlit(pane, primitives)) {
      const trap = getGlassTrapezoid(pane, L, sScale);
      if (pointInPolygon(px, py, trap)) return true;
    }
  }
  return false;
}

export function isPointInBeamWithTint(px, py, beams, tint, radius = 0) {
  for (let i = 0; i < beams.length; i++) {
    const seg = beams[i];
    if (tint && seg.tint !== tint) continue;
    if (distToSegment(px, py, seg.x1, seg.y1, seg.x2, seg.y2) <= radius) {
      return true;
    }
  }
  return false;
}

// --- Ray intersection primitives ---

function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) <= 1e-9) return null;
  const qpx = ax - ox;
  const qpy = ay - oy;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;
  if (t > BEAM_SELF_EPS && u >= 0 && u <= 1) {
    return t;
  }
  return null;
}

function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) * 0.5;
  const t2 = (-b + disc) * 0.5;
  if (t1 > BEAM_SELF_EPS) return t1;
  if (t2 > BEAM_SELF_EPS) return t2;
  return null;
}

function intersectRayRect(ox, oy, dx, dy, rect) {
  const hw = rect.w * 0.5;
  const hh = rect.h * 0.5;
  const minX = rect.x - hw;
  const maxX = rect.x + hw;
  const minY = rect.y - hh;
  const maxY = rect.y + hh;

  let tMin = -Infinity;
  let tMax = Infinity;

  if (Math.abs(dx) > 1e-9) {
    let tx1 = (minX - ox) / dx;
    let tx2 = (maxX - ox) / dx;
    if (tx1 > tx2) { const tmp = tx1; tx1 = tx2; tx2 = tmp; }
    tMin = Math.max(tMin, tx1);
    tMax = Math.min(tMax, tx2);
  } else if (ox < minX || ox > maxX) {
    return null;
  }

  if (Math.abs(dy) > 1e-9) {
    let ty1 = (minY - oy) / dy;
    let ty2 = (maxY - oy) / dy;
    if (ty1 > ty2) { const tmp = ty1; ty1 = ty2; ty2 = tmp; }
    tMin = Math.max(tMin, ty1);
    tMax = Math.min(tMax, ty2);
  } else if (oy < minY || oy > maxY) {
    return null;
  }

  if (tMax < tMin) return null;
  if (tMin > BEAM_SELF_EPS) return tMin;
  if (tMax > BEAM_SELF_EPS) return tMax;
  return null;
}

function intersectRayOuterCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return COURTYARD_R * 2;
  disc = Math.sqrt(disc);
  const t2 = (-b + disc) * 0.5;
  return t2 > BEAM_SELF_EPS ? t2 : COURTYARD_R * 2;
}

/**
 * Deterministic analytical 2D mirror ray-caster.
 * Hard-capped at BEAM_MAX_BOUNCES (3) so facing mirrors never infinite-loop.
 * Passes cleanly OVER cistern water pools.
 */
export function castLightBeams(level, dynamicState, sunAngle, primitives) {
  const beams = [];
  if (!level.mirrors || level.mirrors.length === 0 || !dynamicState || !dynamicState.mirrors) {
    return beams;
  }

  const L = getSunVector(sunAngle);
  const rects = getSolidRects(level, dynamicState);
  const mirrors = dynamicState.mirrors;
  const bells = dynamicState.bells || [];
  const waxSeals = dynamicState.waxSeals || [];
  const canopies = level.canopies || [];
  const automatons = dynamicState.automatons || [];
  const glassPanes = level.glass || [];

  for (let mi = 0; mi < mirrors.length; mi++) {
    const m = mirrors[mi];
    if (isPointInShade(m.x, m.y, primitives)) continue;

    const nx = Math.cos(m.angle);
    const ny = Math.sin(m.angle);
    if (nx * L.x + ny * L.y <= MIRROR_DIRECT_DOT_MIN) continue;

    // Incoming sunlight vector d = -L; reflect across mirror normal n
    const incX = -L.x;
    const incY = -L.y;
    const dn = incX * nx + incY * ny;
    let dx = incX - 2 * dn * nx;
    let dy = incY - 2 * dn * ny;
    const dLen = Math.hypot(dx, dy) || 1;
    dx /= dLen;
    dy /= dLen;

    let ox = m.x;
    let oy = m.y;
    let tint = 'gold';
    let power = 1.0;
    let bounceIndex = 0;
    let glassPasses = 0;
    let ignoreMirrorId = m.id;
    let ignoreGlassId = null;

    while (bounceIndex <= BEAM_MAX_BOUNCES) {
      let bestT = intersectRayOuterCircle(ox, oy, dx, dy, CENTER_X, CENTER_Y, COURTYARD_R);
      let hitType = 'wall';
      let hitId = undefined;
      let hitObj = null;

      // 1. Opaque rectangles (pillars, walls, shutters)
      for (let i = 0; i < rects.length; i++) {
        const rect = rects[i];
        const t = intersectRayRect(ox, oy, dx, dy, rect);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = rect.kind || 'pillar';
          hitId = rect.id;
          hitObj = rect;
        }
      }

      // 2. Olive canopies
      for (let i = 0; i < canopies.length; i++) {
        const c = canopies[i];
        const t = intersectRayCircle(ox, oy, dx, dy, c.x, c.y, c.r);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = 'canopy';
          hitId = c.id;
          hitObj = c;
        }
      }

      // 3. Brass automatons
      for (let i = 0; i < automatons.length; i++) {
        const a = automatons[i];
        const t = intersectRayCircle(ox, oy, dx, dy, a.x, a.y, a.r);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = 'automaton';
          hitId = a.id;
          hitObj = a;
        }
      }

      // 4. Wax seals (only unmelted stop the beam)
      for (let i = 0; i < waxSeals.length; i++) {
        const ws = waxSeals[i];
        if (ws.melted) continue;
        const t = intersectRayCircle(ox, oy, dx, dy, ws.x, ws.y, BEAM_SEAL_HIT_R);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = 'wax_seal';
          hitId = ws.id;
          hitObj = ws;
        }
      }

      // 5. Vesper Bells
      for (let i = 0; i < bells.length; i++) {
        const b = bells[i];
        const t = intersectRayCircle(ox, oy, dx, dy, b.x, b.y, BEAM_BELL_HIT_R);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = 'bell';
          hitId = b.id;
          hitObj = b;
        }
      }

      // 6. Tinted conservatory glass (passes through, modifies tint & power)
      for (let i = 0; i < glassPanes.length; i++) {
        const g = glassPanes[i];
        if (g.id === ignoreGlassId) continue;
        const t = intersectRaySegment(ox, oy, dx, dy, g.x1, g.y1, g.x2, g.y2);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = 'glass';
          hitId = g.id;
          hitObj = g;
        }
      }

      // 7. Other bronze mirrors
      for (let i = 0; i < mirrors.length; i++) {
        const m2 = mirrors[i];
        if (m2.id === ignoreMirrorId) continue;
        const mnx = Math.cos(m2.angle);
        const mny = Math.sin(m2.angle);
        // Tangent perpendicular to normal
        const tx = -mny;
        const ty = mnx;
        const ax = m2.x - tx * MIRROR_HALF_LEN;
        const ay = m2.y - ty * MIRROR_HALF_LEN;
        const bx = m2.x + tx * MIRROR_HALF_LEN;
        const by = m2.y + ty * MIRROR_HALF_LEN;
        const t = intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = 'mirror';
          hitId = m2.id;
          hitObj = m2;
        }
      }

      const hx = ox + dx * bestT;
      const hy = oy + dy * bestT;

      if (hitType === 'glass') {
        beams.push({ x1: ox, y1: oy, x2: hx, y2: hy, tint, power, bounceIndex, hitType, hitId });
        if (glassPasses >= BEAM_MAX_GLASS_PASSES) break;
        glassPasses++;
        tint = hitObj.tint;
        power = hitObj.tint === 'amber' ? 2.0 : 1.0;
        ox = hx + dx * 0.5;
        oy = hy + dy * 0.5;
        ignoreGlassId = hitObj.id;
        continue;
      }

      if (hitType === 'mirror') {
        const m2 = hitObj;
        const mnx = Math.cos(m2.angle);
        const mny = Math.sin(m2.angle);
        const frontDot = dx * -mnx + dy * -mny;
        if (frontDot <= MIRROR_BOUNCE_DOT_MIN) {
          beams.push({ x1: ox, y1: oy, x2: hx, y2: hy, tint, power, bounceIndex, hitType: 'mirror_back', hitId });
          break;
        }
        beams.push({ x1: ox, y1: oy, x2: hx, y2: hy, tint, power, bounceIndex, hitType, hitId });
        if (bounceIndex >= BEAM_MAX_BOUNCES) {
          break;
        }
        const bdn = dx * mnx + dy * mny;
        dx = dx - 2 * bdn * mnx;
        dy = dy - 2 * bdn * mny;
        const rLen = Math.hypot(dx, dy) || 1;
        dx /= rLen;
        dy /= rLen;
        ox = hx;
        oy = hy;
        ignoreMirrorId = m2.id;
        ignoreGlassId = null;
        bounceIndex++;
        continue;
      }

      // Terminal hit (wall, pillar, shutter, canopy, automaton, bell, wax_seal)
      beams.push({ x1: ox, y1: oy, x2: hx, y2: hy, tint, power, bounceIndex, hitType, hitId });
      break;
    }
  }

  return beams;
}

// --- Collision push-out helpers ---

export function resolveCircleVsRect(cx, cy, r, rect) {
  const hw = rect.w * 0.5;
  const hh = rect.h * 0.5;
  const minX = rect.x - hw;
  const maxX = rect.x + hw;
  const minY = rect.y - hh;
  const maxY = rect.y + hh;

  const closestX = Math.max(minX, Math.min(cx, maxX));
  const closestY = Math.max(minY, Math.min(cy, maxY));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return { x: cx, y: cy, hit: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    return {
      x: cx + (dx / dist) * push,
      y: cy + (dy / dist) * push,
      hit: true,
    };
  }

  // Center is strictly inside rect: push out along nearest face
  const dLeft = cx - minX;
  const dRight = maxX - cx;
  const dTop = cy - minY;
  const dBottom = maxY - cy;
  const minD = Math.min(dLeft, dRight, dTop, dBottom);
  if (minD === dLeft) return { x: minX - r, y: cy, hit: true };
  if (minD === dRight) return { x: maxX + r, y: cy, hit: true };
  if (minD === dTop) return { x: cx, y: minY - r, hit: true };
  return { x: cx, y: maxY + r, hit: true };
}

export function resolveCircleVsCircle(cx, cy, r, ox, oy, or) {
  const dx = cx - ox;
  const dy = cy - oy;
  const minDist = r + or;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) {
    return { x: cx, y: cy, hit: false };
  }
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = minDist - dist;
    return {
      x: cx + (dx / dist) * push,
      y: cy + (dy / dist) * push,
      hit: true,
    };
  }
  return { x: ox + minDist, y: oy, hit: true };
}

export function clampToCourtyard(cx, cy, maxR) {
  const dx = cx - CENTER_X;
  const dy = cy - CENTER_Y;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxR) return { x: cx, y: cy };
  return {
    x: CENTER_X + (dx / dist) * maxR,
    y: CENTER_Y + (dy / dist) * maxR,
  };
}
