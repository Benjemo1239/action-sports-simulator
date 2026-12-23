import { TERRAIN } from './physics.js';

export const PISTE_HALF_WIDTH = 15;
export const GATE_COUNT = 8;

const FOREST_BLOCK = 150;
const FOREST_LENGTH = 95;
const ROCK_BLOCK = 210;
const ROCK_LENGTH = 130;

export const createWorld = () => {
  const trees = [];
  const rocks = [];

  for (let i = 0; i < 420; i += 1) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * (PISTE_HALF_WIDTH + 2 + Math.random() * 54);
    const z = 24 + Math.random() * (TERRAIN.length - 60);
    if (z % FOREST_BLOCK > FOREST_LENGTH) continue;
    if (Math.random() < 0.3) continue;
    trees.push({ x, z, scale: 0.7 + Math.random() * 0.8 });
  }

  for (let i = 0; i < 90; i += 1) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * (PISTE_HALF_WIDTH + 4 + Math.random() * 44);
    const z = 24 + Math.random() * (TERRAIN.length - 60);
    if (z % ROCK_BLOCK > ROCK_LENGTH) continue;
    if (Math.random() < 0.4) continue;
    rocks.push({ x, z, scale: 0.4 + Math.random() * 1.1 });
  }

  const gates = [];
  for (let i = 0; i < GATE_COUNT; i += 1) {
    gates.push({ x: 0, z: 200 + i * (1200 / (GATE_COUNT - 1)), halfWidth: 4 });
  }

  return { trees, rocks, gates };
};
