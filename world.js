import { TERRAIN } from './physics.js';

export const PISTE_HALF_WIDTH = 15;
export const GATE_COUNT = 8;

export const centerX = (z) => 45 * Math.sin(z * 0.008);

const FOREST_BLOCK = 150;
const FOREST_LENGTH = 95;
const ROCK_BLOCK = 210;
const ROCK_LENGTH = 130;

export const createWorld = (piste = 'park') => {
  const isPark = piste === 'park';
  const trees = [];
  const rocks = [];

  for (let i = 0; i < 420; i += 1) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const z = 24 + Math.random() * (TERRAIN.length - 60);
    const x = centerX(z) + side * (PISTE_HALF_WIDTH + 2 + Math.random() * 54);
    if (z % FOREST_BLOCK > FOREST_LENGTH) continue;
    if (Math.random() < 0.3) continue;
    trees.push({ x, z, scale: 0.7 + Math.random() * 0.8 });
  }

  if (isPark) {
    for (let i = 0; i < 90; i += 1) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const z = 24 + Math.random() * (TERRAIN.length - 60);
      const x = centerX(z) + side * (PISTE_HALF_WIDTH + 4 + Math.random() * 44);
      if (z % ROCK_BLOCK > ROCK_LENGTH) continue;
      if (Math.random() < 0.4) continue;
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

  const ramps = isPark
    ? [
        { z: 280, length: 10, width: 5, height: 1.2, offset: -4 },
        { z: 430, length: 14, width: 6, height: 2.0, offset: 0 },
        { z: 700, length: 24, width: 8, height: 3.8, offset: 0 },
        { z: 960, length: 18, width: 7, height: 1.1, offset: 0, profile: 'roller' },
        { z: 1040, length: 12, width: 6, height: 1.8, offset: -3 },
        { z: 1160, length: 20, width: 8, height: 1.4, offset: 0, profile: 'roller' },
        { z: 1300, length: 16, width: 7, height: 2.6, offset: 3 },
        { z: 1450, length: 10, width: 5, height: 1.4, offset: 0 },
      ].map((ramp) => ({ ...ramp, x: centerX(ramp.z + ramp.length / 2) + ramp.offset }))
    : [];

  const rails = isPark
    ? [
        { z: 560, length: 20, height: 0.9, offset: 0 },
        { z: 900, length: 25, height: 1.1, offset: -2 },
        { z: 1190, length: 18, height: 0.8, offset: 4 },
        { z: 1390, length: 12, height: 1.0, offset: -4 },
      ].map((rail) => ({ ...rail, x: centerX(rail.z + rail.length / 2) + rail.offset }))
    : [];

  const boxes = isPark
    ? [
        { z: 500, length: 8, width: 3, height: 0.8, offset: -5 },
        { z: 820, length: 10, width: 3, height: 0.9, offset: 4 },
        { z: 1080, length: 10, width: 3, height: 0.9, offset: 4 },
        { z: 1220, length: 8, width: 3, height: 0.8, offset: 0 },
        { z: 1480, length: 12, width: 4, height: 1.0, offset: -4 },
      ].map((box) => ({ ...box, x: centerX(box.z + box.length / 2) + box.offset }))
    : [];

  if (isPark) {
    for (const rail of rails) {
      ramps.push({ x: rail.x, z: rail.z - 5, length: 4, width: 3, height: 0.6, offset: 0 });
    }
  }

  return { trees, rocks, gates, ramps, rails, boxes, piste };
};
