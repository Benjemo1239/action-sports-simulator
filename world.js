import { TERRAIN } from './physics.js';
import { getMap } from './maps.js';

export const PISTE_HALF_WIDTH = 15;
export const GATE_COUNT = 8;

export const centerX = (z) => 45 * Math.sin(z * 0.008);

export const PISTE_OPTIONS = [
  { id: 'normal', label: 'Normale Piste' },
  { id: 'park', label: 'Snowpark' },
  { id: 'freestyle', label: 'Freestyle Park' },
  { id: 'big-air', label: 'Big Air Park' },
];

const PARK_LAYOUTS = {
  park: {
    ramps: [
      { z: 280, length: 10, width: 5, height: 1.2, offset: -4 },
      { z: 430, length: 14, width: 6, height: 2.0, offset: 0 },
      { z: 500, length: 10, width: 5, height: 1.4, offset: -5 },
      { z: 700, length: 24, width: 8, height: 3.8, offset: 0 },
      { z: 960, length: 18, width: 7, height: 1.1, offset: 0, profile: 'roller' },
      { z: 1040, length: 12, width: 6, height: 1.8, offset: -3 },
      { z: 1080, length: 12, width: 6, height: 1.8, offset: 4 },
      { z: 1160, length: 20, width: 8, height: 1.4, offset: 0, profile: 'roller' },
      { z: 1300, length: 16, width: 7, height: 2.6, offset: 3 },
      { z: 1450, length: 10, width: 5, height: 1.4, offset: 0 },
      { z: 1480, length: 12, width: 6, height: 2.0, offset: -4 },
    ],
    rails: [
      { z: 560, length: 20, height: 0.9, offset: 0 },
      { z: 820, length: 18, height: 0.9, offset: 4 },
      { z: 900, length: 25, height: 1.1, offset: -2 },
      { z: 1190, length: 18, height: 0.8, offset: 4 },
      { z: 1240, length: 16, height: 0.9, offset: 0 },
      { z: 1390, length: 12, height: 1.0, offset: -4 },
    ],
  },
  freestyle: {
    ramps: [
      { z: 240, length: 12, width: 6, height: 1.5, offset: -3 },
      { z: 360, length: 16, width: 7, height: 2.4, offset: 3 },
      { z: 520, length: 20, width: 8, height: 3.0, offset: 0 },
      { z: 680, length: 20, width: 7, height: 1.2, offset: -4, profile: 'roller' },
      { z: 800, length: 22, width: 8, height: 2.0, offset: 0, profile: 'roller' },
      { z: 980, length: 14, width: 7, height: 2.2, offset: 4 },
      { z: 1120, length: 18, width: 8, height: 3.2, offset: -3 },
      { z: 1280, length: 20, width: 8, height: 2.4, offset: 0 },
      { z: 1420, length: 12, width: 6, height: 1.6, offset: 4 },
    ],
    rails: [
      { z: 450, length: 18, height: 1.0, offset: 3 },
      { z: 760, length: 22, height: 1.1, offset: -3 },
      { z: 1060, length: 20, height: 1.0, offset: 0 },
      { z: 1340, length: 16, height: 0.9, offset: 4 },
    ],
  },
  'big-air': {
    ramps: [
      { z: 300, length: 20, width: 8, height: 2.8, offset: 0 },
      { z: 520, length: 26, width: 9, height: 4.2, offset: -2 },
      { z: 760, length: 18, width: 7, height: 1.4, offset: 3, profile: 'roller' },
      { z: 940, length: 30, width: 10, height: 4.6, offset: 0 },
      { z: 1200, length: 22, width: 8, height: 3.4, offset: 2 },
      { z: 1400, length: 24, width: 9, height: 4.0, offset: -2 },
    ],
    rails: [
      { z: 620, length: 24, height: 1.2, offset: 0 },
      { z: 1100, length: 25, height: 1.1, offset: -3 },
      { z: 1320, length: 18, height: 1.0, offset: 3 },
    ],
  },
};

export const getPisteLabel = (piste) => PISTE_OPTIONS.find((option) => option.id === piste)?.label ?? 'Snowpark';

// Surface type based on world position:
// 0 = groomed piste, 1 = ice patch, 2 = deep powder
export const surfaceTypeAt = (x, z) => {
  const onPiste = Math.abs(x - centerX(z)) < PISTE_HALF_WIDTH;
  if (!onPiste) return 2;
  // Streaks elongated along z (fall line) instead of round blobs
  const iceNoise = Math.sin(x * 0.8 + z * 0.06) * Math.cos(z * 0.08 - x * 0.2);
  if (iceNoise > 0.82) return 1;
  return 0;
};

const placeOnPiste = (feature) => {
  const offset = feature.offset ?? 0;
  return {
    ...feature,
    offset,
    x: centerX(feature.z + feature.length / 2) + offset,
    centerAt: (z) => centerX(z) + offset,
  };
};

const FOREST_BLOCK = 150;
const FOREST_LENGTH = 95;
const ROCK_BLOCK = 210;
const ROCK_LENGTH = 130;

export const createWorld = (piste = 'park', mapId = 'alpine') => {
  const map = getMap(mapId);
  const pisteId = piste === 'normal' ? 'normal' : PARK_LAYOUTS[piste] ? piste : 'park';
  const isPark = pisteId !== 'normal';
  const layout = isPark ? PARK_LAYOUTS[pisteId] : null;
  const trees = [];
  const rocks = [];

  for (let i = 0; i < 420; i += 1) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const z = 24 + Math.random() * (TERRAIN.length - 60);
    const x = centerX(z) + side * (PISTE_HALF_WIDTH + 2 + Math.random() * 54);
    if (z % FOREST_BLOCK > FOREST_LENGTH) continue;
    if (Math.random() < map.treeSkipChance) continue;
    trees.push({ x, z, scale: 0.7 + Math.random() * 0.8 });
  }

  if (isPark) {
    for (let i = 0; i < 90; i += 1) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const z = 24 + Math.random() * (TERRAIN.length - 60);
      const x = centerX(z) + side * (PISTE_HALF_WIDTH + 4 + Math.random() * 44);
      if (z % ROCK_BLOCK > ROCK_LENGTH) continue;
      if (Math.random() < map.rockSkipChance) continue;
      rocks.push({ x, z, scale: 0.4 + Math.random() * 1.1 });
    }
  }

  const gates = [];
  if (!isPark) {
    for (let i = 0; i < GATE_COUNT; i += 1) {
      const z = 200 + i * (1200 / (GATE_COUNT - 1));
      gates.push({ x: centerX(z) + (i % 2 === 0 ? -4 : 4), z, halfWidth: 3.5 });
    }
  }

  const ramps = isPark ? layout.ramps.map(placeOnPiste) : [];
  const rails = isPark ? layout.rails.map(placeOnPiste) : [];

  if (isPark) {
    for (const rail of rails) {
      ramps.push(placeOnPiste({ z: rail.z - 5, length: 4, width: 3, height: 0.6, offset: rail.offset }));
    }
  }

  return { trees, rocks, gates, ramps, rails, piste: pisteId };
};
