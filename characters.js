import * as THREE from 'three';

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
  body.rotation.y = ski ? 0 : Math.PI / 2;
  group.add(equipment, body);

  const primary = standardMaterial(palette.primary, { roughness: 0.68 });
  const secondary = standardMaterial(palette.secondary, { roughness: 0.78 });
  const accent = standardMaterial(palette.accent, { roughness: 0.62 });
  const pants = standardMaterial(palette.pants, { roughness: 0.86 });
  const skin = standardMaterial(palette.skin, { roughness: 0.72 });
  const dark = standardMaterial('#11151d', { roughness: 0.58 });
  const headwear = standardMaterial(palette.headwear, { roughness: 0.48, metalness: 0.08 });
  const goggles = standardMaterial(palette.goggles, { roughness: 0.12, metalness: 0.82 });
  const lensGlint = standardMaterial('#ffffff', { roughness: 0.08, metalness: 0.65, emissive: '#9defff', emissiveIntensity: 0.18 });

  const torso = new THREE.Group();
  torso.name = 'rider-torso';
  torso.position.y = 0.88;
  body.add(torso);
  const hoodie = addMesh(torso, new THREE.CapsuleGeometry(0.29, 0.38, 5, 10), primary, [0, 0.18, 0]);
  hoodie.scale.set(1.14, 1, 0.88);
  addMesh(torso, new THREE.BoxGeometry(0.42, 0.20, 0.08), secondary, [0, 0.02, 0.255]);
  addMesh(torso, new THREE.BoxGeometry(0.20, 0.055, 0.025), accent, [0, 0.22, 0.285]);
  const hood = addMesh(torso, new THREE.SphereGeometry(0.23, 14, 10), secondary, [0, 0.52, -0.13]);
  hood.scale.set(1.12, 0.72, 1);

  const head = new THREE.Group();
  head.name = 'rider-head';
  head.position.set(0, 0.72, 0.02);
  torso.add(head);
  addMesh(head, new THREE.SphereGeometry(0.18, 16, 12), skin);
  if (ski) {
    const helmet = addMesh(head, new THREE.SphereGeometry(0.225, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), headwear, [0, 0.075, -0.015]);
    helmet.scale.set(1.04, 0.92, 1.04);
    addMesh(head, new THREE.BoxGeometry(0.30, 0.055, 0.08), secondary, [0, 0.15, 0.15]);
  } else {
    addMesh(head, new THREE.CylinderGeometry(0.205, 0.22, 0.18, 16), headwear, [0, 0.12, -0.01]);
    addMesh(head, new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), headwear, [0, 0.20, -0.01]);
    addMesh(head, new THREE.BoxGeometry(0.34, 0.045, 0.07), accent, [0, 0.075, 0.17]);
  }
  addMesh(head, new THREE.BoxGeometry(0.35, 0.13, 0.075), goggles, [0, 0.025, 0.175], [-0.08, 0, 0]);
  addMesh(head, new THREE.BoxGeometry(0.12, 0.035, 0.012), lensGlint, [-0.07, 0.055, 0.218], [-0.08, 0, 0]);
  addMesh(head, new THREE.BoxGeometry(0.29, 0.105, 0.065), secondary, [0, -0.105, 0.16]);
  addMesh(head, new THREE.BoxGeometry(0.31, 0.035, 0.07), accent, [0, -0.055, 0.17]);

  const arms = {};
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.name = `rider-arm-${side}`;
    shoulder.position.set(side * 0.31, 0.43, 0);
    torso.add(shoulder);
    const upper = addMesh(shoulder, new THREE.CapsuleGeometry(0.085, 0.22, 4, 8), primary, [0, -0.15, 0]);
    upper.scale.set(1.08, 1, 1);
    const elbow = new THREE.Group();
    elbow.position.y = -0.30;
    shoulder.add(elbow);
    addMesh(elbow, new THREE.CapsuleGeometry(0.075, 0.18, 4, 8), primary, [0, -0.13, 0]);
    addMesh(elbow, new THREE.SphereGeometry(0.09, 12, 8), dark, [0, -0.30, 0.02]);
    arms[side] = { shoulder, elbow };
  }

  const legs = {};
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.name = `rider-leg-${side}`;
    hip.position.set(side * (ski ? 0.15 : 0.28), 0.78, 0);
    body.add(hip);
    const thigh = addMesh(hip, new THREE.CapsuleGeometry(0.125, 0.22, 4, 8), pants, [0, -0.17, 0]);
    thigh.scale.set(1.12, 1, 1.08);
    const knee = new THREE.Group();
    knee.position.y = -0.36;
    hip.add(knee);
    const shin = addMesh(knee, new THREE.CapsuleGeometry(0.105, 0.20, 4, 8), pants, [0, -0.16, 0]);
    shin.scale.set(1.08, 1, 1.05);
    addMesh(knee, new THREE.BoxGeometry(0.17, 0.13, 0.32), dark, [0, -0.36, 0.08]);
    addMesh(knee, new THREE.BoxGeometry(0.18, 0.045, 0.34), accent, [0, -0.295, 0.08]);
    legs[side] = { hip, knee };
  }

  const scarfSegments = [];
  const scarf = new THREE.Group();
  scarf.position.set(0, 0.52, -0.18);
  torso.add(scarf);
  for (let index = 0; index < 5; index += 1) {
    const segment = addMesh(
      scarf,
      new THREE.BoxGeometry(0.18 - index * 0.012, 0.065, 0.25),
      index % 2 === 0 ? accent : secondary,
      [0, -index * 0.035, -index * 0.22],
    );
    scarfSegments.push(segment);
  }

  const strings = [];
  for (const side of [-1, 1]) {
    const string = addMesh(torso, new THREE.BoxGeometry(0.025, 0.28, 0.025), accent, [side * 0.09, 0.16, 0.29]);
    strings.push({ object: string, side });
  }

  let board = null;
  if (ski) {
    equipment.add(createSkis(palette));
  } else {
    board = createSnowboard(palette);
    equipment.add(board);
  }

  const update = (time, speed, state = {}, input = {}, dt = 1 / 60) => {
    const velocity = Math.abs(Number.isFinite(speed) ? speed : state.speed || 0);
    const speedFactor = THREE.MathUtils.clamp(velocity / 24, 0, 1);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const airborne = Boolean(state.airborne);
    const grinding = Boolean(state.grinding);
    const grabbing = airborne && Boolean(state.grab);
    const stunned = (state.stun || 0) > 0;
    const tuck = airborne ? 1 : grinding ? 0.45 : 0;
    const crouch = ski ? 0.18 : 0.34;
    const bob = airborne ? 0 : Math.sin(time * 9) * 0.012 * speedFactor;

    body.position.y = damp(body.position.y, bob, 12, dt);
    body.rotation.x = damp(body.rotation.x, airborne ? -0.12 : speedFactor * 0.055, 8, dt);
    body.rotation.y = damp(body.rotation.y, (ski ? 0 : Math.PI / 2) - (ski ? 0 : steer * speedFactor * 0.10), 10, dt);
    body.rotation.z = damp(body.rotation.z, -steer * speedFactor * 0.20 + (grabbing ? 0.12 : 0), 10, dt);
    torso.rotation.x = damp(torso.rotation.x, airborne ? -0.18 : crouch * 0.22 + speedFactor * 0.06, 9, dt);
    torso.rotation.z = damp(torso.rotation.z, -steer * speedFactor * 0.10, 9, dt);
    head.rotation.y = damp(head.rotation.y, steer * 0.14, 8, dt);
    head.rotation.x = damp(head.rotation.x, airborne ? -0.12 : 0, 8, dt);

    for (const side of [-1, 1]) {
      const arm = arms[side];
      let shoulderX = ski ? -0.12 : side === 1 ? -0.15 : 0.10;
      let shoulderZ = ski ? side * (0.88 + speedFactor * 0.22) : side === 1 ? -1.02 : 0.88;
      let elbowX = ski ? -0.24 : -0.42;
      shoulderZ -= steer * side * 0.12 * speedFactor;
      if (airborne) {
        shoulderX = -0.32;
        shoulderZ = side * 0.68;
        elbowX = -0.52;
      }
      if (grabbing) {
        const reachingSide = state.grab === 'Melon' || state.grab === 'Stalefish' ? -1 : 1;
        if (side === reachingSide) {
          shoulderX = -1.05;
          shoulderZ = side * 0.22;
          elbowX = -0.72;
        }
      }
      if (stunned) {
        shoulderX = 0.25;
        shoulderZ = side * 0.35;
        elbowX = -0.15;
      }
      arm.shoulder.rotation.x = damp(arm.shoulder.rotation.x, shoulderX, 12, dt);
      arm.shoulder.rotation.z = damp(arm.shoulder.rotation.z, shoulderZ, 12, dt);
      arm.elbow.rotation.x = damp(arm.elbow.rotation.x, elbowX, 12, dt);

      const leg = legs[side];
      const hipX = stunned ? 0.35 : -crouch - tuck * 0.72;
      const kneeX = stunned ? 0.18 : crouch * 1.65 + tuck * 1.18;
      leg.hip.rotation.x = damp(leg.hip.rotation.x, hipX, 11, dt);
      leg.hip.rotation.z = damp(leg.hip.rotation.z, side * (ski ? 0.08 : 0.035) * (1 - tuck), 10, dt);
      leg.knee.rotation.x = damp(leg.knee.rotation.x, kneeX, 11, dt);
    }

    if (board) {
      board.rotation.y = damp(board.rotation.y, steer * speedFactor * 0.52, 9, dt);
      board.position.x = damp(board.position.x, steer * speedFactor * 0.12, 9, dt);
    } else {
      equipment.rotation.y = damp(equipment.rotation.y, steer * speedFactor * 0.045, 9, dt);
    }

    scarfSegments.forEach((segment, index) => {
      const wave = Math.sin(time * 11 - index * 0.85) * (0.035 + speedFactor * 0.11);
      segment.rotation.x = damp(segment.rotation.x, -0.10 - speedFactor * 0.32 + wave, 10, dt);
      segment.rotation.z = damp(segment.rotation.z, wave * 0.85 + steer * 0.08, 10, dt);
    });
    strings.forEach(({ object, side }) => {
      const wave = Math.sin(time * 13 + side) * (0.04 + speedFactor * 0.12);
      object.rotation.x = damp(object.rotation.x, -0.18 - speedFactor * 0.38 + wave, 11, dt);
      object.rotation.z = damp(object.rotation.z, side * (0.08 + wave * 0.4), 11, dt);
    });
  };

  group.userData.characterRig = { mode: ski ? 'ski' : 'snowboard', body, equipment };
  return { group, body, equipment, update, mode: ski ? 'ski' : 'snowboard' };
};
