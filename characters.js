import * as THREE from 'three';
import { createSpriteBody } from './sprites.js';

const PALETTES = {
  ski: {
    primary: '#ff5a36',
    secondary: '#171a22',
    accent: '#ffd34e',
    pants: '#252b3a',
    skin: '#d99a78',
    headwear: '#f4f7fb',
    goggles: '#8deaff',
    equipment: '#20242e',
    equipmentAccent: '#ff8a4c',
  },
  snowboard: {
    primary: '#20d9c2',
    secondary: '#7652d8',
    accent: '#ffcf4a',
    pants: '#292640',
    skin: '#c98e6c',
    headwear: '#7652d8',
    goggles: '#d7b5ff',
    equipment: '#20d9c2',
    equipmentAccent: '#ffcf4a',
  },
};

const standardMaterial = (color, options = {}) => new THREE.MeshStandardMaterial({
  color,
  roughness: 0.72,
  metalness: 0,
  ...options,
});

const addMesh = (parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) => {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(...position);
  object.rotation.set(...rotation);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
};

const damp = (current, target, lambda, dt) => THREE.MathUtils.lerp(
  current,
  target,
  1 - Math.exp(-lambda * Math.max(dt, 0.001)),
);

const createSkis = (palette) => {
  const group = new THREE.Group();
  group.name = 'twin-tip-skis';
  const skiMaterial = standardMaterial(palette.equipment, { roughness: 0.42, metalness: 0.18 });
  const tipMaterial = standardMaterial(palette.equipmentAccent, { roughness: 0.38, metalness: 0.12 });
  const bindingMaterial = standardMaterial('#11151d', { roughness: 0.55 });
  for (const side of [-1, 1]) {
    const ski = new THREE.Group();
    ski.position.set(side * 0.22, 0.07, 0);
    addMesh(ski, new THREE.BoxGeometry(0.19, 0.055, 1.72), skiMaterial);
    addMesh(ski, new THREE.BoxGeometry(0.19, 0.055, 0.48), tipMaterial, [0, 0.09, 1.06], [-0.48, 0, 0]);
    addMesh(ski, new THREE.BoxGeometry(0.19, 0.055, 0.42), tipMaterial, [0, 0.075, -1.04], [0.48, 0, 0]);
    addMesh(ski, new THREE.BoxGeometry(0.20, 0.018, 0.65), tipMaterial, [0, 0.037, 0.18]);
    addMesh(ski, new THREE.BoxGeometry(0.23, 0.10, 0.20), bindingMaterial, [0, 0.09, 0.24]);
    addMesh(ski, new THREE.BoxGeometry(0.23, 0.10, 0.20), bindingMaterial, [0, 0.09, -0.24]);
    group.add(ski);
  }
  return group;
};

const createSnowboard = (palette) => {
  const board = new THREE.Group();
  board.name = 'freestyle-snowboard';
  board.position.y = 0.07;
  const base = standardMaterial(palette.equipment, { roughness: 0.38, metalness: 0.16 });
  const accent = standardMaterial(palette.equipmentAccent, { roughness: 0.35, metalness: 0.12 });
  const secondary = standardMaterial(palette.secondary, { roughness: 0.42, metalness: 0.12 });
  const binding = standardMaterial('#141822', { roughness: 0.5 });
  addMesh(board, new THREE.BoxGeometry(0.42, 0.06, 1.34), base);
  addMesh(board, new THREE.BoxGeometry(0.42, 0.06, 0.40), secondary, [0, 0.085, 0.82], [-0.48, 0, 0]);
  addMesh(board, new THREE.BoxGeometry(0.42, 0.06, 0.40), secondary, [0, 0.085, -0.82], [0.48, 0, 0]);
  addMesh(board, new THREE.BoxGeometry(0.43, 0.018, 0.22), accent, [0, 0.04, 0]);
  addMesh(board, new THREE.BoxGeometry(0.43, 0.018, 0.12), accent, [0, 0.04, 0.48]);
  addMesh(board, new THREE.BoxGeometry(0.43, 0.018, 0.12), accent, [0, 0.04, -0.48]);
  addMesh(board, new THREE.BoxGeometry(0.30, 0.11, 0.20), binding, [0, 0.10, 0.34]);
  addMesh(board, new THREE.BoxGeometry(0.30, 0.11, 0.20), binding, [0, 0.10, -0.34]);
  return board;
};

export const createCharacterRig = (mode = 'ski') => {
  const ski = mode !== 'snowboard';
  const palette = ski ? PALETTES.ski : PALETTES.snowboard;
  const group = new THREE.Group();
  const equipment = new THREE.Group();
  equipment.name = 'rider-equipment';
  const body = new THREE.Group();
  body.name = 'rider-body';
  group.add(equipment, body);

  const spriteBody = createSpriteBody(mode);
  body.add(spriteBody.group);

  let board = null;
  if (ski) {
    equipment.add(createSkis(palette));
  } else {
    board = createSnowboard(palette);
    equipment.add(board);
  }

  const update = (time, speed, state = {}, input = {}, dt = 1 / 60) => {
    spriteBody.update(time, speed, state, input, dt);
    const velocity = Math.abs(Number.isFinite(speed) ? speed : state.speed || 0);
    const speedFactor = THREE.MathUtils.clamp(velocity / 24, 0, 1);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    if (board) {
      board.rotation.y = damp(board.rotation.y, steer * speedFactor * 0.52, 9, dt);
      board.position.x = damp(board.position.x, steer * speedFactor * 0.12, 9, dt);
    } else {
      equipment.rotation.y = damp(equipment.rotation.y, steer * speedFactor * 0.045, 9, dt);
    }
  };

  group.userData.characterRig = { mode: ski ? 'ski' : 'snowboard', body, equipment, sprite: spriteBody };
  return { group, body, equipment, update, mode: ski ? 'ski' : 'snowboard', sprite: spriteBody };
};
