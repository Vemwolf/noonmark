/**
 * All 8 handcrafted Dawn-to-Eclipse chapters for NOONMARK: The Sundial Courtyard.
 * Coordinates, sun elevations, beamOnly terracotta sun-hoods, palettes, and
 * epigraphs follow GAME_PROPOSAL.md §6 verbatim.
 */
import { DEG_TO_RAD } from './constants.js';

export const LEVELS = [
  // Chapter 1 — Dawn Cloister
  {
    id: 'ch1',
    roman: 'I',
    title: 'Dawn Cloister',
    epigraph: 'Shelter what trembles; reveal what sleeps.',
    palette: {
      name: 'Apricot Dawn',
      sunWash: 'hsl(26, 72%, 82%)',
      floor: 'hsl(38, 46%, 82%)',
      floorAlt: 'hsl(36, 38%, 76%)',
      shadow: 'hsl(206, 26%, 32%)',
      shadowAlpha: 0.56,
    },
    elevationDeg: 26,
    startSunDeg: 180,
    parTime: 28,
    parRotations: 1.5,
    chimeSpawn: { x: 565, y: 500 },
    mothSpawns: [
      { id: 'm1', x: 590, y: 480 },
      { id: 'm2', x: 610, y: 500 },
      { id: 'm3', x: 590, y: 520 },
    ],
    archway: { x: 500, y: 165 },
    obstacles: [
      { id: 'p1', kind: 'pillar', x: 500, y: 500, w: 68, h: 68, height: 95 },
    ],
    canopies: [],
    cisterns: [],
    glass: [],
    mirrors: [],
    waxSeals: [],
    shutters: [],
    automatons: [],
    bells: [
      { id: 'b1', x: 690, y: 500, beamOnly: false },
    ],
    flareCooldown: 0,
  },

  // Chapter 2 — Olive Arcade
  {
    id: 'ch2',
    roman: 'II',
    title: 'Olive Arcade',
    epigraph: 'Beneath the silver leaves, even noon forgets its edge.',
    palette: {
      name: 'Morning Ivory',
      sunWash: 'hsl(42, 62%, 86%)',
      floor: 'hsl(40, 44%, 84%)',
      floorAlt: 'hsl(38, 36%, 77%)',
      shadow: 'hsl(208, 25%, 30%)',
      shadowAlpha: 0.57,
    },
    elevationDeg: 30,
    startSunDeg: 225,
    parTime: 42,
    parRotations: 2.5,
    chimeSpawn: { x: 280, y: 655 },
    mothSpawns: [
      { id: 'm1', x: 275, y: 665 },
      { id: 'm2', x: 295, y: 685 },
      { id: 'm3', x: 260, y: 682 },
    ],
    archway: { x: 740, y: 255 },
    obstacles: [
      { id: 'p1', kind: 'pillar', x: 220, y: 640, w: 56, h: 56, height: 85 },
      { id: 'p2', kind: 'wall', x: 500, y: 380, w: 150, h: 34, height: 82 },
      { id: 'p3', kind: 'pillar', x: 580, y: 620, w: 52, h: 52, height: 85 },
    ],
    canopies: [
      { id: 'c1', x: 395, y: 575, r: 50, height: 88 },
      { id: 'c2', x: 615, y: 465, r: 48, height: 88 },
    ],
    cisterns: [],
    glass: [],
    mirrors: [],
    waxSeals: [],
    shutters: [],
    automatons: [],
    bells: [
      { id: 'b1', x: 355, y: 310, beamOnly: false },
      { id: 'b2', x: 710, y: 605, beamOnly: false },
    ],
    flareCooldown: 0,
  },

  // Chapter 3 — Bronze Cistern
  {
    id: 'ch3',
    roman: 'III',
    title: 'Bronze Cistern',
    epigraph: 'Wings dread the mirror-water, yet light walks it unafraid.',
    palette: {
      name: 'Late Morning',
      sunWash: 'hsl(44, 58%, 88%)',
      floor: 'hsl(40, 42%, 82%)',
      floorAlt: 'hsl(38, 35%, 75%)',
      shadow: 'hsl(208, 26%, 29%)',
      shadowAlpha: 0.58,
    },
    elevationDeg: 35,
    startSunDeg: 180,
    parTime: 48,
    parRotations: 2.5,
    chimeSpawn: { x: 370, y: 640 },
    mothSpawns: [
      { id: 'm1', x: 365, y: 642 },
      { id: 'm2', x: 395, y: 652 },
      { id: 'm3', x: 365, y: 664 },
    ],
    archway: { x: 790, y: 500 },
    obstacles: [
      { id: 'p1', kind: 'pillar', x: 290, y: 650, w: 56, h: 56, height: 88 },
      { id: 'p2', kind: 'wall', x: 690, y: 300, w: 140, h: 34, height: 95 },
      { id: 'p3', kind: 'wall', x: 690, y: 700, w: 120, h: 34, height: 88 },
    ],
    canopies: [],
    cisterns: [
      { id: 'w1', x: 500, y: 500, w: 210, h: 150 },
    ],
    glass: [],
    mirrors: [
      { id: 'm1', x: 330, y: 355, startAngleDeg: 22.5 },
    ],
    waxSeals: [],
    shutters: [],
    automatons: [],
    bells: [
      { id: 'b1', x: 660, y: 355, beamOnly: true },
    ],
    flareCooldown: 0,
  },

  // Chapter 4 — Wax Seal Court
  {
    id: 'ch4',
    roman: 'IV',
    title: 'Wax Seal Court',
    epigraph: 'At high noon, even courage measures itself in hand-breadths.',
    palette: {
      name: 'High Noon',
      sunWash: 'hsl(46, 52%, 90%)',
      floor: 'hsl(41, 44%, 85%)',
      floorAlt: 'hsl(38, 36%, 78%)',
      shadow: 'hsl(210, 22%, 28%)',
      shadowAlpha: 0.60,
    },
    elevationDeg: 48,
    startSunDeg: 225,
    parTime: 62,
    parRotations: 3.5,
    chimeSpawn: { x: 320, y: 670 },
    mothSpawns: [
      { id: 'm1', x: 315, y: 690 },
      { id: 'm2', x: 338, y: 675 },
      { id: 'm3', x: 342, y: 702 },
    ],
    archway: { x: 500, y: 160 },
    obstacles: [
      { id: 'p1', kind: 'pillar', x: 270, y: 630, w: 60, h: 60, height: 96 },
      { id: 'p2', kind: 'pillar', x: 500, y: 500, w: 56, h: 56, height: 105 },
      { id: 'p3', kind: 'pillar', x: 730, y: 630, w: 56, h: 56, height: 96 },
      { id: 'p4', kind: 'wall', x: 370, y: 215, w: 96, h: 28, height: 90 },
      { id: 'p5', kind: 'wall', x: 630, y: 215, w: 96, h: 28, height: 90 },
    ],
    canopies: [],
    cisterns: [],
    glass: [],
    mirrors: [
      { id: 'm1', x: 280, y: 410, startAngleDeg: 0 },
      { id: 'm2', x: 720, y: 410, startAngleDeg: 180 },
    ],
    waxSeals: [
      { id: 'ws1', x: 500, y: 320, unlocksId: 'b2', beamOnly: true },
    ],
    shutters: [],
    automatons: [],
    bells: [
      { id: 'b1', x: 370, y: 275, beamOnly: false },
      { id: 'b2', x: 630, y: 275, beamOnly: false },
    ],
    flareCooldown: 0,
  },

  // Chapter 5 — Glass Conservatory
  {
    id: 'ch5',
    roman: 'V',
    title: 'Glass Conservatory',
    epigraph: 'Green glass breathes coolness; amber glass doubles the sun’s voice.',
    palette: {
      name: 'Early Afternoon',
      sunWash: 'hsl(40, 60%, 84%)',
      floor: 'hsl(39, 42%, 82%)',
      floorAlt: 'hsl(37, 35%, 75%)',
      shadow: 'hsl(204, 24%, 27%)',
      shadowAlpha: 0.58,
    },
    elevationDeg: 38,
    startSunDeg: 180,
    parTime: 68,
    parRotations: 3.5,
    chimeSpawn: { x: 310, y: 500 },
    mothSpawns: [
      { id: 'm1', x: 305, y: 490 },
      { id: 'm2', x: 325, y: 515 },
      { id: 'm3', x: 290, y: 520 },
    ],
    archway: { x: 805, y: 500 },
    obstacles: [
      { id: 'p1', kind: 'pillar', x: 235, y: 500, w: 50, h: 80, height: 90 },
      { id: 'p2', kind: 'wall', x: 500, y: 280, w: 120, h: 32, height: 88 },
      { id: 'p3', kind: 'wall', x: 500, y: 720, w: 120, h: 32, height: 88 },
    ],
    canopies: [
      { id: 'c1', x: 645, y: 335, r: 44, height: 84 },
    ],
    cisterns: [],
    glass: [
      { id: 'g1', tint: 'veridian', x1: 470, y1: 465, x2: 470, y2: 555 },
      { id: 'g2', tint: 'amber', x1: 560, y1: 365, x2: 560, y2: 445 },
    ],
    mirrors: [
      { id: 'm1', x: 370, y: 390, startAngleDeg: 22.5 },
      { id: 'm2', x: 655, y: 660, startAngleDeg: 135 },
    ],
    waxSeals: [],
    shutters: [],
    automatons: [],
    bells: [
      { id: 'b1', x: 720, y: 410, beamOnly: true },
      { id: 'b2', x: 380, y: 660, beamOnly: true },
    ],
    flareCooldown: 0,
  },

  // Chapter 6 — Walking Pillars
  {
    id: 'ch6',
    roman: 'VI',
    title: 'Walking Pillars',
    epigraph: 'Wait for the brass tide — the living shadow remembers the road.',
    palette: {
      name: 'Warm Afternoon',
      sunWash: 'hsl(36, 68%, 79%)',
      floor: 'hsl(38, 40%, 81%)',
      floorAlt: 'hsl(36, 33%, 74%)',
      shadow: 'hsl(202, 25%, 26%)',
      shadowAlpha: 0.58,
    },
    elevationDeg: 42,
    startSunDeg: 180,
    parTime: 74,
    parRotations: 3.5,
    chimeSpawn: { x: 305, y: 500 },
    mothSpawns: [
      { id: 'm1', x: 295, y: 485 },
      { id: 'm2', x: 315, y: 505 },
      { id: 'm3', x: 295, y: 525 },
    ],
    archway: { x: 805, y: 500 },
    obstacles: [
      { id: 'p1', kind: 'pillar', x: 225, y: 500, w: 52, h: 84, height: 96 },
      { id: 'p2', kind: 'pillar', x: 745, y: 335, w: 54, h: 54, height: 96 },
      { id: 'p3', kind: 'pillar', x: 745, y: 665, w: 54, h: 54, height: 96 },
    ],
    canopies: [],
    cisterns: [],
    glass: [],
    mirrors: [
      { id: 'm1', x: 505, y: 250, startAngleDeg: 90 },
    ],
    waxSeals: [],
    shutters: [],
    automatons: [
      {
        id: 'a1',
        track: [{ x: 430, y: 310 }, { x: 430, y: 690 }],
        r: 24,
        height: 120,
        speed: 68,
        loop: false,
      },
      {
        id: 'a2',
        track: [{ x: 585, y: 690 }, { x: 585, y: 310 }],
        r: 24,
        height: 120,
        speed: 68,
        loop: false,
      },
    ],
    bells: [
      { id: 'b1', x: 505, y: 735, beamOnly: true },
      { id: 'b2', x: 730, y: 475, beamOnly: true },
    ],
    flareCooldown: 0,
  },

  // Chapter 7 — Vesper Belfry
  {
    id: 'ch7',
    roman: 'VII',
    title: 'Vesper Belfry',
    epigraph: 'Slide the sandstone eaves and let three voices share one hour.',
    palette: {
      name: 'Golden Hour',
      sunWash: 'hsl(34, 78%, 74%)',
      floor: 'hsl(37, 42%, 79%)',
      floorAlt: 'hsl(35, 34%, 72%)',
      shadow: 'hsl(198, 26%, 24%)',
      shadowAlpha: 0.60,
    },
    elevationDeg: 28,
    startSunDeg: 210,
    parTime: 92,
    parRotations: 4.5,
    chimeSpawn: { x: 295, y: 650 },
    mothSpawns: [
      { id: 'm1', x: 290, y: 645 },
      { id: 'm2', x: 310, y: 665 },
      { id: 'm3', x: 275, y: 675 },
    ],
    archway: { x: 500, y: 160 },
    obstacles: [
      { id: 'p1', kind: 'pillar', x: 215, y: 615, w: 54, h: 54, height: 90 },
      { id: 'p2', kind: 'pillar', x: 785, y: 615, w: 54, h: 54, height: 90 },
      { id: 'p3', kind: 'pillar', x: 500, y: 500, w: 62, h: 62, height: 92 },
    ],
    canopies: [],
    cisterns: [],
    glass: [
      { id: 'g1', tint: 'amber', x1: 460, y1: 268, x2: 540, y2: 268 },
    ],
    mirrors: [
      { id: 'm1', x: 285, y: 395, startAngleDeg: 0 },
      { id: 'm2', x: 715, y: 395, startAngleDeg: 180 },
    ],
    waxSeals: [
      { id: 'ws1', x: 500, y: 305, unlocksId: 'b3', beamOnly: true },
    ],
    shutters: [
      { id: 's1', ax: 365, ay: 455, bx: 365, by: 555, w: 92, h: 24, height: 86, startPos: 0 },
      { id: 's2', ax: 635, ay: 455, bx: 635, by: 555, w: 92, h: 24, height: 86, startPos: 0 },
    ],
    automatons: [
      {
        id: 'a1',
        track: [{ x: 305, y: 345 }, { x: 695, y: 345 }],
        r: 23,
        height: 110,
        speed: 74,
        loop: false,
      },
    ],
    bells: [
      { id: 'b1', x: 285, y: 255, beamOnly: true },
      { id: 'b2', x: 715, y: 255, beamOnly: true },
      { id: 'b3', x: 500, y: 230, beamOnly: false },
    ],
    flareCooldown: 0,
  },

  // Chapter 8 — The Shattered Gnomon (Copper Eclipse Finale)
  {
    id: 'ch8',
    roman: 'VIII',
    title: 'The Shattered Gnomon',
    epigraph: 'Three stolen beams, one broken spire — hold fast until dusk brings peace.',
    palette: {
      name: 'Copper Eclipse',
      sunWash: 'hsl(24, 64%, 64%)',
      floor: 'hsl(32, 34%, 74%)',
      floorAlt: 'hsl(30, 28%, 67%)',
      shadow: 'hsl(208, 22%, 20%)',
      shadowAlpha: 0.64,
    },
    elevationDeg: 24,
    startSunDeg: 270,
    parTime: 110,
    parRotations: 5.0,
    chimeSpawn: { x: 500, y: 610 },
    mothSpawns: [
      { id: 'm1', x: 482, y: 605 },
      { id: 'm2', x: 500, y: 620 },
      { id: 'm3', x: 518, y: 605 },
    ],
    archway: { x: 500, y: 160 },
    obstacles: [
      { id: 'p1', kind: 'gnomon', x: 500, y: 500, w: 64, h: 64, height: 90 },
      { id: 'p2', kind: 'pillar', x: 310, y: 365, w: 52, h: 52, height: 88 },
      { id: 'p3', kind: 'pillar', x: 690, y: 365, w: 52, h: 52, height: 88 },
      { id: 'p4', kind: 'wall', x: 500, y: 744, w: 76, h: 34, height: 88 },
    ],
    canopies: [],
    cisterns: [],
    glass: [
      { id: 'g1', tint: 'veridian', x1: 455, y1: 655, x2: 545, y2: 655 },
    ],
    mirrors: [
      { id: 'm1', x: 500, y: 235, startAngleDeg: 67.5 },
      { id: 'm2', x: 270, y: 635, startAngleDeg: 0 },
      { id: 'm3', x: 730, y: 635, startAngleDeg: 180 },
    ],
    waxSeals: [],
    shutters: [],
    automatons: [
      {
        id: 'a1',
        track: [
          { x: 315, y: 500 },
          { x: 500, y: 315 },
          { x: 685, y: 500 },
          { x: 500, y: 685 },
        ],
        r: 22,
        height: 110,
        speed: 62,
        loop: true,
      },
      {
        id: 'a2',
        track: [
          { x: 685, y: 500 },
          { x: 500, y: 685 },
          { x: 315, y: 500 },
          { x: 500, y: 315 },
        ],
        r: 22,
        height: 110,
        speed: 62,
        loop: true,
      },
    ],
    bells: [
      { id: 'b1', x: 500, y: 422, beamOnly: true },
      { id: 'b2', x: 432, y: 539, beamOnly: true },
      { id: 'b3', x: 568, y: 539, beamOnly: true },
    ],
    flareCooldown: 9.5,
  },
];

export const CHAPTER_COUNT = LEVELS.length;

export function getLevel(chapterIndex) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, chapterIndex | 0));
  return LEVELS[idx];
}

export function degToRad(deg) {
  return deg * DEG_TO_RAD;
}
