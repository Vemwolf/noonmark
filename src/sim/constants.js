/**
 * Authoritative pure constants for NOONMARK: The Sundial Courtyard.
 * Strictly zero DOM/Canvas/Audio/Math.random dependencies.
 */

export const FIXED_DT = 1 / 60;
export const MAX_DT = 0.05;
export const MAX_STEPS_PER_FRAME = 5;

export const WORLD_W = 1000;
export const WORLD_H = 1000;
export const CENTER_X = 500;
export const CENTER_Y = 500;
export const COURTYARD_R = 370;
export const RING_INNER_R = 392;
export const RING_OUTER_R = 448;

export const TWO_PI = Math.PI * 2;
export const DEG_TO_RAD = Math.PI / 180;

// Sun / Horizon Ring
export const SUN_KEY_SPEED = 1.65; // rad/s
export const SUN_DRAG_MAX_SPEED = 6.0; // rad/s
export const SUN_WHEEL_STEP = Math.PI / 30; // 6 deg
export const SUN_TICK_RAD = Math.PI / 18; // 10 deg audio ratchet tick

// Keeper's Chime
export const CHIME_R = 14;
export const CHIME_SPEED = 230;
export const CHIME_BOUND_R = COURTYARD_R - 22; // 348

// Ink-Moths
export const MOTH_R = 9;
export const MOTH_BOUND_R = COURTYARD_R - 14; // 356
export const MOTH_CRUISE_SPEED = 155;
export const MOTH_BURST_SPEED = 215;
export const MOTH_BURST_DURATION = 0.85;
export const MOTH_FOLLOW_DIST = 28;
export const MOTH_FOLLOW_TETHER_R = 320;
export const MOTH_SEPARATION_DIST = 26;
export const GUARDRAIL_DURATION = 0.35;

// Heat & Cooling
export const HEAT_GAIN_RATE = 1 / 2.4; // ~0.4167 /s (2.4s to scorch)
export const AMBER_HEAT_MULT = 1.35;
export const HEAT_COOL_RATE = 0.55; // ~1.82s full cool
export const VERIDIAN_COOL_RATE = 1.15; // ~0.87s rapid cool
export const HEAT_WARN_THRESHOLD = 0.65;

// Ch. 8 Solar Flare
export const FLARE_WARNING_DURATION = 2.2;
export const FLARE_ACTIVE_DURATION = 1.8;
export const FLARE_HEAT_RATE = 0.90; // ~1.11s to scorch unprotected

// Vesper Bells
export const BELL_R = 26;
export const BEAM_BELL_HIT_R = BELL_R + 7; // 33
export const BELL_DIRECT_CHARGE_RATE = 0.48;
export const BELL_BEAM_CHARGE_RATE = 0.55;
export const BELL_DECAY_RATE = 0.06;

// Wax Seals
export const SEAL_R = 20;
export const BEAM_SEAL_HIT_R = SEAL_R + 7; // 27
export const SEAL_MELT_RATE = 0.55;

// Cloister Archway
export const ARCH_R = 36;
export const ARCH_RESCUE_R = ARCH_R + 10; // 46
export const RESCUE_GRACE_DURATION = 0.9;
export const RESCUE_GRACE_DIST = 140;

// Mirrors & Analytical Ray-Casting
export const MIRROR_HALF_W = 24;
export const MIRROR_HALF_LEN = 26;
export const MIRROR_HIT_R = 28;
export const MIRROR_SNAP_RAD = Math.PI / 8; // 22.5 deg (beam swings 45 deg)
export const MIRROR_DIRECT_DOT_MIN = 0.12;
export const MIRROR_BOUNCE_DOT_MIN = 0.08;
export const BEAM_MAX_BOUNCES = 3;
export const BEAM_MAX_GLASS_PASSES = 6;
export const BEAM_HALF_W = 14;
export const BEAM_SELF_EPS = 1.0;

// Tinted Conservatory Glass
export const GLASS_CAST_BASE_LEN = 120;
export const GLASS_FOOTPRINT_HALF_W = 26;

// Shutters & Automatons
export const SHUTTER_SLIDE_SPEED = 1.8; // pos units/s (~0.56s travel)
export const AUTOMATON_R = 22;
export const INTERACT_RADIUS = 90;

// Event queue cap
export const MAX_EVENTS = 64;

// Valid FSM phases
export const PHASES = Object.freeze({
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  CHAPTER_CLEAR: 'chapter_clear',
  VICTORY: 'victory',
  GAME_OVER: 'game_over',
});
