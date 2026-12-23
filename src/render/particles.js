/**
 * Fixed-capacity preallocated particle and expanding ripple pool for NOONMARK.
 * Zero runtime allocations during updates and zero Math.random() calls.
 */
import { CENTER_X, CENTER_Y, COURTYARD_R, TWO_PI } from '../sim/constants.js';
import { isPointInShade } from '../sim/geometry.js';

const PARTICLE_CAP = 384;
const RIPPLE_CAP = 48;
const TARGET_AMBIENT_DUST = 54;

// Particle kind enum (numeric for zero string churn)
const K_NONE = 0;
const K_DUST = 1;
const K_PETAL = 2;
const K_EMBER = 3;
const K_MIST = 4;
const K_WAX = 5;
const K_STONE = 6;
const K_DROPLET = 7;
const K_GLINT = 8;

function makeRng(seed) {
  let s = seed | 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createParticleSystem(seed = 4242) {
  const rand = makeRng(seed);
  const particles = new Array(PARTICLE_CAP);
  for (let i = 0; i < PARTICLE_CAP; i++) {
    particles[i] = {
      kind: K_NONE,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 1,
      rot: 0,
      vRot: 0,
      phase: 0,
      color: '',
      alpha: 1,
    };
  }

  const ripples = new Array(RIPPLE_CAP);
  for (let i = 0; i < RIPPLE_CAP; i++) {
    ripples[i] = {
      active: false,
      x: 0,
      y: 0,
      r: 0,
      maxR: 60,
      life: 0,
      maxLife: 0.7,
      lineWidth: 2,
      color: 'hsl(42, 62%, 52%)',
      doubleRing: false,
    };
  }

  let cursor = 0;
  let rippleCursor = 0;
  let dustCount = 0;
  let mistTimer = 0;
  let elapsed = 0;

  function allocSlot() {
    // Prefer an empty slot; otherwise recycle oldest non-dust slot
    for (let i = 0; i < PARTICLE_CAP; i++) {
      const idx = (cursor + i) % PARTICLE_CAP;
      if (particles[idx].kind === K_NONE) {
        cursor = (idx + 1) % PARTICLE_CAP;
        return particles[idx];
      }
    }
    for (let i = 0; i < PARTICLE_CAP; i++) {
      const idx = (cursor + i) % PARTICLE_CAP;
      if (particles[idx].kind !== K_DUST) {
        cursor = (idx + 1) % PARTICLE_CAP;
        return particles[idx];
      }
    }
    const slot = particles[cursor];
    cursor = (cursor + 1) % PARTICLE_CAP;
    if (slot.kind === K_DUST) dustCount = Math.max(0, dustCount - 1);
    return slot;
  }

  function spawnAmbientDust(initialSpread = false) {
    const p = allocSlot();
    const ang = rand() * TWO_PI;
    const rad = Math.sqrt(rand()) * (COURTYARD_R - 18);
    p.kind = K_DUST;
    p.x = CENTER_X + Math.cos(ang) * rad;
    p.y = CENTER_Y + Math.sin(ang) * rad;
    p.vx = (rand() - 0.5) * 14;
    p.vy = -5 - rand() * 11;
    p.size = 1.6 + rand() * 2.5;
    p.maxLife = 4.2 + rand() * 4.8;
    p.life = initialSpread ? rand() * p.maxLife : 0;
    p.rot = 0;
    p.vRot = 0;
    p.phase = rand() * TWO_PI;
    p.color = rand() > 0.35 ? 'hsl(44, 92%, 82%)' : 'hsl(38, 86%, 72%)';
    p.alpha = 0.25 + rand() * 0.45;
    dustCount++;
  }

  function spawnRipple(x, y, maxR, maxLife, color, lineWidth = 2.2, doubleRing = false) {
    const r = ripples[rippleCursor];
    rippleCursor = (rippleCursor + 1) % RIPPLE_CAP;
    r.active = true;
    r.x = x;
    r.y = y;
    r.r = 4;
    r.maxR = maxR;
    r.life = 0;
    r.maxLife = maxLife;
    r.lineWidth = lineWidth;
    r.color = color;
    r.doubleRing = doubleRing;
  }

  function spawnPetals(x, y, count = 18, spread = 95) {
    for (let i = 0; i < count; i++) {
      const p = allocSlot();
      const ang = rand() * TWO_PI;
      const spd = 24 + rand() * spread;
      p.kind = K_PETAL;
      p.x = x + (rand() - 0.5) * 28;
      p.y = y + (rand() - 0.5) * 20;
      p.vx = Math.cos(ang) * spd * 0.65;
      p.vy = Math.sin(ang) * spd * 0.38 - 18 - rand() * 26;
      p.size = 4.2 + rand() * 3.6;
      p.maxLife = 1.6 + rand() * 1.9;
      p.life = 0;
      p.rot = rand() * TWO_PI;
      p.vRot = (rand() - 0.5) * 4.5;
      p.phase = rand() * TWO_PI;
      const roll = rand();
      p.color =
        roll < 0.42
          ? 'hsl(42, 68%, 90%)'
          : roll < 0.78
          ? 'hsl(86, 30%, 58%)'
          : 'hsl(34, 62%, 82%)';
      p.alpha = 0.92;
    }
  }

  function spawnEmbers(x, y, count = 14, color = 'hsl(24, 88%, 58%)', spdBase = 55) {
    for (let i = 0; i < count; i++) {
      const p = allocSlot();
      const ang = rand() * TWO_PI;
      const spd = spdBase * (0.4 + rand() * 0.9);
      p.kind = K_EMBER;
      p.x = x + (rand() - 0.5) * 10;
      p.y = y + (rand() - 0.5) * 10;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 20;
      p.size = 2.0 + rand() * 2.8;
      p.maxLife = 0.5 + rand() * 0.65;
      p.life = 0;
      p.rot = 0;
      p.vRot = 0;
      p.phase = rand() * TWO_PI;
      p.color = rand() > 0.3 ? color : 'hsl(42, 95%, 72%)';
      p.alpha = 0.95;
    }
  }

  function spawnMist(x, y, count = 5) {
    for (let i = 0; i < count; i++) {
      const p = allocSlot();
      p.kind = K_MIST;
      p.x = x + (rand() - 0.5) * 26;
      p.y = y + (rand() - 0.5) * 22;
      p.vx = (rand() - 0.5) * 16;
      p.vy = -18 - rand() * 24;
      p.size = 2.2 + rand() * 3.0;
      p.maxLife = 0.9 + rand() * 0.8;
      p.life = 0;
      p.rot = 0;
      p.vRot = 0;
      p.phase = rand() * TWO_PI;
      p.color = rand() > 0.4 ? 'hsl(156, 52%, 62%)' : 'hsl(162, 68%, 82%)';
      p.alpha = 0.7;
    }
  }

  function spawnWaxDrips(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      const p = allocSlot();
      const ang = rand() * TWO_PI;
      const spd = 28 + rand() * 68;
      p.kind = K_WAX;
      p.x = x + (rand() - 0.5) * 12;
      p.y = y + (rand() - 0.5) * 12;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 12;
      p.size = 2.6 + rand() * 3.0;
      p.maxLife = 0.55 + rand() * 0.5;
      p.life = 0;
      p.rot = 0;
      p.vRot = 0;
      p.phase = rand() * TWO_PI;
      p.color = rand() > 0.28 ? 'hsl(12, 62%, 44%)' : 'hsl(34, 86%, 60%)';
      p.alpha = 0.95;
    }
  }

  function spawnStoneDust(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const p = allocSlot();
      const ang = rand() * TWO_PI;
      const spd = 14 + rand() * 34;
      p.kind = K_STONE;
      p.x = x + (rand() - 0.5) * 44;
      p.y = y + (rand() - 0.5) * 16;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.size = 4 + rand() * 5;
      p.maxLife = 0.55 + rand() * 0.45;
      p.life = 0;
      p.rot = 0;
      p.vRot = 0;
      p.phase = rand() * TWO_PI;
      p.color = 'hsl(38, 30%, 76%)';
      p.alpha = 0.42;
    }
  }

  function spawnDroplets(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      const p = allocSlot();
      const ang = rand() * TWO_PI;
      const spd = 22 + rand() * 44;
      p.kind = K_DROPLET;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.size = 2.0 + rand() * 2.2;
      p.maxLife = 0.4 + rand() * 0.35;
      p.life = 0;
      p.rot = 0;
      p.vRot = 0;
      p.phase = 0;
      p.color = 'hsl(192, 62%, 82%)';
      p.alpha = 0.85;
    }
  }

  function spawnGlints(x, y, count = 6, color = 'hsl(44, 95%, 86%)') {
    for (let i = 0; i < count; i++) {
      const p = allocSlot();
      const ang = rand() * TWO_PI;
      const spd = 18 + rand() * 46;
      p.kind = K_GLINT;
      p.x = x + (rand() - 0.5) * 8;
      p.y = y + (rand() - 0.5) * 8;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.size = 2.4 + rand() * 2.6;
      p.maxLife = 0.35 + rand() * 0.35;
      p.life = 0;
      p.rot = rand() * TWO_PI;
      p.vRot = 3.5;
      p.phase = 0;
      p.color = color;
      p.alpha = 0.95;
    }
  }

  function seedInitial() {
    for (let i = 0; i < TARGET_AMBIENT_DUST; i++) {
      spawnAmbientDust(true);
    }
  }

  function reset() {
    for (let i = 0; i < PARTICLE_CAP; i++) {
      particles[i].kind = K_NONE;
    }
    for (let i = 0; i < RIPPLE_CAP; i++) {
      ripples[i].active = false;
    }
    dustCount = 0;
    cursor = 0;
    rippleCursor = 0;
    mistTimer = 0;
    seedInitial();
  }

  function emitFromEvent(ev) {
    if (!ev || !ev.type) return;
    const x = Number.isFinite(ev.x) ? ev.x : CENTER_X;
    const y = Number.isFinite(ev.y) ? ev.y : CENTER_Y;

    switch (ev.type) {
      case 'chime_call':
        spawnRipple(x, y, 118, 0.72, 'hsl(42, 78%, 60%)', 2.4, true);
        spawnGlints(x, y, 6, 'hsl(45, 95%, 86%)');
        break;
      case 'mirror_flip':
        spawnRipple(x, y, 48, 0.42, 'hsl(44, 72%, 64%)', 1.8, false);
        spawnGlints(x, y, 7, 'hsl(46, 98%, 90%)');
        break;
      case 'shutter_slide':
        spawnStoneDust(x, y, 12);
        spawnRipple(x, y, 56, 0.45, 'hsl(35, 32%, 58%)', 1.5, false);
        break;
      case 'cistern_ripple':
        spawnRipple(x, y, 54, 0.78, 'hsl(192, 62%, 82%)', 1.7, true);
        spawnDroplets(x, y, 7);
        break;
      case 'wax_melt':
        spawnWaxDrips(x, y, 18);
        spawnRipple(x, y, 66, 0.65, 'hsl(20, 74%, 56%)', 2.4, false);
        spawnEmbers(x, y, 8, 'hsl(34, 88%, 62%)', 46);
        break;
      case 'bell_charge':
        // Note: step.js emits bell_charge at chime position; renderer spawns glints on active charging bells directly
        break;
      case 'bell_lit':
        spawnRipple(x, y, 155, 1.05, 'hsl(42, 86%, 62%)', 3.0, true);
        spawnPetals(x, y, 22, 108);
        spawnGlints(x, y, 12, 'hsl(46, 98%, 92%)');
        break;
      case 'archway_open':
        spawnRipple(x, y, 180, 1.25, 'hsl(44, 88%, 66%)', 3.0, true);
        spawnPetals(x, y, 28, 120);
        break;
      case 'moth_heat_warn':
        spawnEmbers(x, y, 6, 'hsl(28, 90%, 60%)', 38);
        spawnRipple(x, y, 34, 0.48, 'hsl(22, 84%, 58%)', 1.6, false);
        break;
      case 'moth_cool':
        spawnMist(x, y, 8);
        break;
      case 'moth_scorch':
        spawnEmbers(x, y, 24, 'hsl(16, 86%, 54%)', 90);
        spawnRipple(x, y, 72, 0.68, 'hsl(16, 82%, 52%)', 2.4, false);
        break;
      case 'moth_rescue':
        spawnRipple(x, y, 78, 0.85, 'hsl(46, 96%, 82%)', 2.2, true);
        spawnPetals(x, y, 10, 62);
        spawnGlints(x, y, 10, 'hsl(46, 98%, 94%)');
        break;
      case 'flare_warn':
        spawnRipple(CENTER_X, CENTER_Y, 415, 1.5, 'hsl(18, 76%, 54%)', 2.4, false);
        break;
      case 'flare_pulse':
        spawnRipple(CENTER_X, CENTER_Y, 450, 0.95, 'hsl(24, 88%, 62%)', 4.0, true);
        spawnEmbers(CENTER_X, CENTER_Y, 22, 'hsl(22, 86%, 58%)', 165);
        break;
      case 'chapter_clear':
        spawnPetals(x, y, 34, 150);
        spawnRipple(CENTER_X, CENTER_Y, 260, 1.4, 'hsl(44, 88%, 66%)', 2.8, true);
        break;
      case 'victory':
        spawnPetals(CENTER_X, CENTER_Y, 48, 220);
        spawnGlints(CENTER_X, CENTER_Y, 24, 'hsl(46, 98%, 92%)');
        spawnRipple(CENTER_X, CENTER_Y, 420, 1.8, 'hsl(42, 88%, 64%)', 3.4, true);
        break;
      case 'game_over':
        spawnEmbers(x, y, 18, 'hsl(14, 72%, 48%)', 60);
        break;
      default:
        break;
    }
  }

  function update(dt, state) {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0;
    elapsed += safeDt;

    // Maintain gentle sunlit ambient dust motes
    while (dustCount < TARGET_AMBIENT_DUST) {
      spawnAmbientDust(false);
    }

    // Subtle Veridian cooling mist around cooling moths
    if (state && state.moths) {
      mistTimer += safeDt;
      if (mistTimer >= 0.22) {
        mistTimer = 0;
        for (let i = 0; i < state.moths.length; i++) {
          const m = state.moths[i];
          if (m.alive && !m.rescued && m.cooling) {
            spawnMist(m.x, m.y, 1);
          }
        }
      }
    }

    for (let i = 0; i < PARTICLE_CAP; i++) {
      const p = particles[i];
      if (p.kind === K_NONE) continue;
      p.life += safeDt;
      if (p.life >= p.maxLife) {
        if (p.kind === K_DUST) dustCount = Math.max(0, dustCount - 1);
        p.kind = K_NONE;
        continue;
      }

      if (p.kind === K_DUST) {
        p.x += (p.vx + Math.sin(elapsed * 0.7 + p.phase) * 9) * safeDt;
        p.y += p.vy * safeDt;
      } else if (p.kind === K_PETAL) {
        p.vx *= 0.982;
        p.vy += 42 * safeDt; // gentle gravity drift
        p.x += (p.vx + Math.sin(elapsed * 3.1 + p.phase) * 28) * safeDt;
        p.y += p.vy * safeDt;
        p.rot += p.vRot * safeDt;
      } else if (p.kind === K_EMBER) {
        p.vx *= 0.95;
        p.vy = p.vy * 0.95 - 16 * safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
      } else if (p.kind === K_WAX) {
        p.vx *= 0.94;
        p.vy = p.vy * 0.94 + 90 * safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
      } else if (p.kind === K_MIST || p.kind === K_STONE || p.kind === K_DROPLET || p.kind === K_GLINT) {
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.rot += p.vRot * safeDt;
      }
    }

    for (let i = 0; i < RIPPLE_CAP; i++) {
      const r = ripples[i];
      if (!r.active) continue;
      r.life += safeDt;
      if (r.life >= r.maxLife) {
        r.active = false;
        continue;
      }
      const t = r.life / r.maxLife;
      const eased = 1 - (1 - t) * (1 - t);
      r.r = 6 + (r.maxR - 6) * eased;
    }
  }

  function drawRipples(ctx) {
    ctx.save();
    for (let i = 0; i < RIPPLE_CAP; i++) {
      const r = ripples[i];
      if (!r.active) continue;
      const t = r.life / r.maxLife;
      const fade = (1 - t) * (1 - t);
      ctx.globalAlpha = fade * 0.78;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * (0.6 + (1 - t) * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, TWO_PI);
      ctx.stroke();

      if (r.doubleRing && t > 0.14) {
        const innerR = Math.max(2, r.r * 0.68);
        ctx.globalAlpha = fade * 0.44;
        ctx.lineWidth = Math.max(1, r.lineWidth * 0.65);
        ctx.beginPath();
        ctx.arc(r.x, r.y, innerR, 0, TWO_PI);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawParticles(ctx, glowStamps, primitives) {
    ctx.save();
    const goldStamp = glowStamps ? glowStamps.gold : null;
    const emberStamp = glowStamps ? glowStamps.copper : null;
    const mistStamp = glowStamps ? glowStamps.veridian : null;

    for (let i = 0; i < PARTICLE_CAP; i++) {
      const p = particles[i];
      if (p.kind === K_NONE) continue;
      const t = p.life / p.maxLife;
      const fade = Math.sin(Math.min(1, t) * Math.PI);

      if (p.kind === K_DUST) {
        // Sunlit dust motes gleam brightly in sun and dim inside shade!
        const inShade = primitives ? isPointInShade(p.x, p.y, primitives) : false;
        const lumAlpha = inShade ? p.alpha * 0.16 : p.alpha * 0.92;
        const a = fade * lumAlpha;
        if (a <= 0.02) continue;
        if (!inShade && goldStamp && p.size >= 2.6) {
          ctx.globalAlpha = a * 0.55;
          const sz = p.size * 4.5;
          ctx.drawImage(goldStamp, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.68, 0, TWO_PI);
        ctx.fill();
      } else if (p.kind === K_PETAL) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const flutter = 0.45 + Math.abs(Math.sin(elapsed * 5.2 + p.phase)) * 0.55;
        ctx.scale(1, flutter);
        ctx.globalAlpha = (1 - t * t) * p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.46, 0, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'hsla(36, 28%, 36%, 0.35)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.7, 0);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === K_EMBER) {
        const a = (1 - t) * p.alpha;
        if (emberStamp) {
          ctx.globalAlpha = a * 0.52;
          const sz = p.size * 5.2;
          ctx.drawImage(emberStamp, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, TWO_PI);
        ctx.fill();
      } else if (p.kind === K_MIST) {
        const a = fade * p.alpha;
        if (mistStamp) {
          ctx.globalAlpha = a * 0.35;
          const sz = p.size * 5;
          ctx.drawImage(mistStamp, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.7, 0, TWO_PI);
        ctx.fill();
      } else if (p.kind === K_WAX) {
        ctx.globalAlpha = (1 - t) * p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - t * 0.25), 0, TWO_PI);
        ctx.fill();
      } else if (p.kind === K_STONE) {
        ctx.globalAlpha = (1 - t) * p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.65 + t * 0.9), 0, TWO_PI);
        ctx.fill();
      } else if (p.kind === K_DROPLET) {
        ctx.globalAlpha = (1 - t) * p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - t * 0.3), 0, TWO_PI);
        ctx.fill();
      } else if (p.kind === K_GLINT) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = (1 - t) * p.alpha;
        ctx.fillStyle = p.color;
        const r = p.size * (1.15 - t * 0.6);
        // Tiny 4-point diamond star glint
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.4);
        ctx.lineTo(r * 0.38, -r * 0.38);
        ctx.lineTo(r * 1.4, 0);
        ctx.lineTo(r * 0.38, r * 0.38);
        ctx.lineTo(0, r * 1.4);
        ctx.lineTo(-r * 0.38, r * 0.38);
        ctx.lineTo(-r * 1.4, 0);
        ctx.lineTo(-r * 0.38, -r * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  seedInitial();

  return {
    reset,
    emitFromEvent,
    spawnRipple,
    spawnPetals,
    spawnGlints,
    spawnMist,
    spawnEmbers,
    update,
    drawRipples,
    drawParticles,
    getCapacity: () => PARTICLE_CAP,
  };
}
