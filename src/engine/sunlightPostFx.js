/**
 * Custom WebGL PostFX GLSL shader pipeline for NOONMARK (Phaser 3.90.0).
 *
 * Adds animated Aegean sea caustics/ripples strictly outside the brass Horizon Ring,
 * directional sunlit atmospheric wash, copper flare heat shimmer, celebration bloom,
 * subtle cotton-rag paper grain, and warm coastal vignette while keeping the circular
 * puzzle courtyard 100% razor-sharp.
 */

const FRAG_SHADER = `
precision mediump float;

uniform sampler2D uMainSampler;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform float uRingRadius;
uniform vec2 uSunDir;
uniform float uEclipse;
uniform float uFlare;
uniform float uGlow;

varying vec2 outTexCoord;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  float aspect = res.x / res.y;
  vec2 uv = outTexCoord;

  // Aspect-corrected vector from courtyard center (WebGL UV Y is bottom-up)
  vec2 p = (uv - uCenter) * vec2(aspect, 1.0);
  float dist = length(p);

  // Strictly 0.0 inside the playable courtyard so geometry & shadows stay razor sharp
  float seaMask = smoothstep(uRingRadius * 1.01, uRingRadius * 1.12, dist);

  // Subtle multi-wave water ripple UV distortion strictly outside the brass ring
  vec2 ripple = vec2(
    sin(p.y * 46.0 + uTime * 1.05 + cos(p.x * 22.0 - uTime * 0.72)),
    cos(p.x * 42.0 - uTime * 0.88 + sin(p.y * 20.0 + uTime * 0.65))
  ) * (0.00115 * seaMask);

  // Subtle copper heat shimmer during Ch. 8 Solar Flare
  if (uFlare > 0.005) {
    float wave = sin(dist * 36.0 - uTime * 9.0) * 0.0016 * uFlare * seaMask;
    ripple += normalize(p + vec2(0.0001)) * wave;
  }

  vec2 sampleUv = clamp(uv + ripple, vec2(0.001), vec2(0.999));
  vec4 tex = texture2D(uMainSampler, sampleUv);
  vec3 col = tex.rgb;

  // Sunlit caustic shimmer glints along coastal sea waves outside the ring
  float causticA = sin(p.x * 28.0 + p.y * 19.0 + uTime * 1.15);
  float causticB = sin(p.x * -21.0 + p.y * 31.0 - uTime * 0.85);
  float caustic = pow(max(0.0, 0.5 + 0.5 * causticA * causticB), 5.0);
  vec3 dayGlint = vec3(0.99, 0.96, 0.86);
  vec3 eclipseGlint = vec3(0.96, 0.62, 0.34);
  col += mix(dayGlint, eclipseGlint, uEclipse) * (caustic * 0.075 * seaMask);

  // Directional Mediterranean sun wash aligned with uSunDir
  vec2 sunN = normalize(uSunDir + vec2(0.0001, 0.0));
  vec2 dirN = normalize(p + vec2(0.0001));
  float sunAlign = 0.5 + 0.5 * dot(dirN, sunN);
  float washStrength = smoothstep(0.18, 0.95, sunAlign) * (0.055 * seaMask + 0.02);
  vec3 dayWash = vec3(1.0, 0.93, 0.78);
  vec3 eclipseWash = vec3(0.94, 0.54, 0.28);
  col = mix(col, col + mix(dayWash, eclipseWash, uEclipse) * 0.55, washStrength);

  // Celebration light bloom on bell awakening / archway open / victory
  if (uGlow > 0.005) {
    float centerSoft = 1.0 - smoothstep(0.0, 0.85, dist);
    col += vec3(1.0, 0.92, 0.70) * (uGlow * (0.08 + 0.12 * centerSoft));
  }

  // Solar flare copper atmosphere lift outside & on edge during Ch. 8 flare
  if (uFlare > 0.005) {
    float rim = smoothstep(uRingRadius * 0.85, 0.88, dist);
    col = mix(col, col + vec3(0.28, 0.11, 0.03), uFlare * (0.12 + 0.32 * rim));
  }

  // Fine cotton-rag paper grain noise (warm monochrome, zero harsh flicker)
  float grain = (hash12(gl_FragCoord.xy + fract(uTime * 0.07) * 17.0) - 0.5) * 0.022;
  col += vec3(grain * 1.04, grain, grain * 0.92);

  // Gentle warm coastal sepia vignette near edges (never purple-on-dark)
  float vig = smoothstep(0.46, 1.02, dist / max(0.75, aspect * 0.56));
  vec3 dayVigTint = vec3(0.84, 0.80, 0.72);
  vec3 eclipseVigTint = vec3(0.66, 0.58, 0.52);
  vec3 vigMul = mix(vec3(1.0), mix(dayVigTint, eclipseVigTint, uEclipse), vig * 0.42);
  col *= vigMul;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
}
`;

export function createNoonmarkPostFXClass(PhaserRef) {
  if (
    !PhaserRef ||
    !PhaserRef.Renderer ||
    !PhaserRef.Renderer.WebGL ||
    !PhaserRef.Renderer.WebGL.Pipelines ||
    !PhaserRef.Renderer.WebGL.Pipelines.PostFXPipeline
  ) {
    return null;
  }

  return class NoonmarkPostFXPipeline extends PhaserRef.Renderer.WebGL.Pipelines.PostFXPipeline {
    constructor(game) {
      super({
        game,
        name: 'NoonmarkPostFX',
        fragShader: FRAG_SHADER,
      });
      this._params = {
        time: 0,
        w: 1280,
        h: 720,
        cx: 640,
        cy: 360,
        ringOuterPx: 320,
        sunAngle: 0,
        eclipse: 0,
        flare: 0,
        glow: 0,
      };
    }

    setParams(next) {
      if (!next) return;
      if (Number.isFinite(next.time)) this._params.time = next.time;
      if (Number.isFinite(next.w)) this._params.w = Math.max(1, next.w);
      if (Number.isFinite(next.h)) this._params.h = Math.max(1, next.h);
      if (Number.isFinite(next.cx)) this._params.cx = next.cx;
      if (Number.isFinite(next.cy)) this._params.cy = next.cy;
      if (Number.isFinite(next.ringOuterPx)) this._params.ringOuterPx = next.ringOuterPx;
      if (Number.isFinite(next.sunAngle)) this._params.sunAngle = next.sunAngle;
      if (Number.isFinite(next.eclipse)) this._params.eclipse = Math.max(0, Math.min(1, next.eclipse));
      if (Number.isFinite(next.flare)) this._params.flare = Math.max(0, Math.min(1, next.flare));
      if (Number.isFinite(next.glow)) this._params.glow = Math.max(0, Math.min(1, next.glow));
    }

    onPreRender() {
      const p = this._params;
      const w = Math.max(1, p.w);
      const h = Math.max(1, p.h);
      const centerU = p.cx / w;
      const centerV = 1.0 - p.cy / h; // WebGL UV Y is bottom-up
      const ringRadiusUv = p.ringOuterPx / h;
      const sunX = Math.cos(p.sunAngle);
      const sunY = -Math.sin(p.sunAngle); // WebGL UV Y is bottom-up

      this.set1f('uTime', p.time);
      this.set2f('uResolution', w, h);
      this.set2f('uCenter', centerU, centerV);
      this.set1f('uRingRadius', ringRadiusUv);
      this.set2f('uSunDir', sunX, sunY);
      this.set1f('uEclipse', p.eclipse);
      this.set1f('uFlare', p.flare);
      this.set1f('uGlow', p.glow);
    }
  };
}
