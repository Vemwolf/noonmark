/**
 * Phaser 3.90.0 WebGL2 game engine wrapper for NOONMARK: The Sundial Courtyard.
 *
 * Hosts the real scene graph, Nano Banana painted coastal backdrops with cross-fade
 * tweens, transparent composited 1200x1200 courtyard world texture (preserving exact
 * analytical shadow/beam parity), additive WebGL blooms, GPU particle emitters,
 * camera shake/flash effects, and the custom NoonmarkPostFX GLSL shader pipeline.
 *
 * Simulation remains pure, headless, and deterministic via fixed-timestep accumulator.
 */
import { IMAGES } from '../assets/images.js';
import { createCamera } from '../render/camera.js';
import { createRenderer } from '../render/renderer.js';
import {
  CENTER_X,
  CENTER_Y,
  COURTYARD_R,
  FIXED_DT,
  MAX_DT,
  MAX_STEPS_PER_FRAME,
  RING_MID_R,
  WORLD_W,
} from '../sim/constants.js';
import { getLevel } from '../sim/levels.js';
import { createNoonmarkPostFXClass } from './sunlightPostFx.js';

function detectHardwareWebGL() {
  try {
    const forceWebGL =
      typeof window !== 'undefined' &&
      window.location &&
      typeof window.location.search === 'string' &&
      window.location.search.includes('webgl=force');
    const probe = document.createElement('canvas');
    if (forceWebGL) {
      return Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
    }
    const opts = { failIfMajorPerformanceCaveat: true };
    const gl = probe.getContext('webgl2', opts) || probe.getContext('webgl', opts);
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const r = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|basic render/i.test(r)) return false;
    }
    return true;
  } catch (_err) {
    return false;
  }
}

function makeSparkCanvas() {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(12, 12, 0.5, 12, 12, 11.5);
  g.addColorStop(0, 'rgba(255, 252, 238, 1)');
  g.addColorStop(0.35, 'rgba(255, 232, 166, 0.72)');
  g.addColorStop(0.7, 'rgba(235, 184, 88, 0.18)');
  g.addColorStop(1, 'rgba(235, 184, 88, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 24, 24);
  return c;
}

function makeGlowCanvas() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(80, 80, 2, 80, 80, 78);
  g.addColorStop(0, 'rgba(255, 248, 214, 0.78)');
  g.addColorStop(0.32, 'rgba(248, 212, 128, 0.34)');
  g.addColorStop(0.68, 'rgba(232, 174, 84, 0.08)');
  g.addColorStop(1, 'rgba(232, 174, 84, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 160, 160);
  return c;
}

function makeFallbackBackdropCanvas(isEclipse) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 144, 48, 256, 144, 300);
  if (isEclipse) {
    g.addColorStop(0, 'hsl(28, 42%, 58%)');
    g.addColorStop(0.45, 'hsl(200, 26%, 44%)');
    g.addColorStop(1, 'hsl(204, 30%, 28%)');
  } else {
    g.addColorStop(0, 'hsl(40, 48%, 86%)');
    g.addColorStop(0.42, 'hsl(200, 28%, 64%)');
    g.addColorStop(1, 'hsl(205, 28%, 46%)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export function createPhaserEngine({ canvas, onFixedStep, onRenderSync }) {
  const Phaser = window.Phaser;
  const camera = createCamera();
  const useWebGL = detectHardwareWebGL();
  const worldTexSize = useWebGL ? 1200 : 1000;
  const worldTexDpr = worldTexSize / WORLD_W;

  // Dedicated offscreen world canvas for crisp analytical Canvas2D geometry
  const worldCanvas = document.createElement('canvas');
  worldCanvas.width = worldTexSize;
  worldCanvas.height = worldTexSize;
  const worldRenderer = createRenderer(worldCanvas, { transparentBackdrop: true });
  worldRenderer.resize(WORLD_W, WORLD_W, worldTexDpr);

  let running = true;
  let destroyed = false;
  let accumulator = 0;
  let lastPerfNow = 0;
  let elapsedTime = 0;
  let currentW = Math.max(320, window.innerWidth || 1280);
  let currentH = Math.max(240, window.innerHeight || 720);
  let currentDpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  let lastBackingW = 0;
  let lastBackingH = 0;
  let postFxActive = false;
  let rendererLabel = 'Unknown';
  let activeScene = null;
  let game = null;
  let lastChapterIndex = -1;

  // Visual smoothing values for PostFX and tweens
  let eclipseBlend = 0;
  let flareBlend = 0;
  let glowImpulse = 0;
  let isEclipseTarget = false;
  let sunAngleCached = 0;
  let worldIntroScale = 1;
  let lastPhase = 'title';

  function fitCover(sprite, viewW, viewH, extraScale = 1) {
    if (!sprite || !sprite.texture) return;
    const src = sprite.texture.getSourceImage();
    const tw = (src && src.width) || sprite.width || 1;
    const th = (src && src.height) || sprite.height || 1;
    const coverScale = Math.max(viewW / tw, viewH / th) * extraScale;
    sprite.setPosition(viewW * 0.5, viewH * 0.5);
    sprite.setScale(coverScale);
  }

  function worldToBacking(wx, wy) {
    const local = camera.worldToLocal(wx, wy);
    const dpr = camera.state.dpr;
    return { x: local.x * dpr, y: local.y * dpr };
  }

  class CourtyardScene extends Phaser.Scene {
    constructor() {
      super({ key: 'CourtyardScene' });
      this.dayBg = null;
      this.eclipseBg = null;
      this.sunHalo = null;
      this.worldTex = null;
      this.worldSprite = null;
      this.sunBloom = null;
      this.chimeBloom = null;
      this.archBloom = null;
      this.bellBlooms = [];
      this.ambientMotes = null;
      this.burstEmitter = null;
      this.postFxPipeline = null;
      this.paintedDayReady = false;
      this.paintedEclipseReady = false;
      this.bellPulse = new Map();
    }

    create() {
      activeScene = this;
      this.isWebGL = Boolean(
        this.game && this.game.renderer && this.game.renderer.type === Phaser.WEBGL
      );

      // Register fallback backdrops immediately so frame 1 is never blank
      if (!this.textures.exists('bg-day-fallback')) {
        this.textures.addCanvas('bg-day-fallback', makeFallbackBackdropCanvas(false));
      }
      if (!this.textures.exists('bg-eclipse-fallback')) {
        this.textures.addCanvas('bg-eclipse-fallback', makeFallbackBackdropCanvas(true));
      }
      if (!this.textures.exists('fx-spark')) {
        this.textures.addCanvas('fx-spark', makeSparkCanvas());
      }
      if (!this.textures.exists('fx-glow')) {
        this.textures.addCanvas('fx-glow', makeGlowCanvas());
      }

      // Layer 0: Coastal caldera backdrops with cross-fade support
      this.dayBg = this.add.image(0, 0, 'bg-day-fallback').setDepth(0).setAlpha(1);
      this.eclipseBg = this.add
        .image(0, 0, 'bg-eclipse-fallback')
        .setDepth(1)
        .setAlpha(0)
        .setVisible(false);

      // Load Nano Banana painted backdrops asynchronously from embedded data URIs
      this.loadPaintedBackdrop('backdrop-day', IMAGES.backdropDay, (key) => {
        if (this.scene && this.dayBg && !destroyed) {
          this.dayBg.setTexture(key);
          this.paintedDayReady = true;
          this.applyLayout();
        }
      });
      this.loadPaintedBackdrop('backdrop-eclipse', IMAGES.backdropEclipse, (key) => {
        if (this.scene && this.eclipseBg && !destroyed) {
          this.eclipseBg.setTexture(key);
          this.paintedEclipseReady = true;
          this.applyLayout();
        }
      });

      // Layer 1: Additive directional sunlit horizon halo (WebGL only; Canvas avoids full-screen lighter blend)
      if (this.isWebGL) {
        this.sunHalo = this.add
          .image(0, 0, 'fx-glow')
          .setDepth(5)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.28);
      }

      // Layer 2: Crisp courtyard CanvasTexture (exact analytical shadows/beams)
      if (this.textures.exists('courtyard-world')) {
        this.textures.remove('courtyard-world');
      }
      this.worldTex = this.textures.addCanvas('courtyard-world', worldCanvas);
      this.worldSprite = this.add.image(0, 0, 'courtyard-world').setDepth(10);

      // Layer 3: Additive WebGL blooms synced to sun handle, chime, archway & bells
      // (Canvas mode relies on pre-baked worldRenderer glowStamps for fast 60 FPS)
      if (this.isWebGL) {
        this.sunBloom = this.add
          .image(0, 0, 'fx-glow')
          .setDepth(15)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xffe199)
          .setAlpha(0.32);

        this.chimeBloom = this.add
          .image(0, 0, 'fx-glow')
          .setDepth(15)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfff1c4)
          .setAlpha(0.22);

        this.archBloom = this.add
          .image(0, 0, 'fx-glow')
          .setDepth(15)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xffdfa0)
          .setAlpha(0);

        this.bellBlooms = [];
        for (let i = 0; i < 4; i++) {
          this.bellBlooms.push(
            this.add
              .image(0, 0, 'fx-glow')
              .setDepth(15)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(0xf5d484)
              .setAlpha(0)
              .setVisible(false)
          );
        }
      }

      // Layer 4: Real Phaser particle emitters
      const ambientCfg = {
        x: { min: 0, max: Math.max(100, lastBackingW || 1280) },
        y: { min: 0, max: Math.max(100, lastBackingH || 720) },
        lifespan: { min: 4200, max: 7600 },
        speedX: { min: -10, max: 14 },
        speedY: { min: -16, max: -4 },
        scale: { start: 0.22, end: 0.04 },
        alpha: { start: 0.0, end: 0.42, ease: 'Sine.easeInOut' },
        blendMode: 'ADD',
        frequency: this.isWebGL ? 260 : 520,
        quantity: 1,
      };
      if (this.isWebGL) {
        ambientCfg.tint = [0xfff0c4, 0xf2cf7f, 0xe8d9b8];
      }
      this.ambientMotes = this.add.particles(0, 0, 'fx-spark', ambientCfg).setDepth(20);

      this.burstEmitter = this.add
        .particles(0, 0, 'fx-spark', {
          emitting: false,
          lifespan: { min: 420, max: 980 },
          speed: { min: 38, max: 195 },
          scale: { start: 0.72, end: 0.0 },
          alpha: { start: 0.92, end: 0.0 },
          gravityY: -18,
          blendMode: 'ADD',
        })
        .setDepth(22);

      // Attach custom NoonmarkPostFX GLSL shader when running under WebGL
      if (this.isWebGL) {
        try {
          const PipelineCls = createNoonmarkPostFXClass(Phaser);
          if (PipelineCls && this.game.renderer.pipelines) {
            if (!this.game.renderer.pipelines.has('NoonmarkPostFX')) {
              this.game.renderer.pipelines.addPostPipeline('NoonmarkPostFX', PipelineCls);
            }
            this.cameras.main.setPostPipeline('NoonmarkPostFX');
            const attached = this.cameras.main.getPostPipeline('NoonmarkPostFX');
            this.postFxPipeline = Array.isArray(attached) ? attached[0] : attached;
            postFxActive = Boolean(this.postFxPipeline);
          }
        } catch (_err) {
          this.postFxPipeline = null;
          postFxActive = false;
        }
      }

      this.applyLayout();
    }

    loadPaintedBackdrop(key, dataUri, onLoaded) {
      if (!dataUri || typeof Image === 'undefined') return;
      if (this.textures.exists(key)) {
        onLoaded(key);
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (destroyed || !this.textures) return;
        if (!this.textures.exists(key)) {
          this.textures.addImage(key, img);
        }
        onLoaded(key);
      };
      img.src = dataUri;
    }

    applyLayout() {
      if (destroyed || !this.cameras || !this.cameras.main) return;
      const dpr = camera.state.dpr;
      const bw = Math.max(1, Math.round(currentW * dpr));
      const bh = Math.max(1, Math.round(currentH * dpr));
      this.cameras.main.setViewport(0, 0, bw, bh);

      const breathe = this.isWebGL ? 1.015 + Math.sin(elapsedTime * 0.24) * 0.008 : 1.0;
      fitCover(this.dayBg, bw, bh, breathe);
      fitCover(this.eclipseBg, bw, bh, breathe);

      if (this.worldSprite) {
        const displaySize = WORLD_W * camera.state.scale * dpr * worldIntroScale;
        this.worldSprite.setPosition(camera.state.cx * dpr, camera.state.cy * dpr);
        this.worldSprite.setDisplaySize(displaySize, displaySize);
      }

      if (this.ambientMotes && typeof this.ambientMotes.setEmitZone === 'function') {
        this.ambientMotes.setPosition(0, 0);
      }
    }

    emitBurstAtWorld(wx, wy, count, tint, speedMin = 40, speedMax = 180, scaleStart = 0.72) {
      if (!this.burstEmitter) return;
      const p = worldToBacking(wx, wy);
      const dpr = camera.state.dpr;
      if (this.isWebGL) {
        this.burstEmitter.setParticleTint(tint);
      }
      this.burstEmitter.setParticleSpeed(speedMin * dpr, speedMax * dpr);
      this.burstEmitter.setParticleScale(scaleStart * dpr, 0);
      this.burstEmitter.explode(count, p.x, p.y);
    }

    handleEngineEvents(events, state) {
      if (!events || events.length === 0) return;
      const dpr = camera.state.dpr;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (!ev) continue;
        const wx = Number.isFinite(ev.x) ? ev.x : CENTER_X;
        const wy = Number.isFinite(ev.y) ? ev.y : CENTER_Y;

        switch (ev.type) {
          case 'bell_lit':
            this.emitBurstAtWorld(wx, wy, 28, 0xffdf82, 50, 210, 0.85);
            glowImpulse = Math.min(1, glowImpulse + 0.55);
            this.cameras.main.shake(220, 0.0028);
            if (ev.meta && ev.meta.id) this.bellPulse.set(ev.meta.id, 1);
            break;
          case 'archway_open':
            this.emitBurstAtWorld(wx, wy, 40, 0xfff0b8, 60, 230, 0.95);
            glowImpulse = Math.min(1, glowImpulse + 0.8);
            this.cameras.main.flash(420, 255, 240, 200, true);
            break;
          case 'chime_call':
            this.emitBurstAtWorld(wx, wy, 12, 0xfff4cf, 35, 130, 0.52);
            break;
          case 'mirror_flip':
            this.emitBurstAtWorld(wx, wy, 10, 0xe8c776, 30, 115, 0.48);
            break;
          case 'wax_melted':
            this.emitBurstAtWorld(wx, wy, 16, 0xeb8d44, 30, 145, 0.58);
            break;
          case 'moth_rescued':
            this.emitBurstAtWorld(wx, wy, 22, 0xfff4d4, 42, 165, 0.65);
            break;
          case 'moth_lost':
            this.emitBurstAtWorld(wx, wy, 16, 0x9faeb5, 25, 110, 0.48);
            this.cameras.main.shake(180, 0.0036);
            break;
          case 'solar_flare_start':
            this.emitBurstAtWorld(CENTER_X, CENTER_Y, 36, 0xf29049, 80, 260, 0.78);
            this.cameras.main.shake(300, 0.0045);
            break;
          case 'victory':
            this.emitBurstAtWorld(CENTER_X, CENTER_Y, 48, 0xffea9f, 55, 250, 0.96);
            glowImpulse = 1;
            this.cameras.main.flash(560, 255, 242, 204, true);
            break;
          default:
            break;
        }
      }

      // Keep sun halo radius crisp after DPR change
      if (this.sunHalo && state) {
        const sScale = camera.state.scale * dpr;
        this.sunHalo.setScale(Math.max(2.2, sScale * 4.4));
      }
    }

    syncVisuals(state, dt) {
      if (!state) return;
      const dpr = camera.state.dpr;
      const bw = Math.max(1, Math.round(currentW * dpr));
      const bh = Math.max(1, Math.round(currentH * dpr));
      const s = camera.state.scale * dpr;
      const isEclipse = state.chapterIndex === 7;
      sunAngleCached = state.sunAngle || 0;

      // Cross-fade coastal backdrop on entering/leaving Chapter 8 Copper Eclipse
      if (isEclipse !== isEclipseTarget) {
        isEclipseTarget = isEclipse;
        if (this.isWebGL && this.ambientMotes) {
          this.ambientMotes.setParticleTint(isEclipse ? 0xf2a866 : 0xfff0c4);
        }
        this.tweens.add({
          targets: this.eclipseBg,
          alpha: isEclipse ? 1 : 0,
          duration: 750,
          ease: 'Sine.easeInOut',
          onStart: () => {
            if (this.eclipseBg) this.eclipseBg.setVisible(true);
          },
          onUpdate: () => {
            if (this.eclipseBg) this.eclipseBg.setVisible(this.eclipseBg.alpha > 0.01);
          },
          onComplete: () => {
            if (this.eclipseBg) this.eclipseBg.setVisible(this.eclipseBg.alpha > 0.01);
          },
        });
      }

      // Subtle chapter-transition settle tween
      if (state.chapterIndex !== lastChapterIndex || (state.phase === 'playing' && lastPhase === 'title')) {
        lastChapterIndex = state.chapterIndex;
        worldIntroScale = 0.985;
        this.tweens.add({
          targets: { v: 0.985 },
          v: 1,
          duration: 460,
          ease: 'Cubic.easeOut',
          onUpdate: (_tw, target) => {
            worldIntroScale = target.v;
          },
        });
      }
      lastPhase = state.phase;

      // Smoothly blend shader atmosphere parameters
      const eclTarget = isEclipse ? 1 : 0;
      eclipseBlend += (eclTarget - eclipseBlend) * Math.min(1, dt * 4);
      const flareTarget = state.flareActive ? 1 : state.flareWarning ? 0.35 + 0.15 * Math.sin(elapsedTime * 9) : 0;
      flareBlend += (flareTarget - flareBlend) * Math.min(1, dt * 6);
      glowImpulse = Math.max(0, glowImpulse - dt * 1.15);

      // Gently breathe painted coastal backdrops (WebGL only; Canvas blits static cover-fit)
      if (this.isWebGL) {
        const breathe = 1.015 + Math.sin(elapsedTime * 0.24) * 0.008;
        fitCover(this.dayBg, bw, bh, breathe);
        if (this.eclipseBg && this.eclipseBg.visible) {
          fitCover(this.eclipseBg, bw, bh, breathe);
        }
      }

      // Directional sunlit cove halo around Horizon Ring (WebGL only)
      if (this.sunHalo) {
        const hx = camera.state.cx * dpr + Math.cos(sunAngleCached) * Math.max(bw, bh) * 0.32;
        const hy = camera.state.cy * dpr + Math.sin(sunAngleCached) * Math.max(bw, bh) * 0.32;
        this.sunHalo.setPosition(hx, hy);
        this.sunHalo.setTint(isEclipse ? 0xf29655 : 0xfff0c2);
        this.sunHalo.setScale(Math.max(2.6, s * 5.2));
        this.sunHalo.setAlpha(isEclipse ? 0.24 : 0.28);
      }

      // World CanvasTexture transform
      if (this.worldSprite) {
        const displaySize = WORLD_W * s * worldIntroScale;
        this.worldSprite.setPosition(camera.state.cx * dpr, camera.state.cy * dpr);
        this.worldSprite.setDisplaySize(displaySize, displaySize);
      }

      // Live additive WebGL blooms
      if (this.isWebGL) {
        if (this.sunBloom) {
          const sunPos = worldToBacking(
            CENTER_X + Math.cos(sunAngleCached) * RING_MID_R,
            CENTER_Y + Math.sin(sunAngleCached) * RING_MID_R
          );
          this.sunBloom.setPosition(sunPos.x, sunPos.y);
          const pulse = 1 + 0.08 * Math.sin(elapsedTime * 3.1);
          this.sunBloom.setScale(Math.max(0.35, s * 0.96 * pulse));
          this.sunBloom.setTint(isEclipse ? 0xf59d56 : 0xffe49c);
          this.sunBloom.setAlpha(0.28 + flareBlend * 0.22);
        }

        if (this.chimeBloom && state.chime) {
          const cp = worldToBacking(state.chime.x, state.chime.y);
          this.chimeBloom.setPosition(cp.x, cp.y);
          const pulse = 1 + 0.1 * Math.sin(elapsedTime * 4.2);
          this.chimeBloom.setScale(Math.max(0.28, s * 0.62 * pulse));
          this.chimeBloom.setAlpha(state.chime.pulseTimer > 0 ? 0.44 : 0.2);
        }

        const level = getLevel(state.chapterIndex);
        if (this.archBloom && level && level.archway) {
          const ap = worldToBacking(level.archway.x, level.archway.y);
          this.archBloom.setPosition(ap.x, ap.y);
          const pulse = 1 + 0.1 * Math.sin(elapsedTime * 3.4);
          this.archBloom.setScale(Math.max(0.35, s * 1.15 * pulse));
          this.archBloom.setAlpha(state.archwayOpen ? 0.38 : 0);
        }

        const bells = state.bells || [];
        for (let i = 0; i < this.bellBlooms.length; i++) {
          const bloom = this.bellBlooms[i];
          const bell = bells[i];
          if (!bell) {
            bloom.setVisible(false);
            continue;
          }
          const pVal = Math.max(0, (this.bellPulse.get(bell.id) || 0) - dt * 1.8);
          this.bellPulse.set(bell.id, pVal);
          const bp = worldToBacking(bell.x, bell.y);
          bloom.setVisible(true);
          bloom.setPosition(bp.x, bp.y);
          const glowScale = bell.lit ? 0.85 + 0.12 * Math.sin(elapsedTime * 3 + i) : 0.52;
          bloom.setScale(Math.max(0.25, s * (glowScale + pVal * 0.5)));
          bloom.setAlpha(bell.lit ? 0.34 + pVal * 0.28 : (bell.charge || 0) * 0.24);
        }
      }

      // Update custom WebGL GLSL PostFX shader uniforms
      if (this.postFxPipeline && typeof this.postFxPipeline.setParams === 'function') {
        this.postFxPipeline.setParams({
          time: elapsedTime,
          w: bw,
          h: bh,
          cx: camera.state.cx * dpr,
          cy: camera.state.cy * dpr,
          ringOuterPx: COURTYARD_R * 1.2 * s,
          sunAngle: sunAngleCached,
          eclipse: eclipseBlend,
          flare: flareBlend,
          glow: glowImpulse,
        });
      }
    }

    update() {
      if (destroyed) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const rawDt = lastPerfNow === 0 ? FIXED_DT : (now - lastPerfNow) / 1000;
      lastPerfNow = now;
      const clampedDt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, MAX_DT) : FIXED_DT;
      elapsedTime += clampedDt;

      if (running) {
        accumulator += clampedDt;
        let steps = 0;
        while (accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
          onFixedStep(FIXED_DT);
          accumulator -= FIXED_DT;
          steps += 1;
        }
        if (steps >= MAX_STEPS_PER_FRAME && accumulator > FIXED_DT) {
          accumulator = 0;
        }
      }

      const alpha = Math.max(0, Math.min(1, accumulator / FIXED_DT));
      const frameData = onRenderSync(alpha, clampedDt);
      if (frameData && frameData.state) {
        worldRenderer.render(frameData.state, alpha, clampedDt, frameData.events);
        if (this.isWebGL && this.worldTex && typeof this.worldTex.refresh === 'function') {
          this.worldTex.refresh();
        }
        this.handleEngineEvents(frameData.events, frameData.state);
        this.syncVisuals(frameData.state, clampedDt);
      }
    }
  }

  const initW = Math.max(320, window.innerWidth || 1280);
  const initH = Math.max(240, window.innerHeight || 720);
  const initDpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  currentW = initW;
  currentH = initH;
  currentDpr = initDpr;
  camera.resize(initW, initH, initDpr);
  lastBackingW = Math.round(initW * initDpr);
  lastBackingH = Math.round(initH * initDpr);

  canvas.style.width = `${initW}px`;
  canvas.style.height = `${initH}px`;

  game = new Phaser.Game({
    type: useWebGL ? Phaser.WEBGL : Phaser.CANVAS,
    canvas,
    width: lastBackingW,
    height: lastBackingH,
    backgroundColor: '#7b99a3',
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    render: { antialias: true, preserveDrawingBuffer: true, roundPixels: false },
    scale: { mode: Phaser.Scale.NONE },
    scene: [CourtyardScene],
  });

  rendererLabel =
    game.renderer && game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';

  function resize(cssW, cssH, dpr = 1) {
    if (destroyed) return;
    const safeW = Math.max(1, Number.isFinite(cssW) ? cssW : 1280);
    const safeH = Math.max(1, Number.isFinite(cssH) ? cssH : 720);
    const safeDpr = Math.max(1, Math.min(2, Number.isFinite(dpr) ? dpr : 1));
    currentW = safeW;
    currentH = safeH;
    currentDpr = safeDpr;
    camera.resize(safeW, safeH, safeDpr);

    canvas.style.width = `${safeW}px`;
    canvas.style.height = `${safeH}px`;

    const backingW = Math.round(safeW * camera.state.dpr);
    const backingH = Math.round(safeH * camera.state.dpr);
    if (backingW !== lastBackingW || backingH !== lastBackingH) {
      lastBackingW = backingW;
      lastBackingH = backingH;
      if (game && game.scale) {
        game.scale.resize(backingW, backingH);
      }
    }
    if (activeScene && typeof activeScene.applyLayout === 'function') {
      activeScene.applyLayout();
    }
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return camera.localToWorld(clientX - rect.left, clientY - rect.top);
  }

  function getRingMetrics() {
    return camera.getRingMetrics();
  }

  function start() {
    running = true;
    lastPerfNow = 0;
    accumulator = 0;
  }

  function stop() {
    running = false;
    lastPerfNow = 0;
    accumulator = 0;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    running = false;
    activeScene = null;
    if (game) {
      try {
        game.destroy(false);
      } catch (_err) {
        // Ignore teardown noise during page unload
      }
      game = null;
    }
  }

  function getEngineInfo() {
    return {
      name: 'Phaser',
      version: Phaser.VERSION || '3.90.0',
      renderer: rendererLabel,
      postFx: postFxActive,
    };
  }

  return {
    resize,
    screenToWorld,
    getRingMetrics,
    start,
    stop,
    destroy,
    getEngineInfo,
  };
}
