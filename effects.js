import * as THREE from 'three';
import { terrainHeight } from './physics.js';
import { surfaceTypeAt } from './snow.js';

const MAX_TRACE_POINTS = 240;
const MAX_PARTICLES = 400;

// Dynamic ski/snowboard tracks that follow the terrain.
// Two ribbons (left/right ski or one board) that persist behind the player.
export const createTrackSystem = (scene) => {
  const group = new THREE.Group();
  group.name = 'tracks';
  scene.add(group);

  const traceMaterial = new THREE.MeshBasicMaterial({
    color: '#9fb8d4',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const traces = [];
  const maxTraces = 2;

  const ensureTrace = (index) => {
    while (traces.length <= index) {
      const positions = new Float32Array(MAX_TRACE_POINTS * 2 * 3);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setDrawRange(0, 0);
      const mesh = new THREE.Mesh(geometry, traceMaterial);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      group.add(mesh);
      traces.push({ mesh, positions, count: 0, lastX: null, lastZ: null });
    }
    return traces[index];
  };

  const addPoint = (trace, x, z, width, heading, mapId) => {
    if (trace.count >= MAX_TRACE_POINTS) {
      // Shift left to make room
      trace.positions.copyWithin(0, 6, trace.count * 6);
      trace.count -= 1;
    }
    const sinH = Math.sin(heading);
    const cosH = Math.cos(heading);
    const perpX = cosH * width;
    const perpZ = -sinH * width;
    const y = terrainHeight(x, z, mapId) + 0.02;
    const base = trace.count * 6;
    trace.positions[base] = x - perpX;
    trace.positions[base + 1] = y;
    trace.positions[base + 2] = z - perpZ;
    trace.positions[base + 3] = x + perpX;
    trace.positions[base + 4] = y;
    trace.positions[base + 5] = z + perpZ;
    trace.count += 1;
    trace.mesh.geometry.setDrawRange(0, Math.max(0, (trace.count - 1) * 6));
    trace.mesh.geometry.attributes.position.needsUpdate = true;
    trace.lastX = x;
    trace.lastZ = z;
  };

  const update = (state, dt, mode) => {
    if (state.airborne || state.grinding || state.stun > 0) return;
    const speed = Math.abs(state.speed);
    if (speed < 1.5) return;

    const width = mode === 'snowboard' ? 0.18 : 0.09;
    const spacing = 0.4;
    const dx = state.x - (state.lastTraceX ?? state.x);
    const dz = state.z - (state.lastTraceZ ?? state.z);
    if (dx * dx + dz * dz < spacing * spacing) return;

    if (mode === 'snowboard') {
      const trace = ensureTrace(0);
      addPoint(trace, state.x, state.z, width, state.heading, state.mapId);
    } else {
      const sinH = Math.sin(state.heading);
      const cosH = Math.cos(state.heading);
      const offset = 0.18;
      const left = ensureTrace(0);
      const right = ensureTrace(1);
      addPoint(left, state.x - cosH * offset, state.z + sinH * offset, width, state.heading, state.mapId);
      addPoint(right, state.x + cosH * offset, state.z - sinH * offset, width, state.heading, state.mapId);
    }
    state.lastTraceX = state.x;
    state.lastTraceZ = state.z;
  };

  const clear = () => {
    for (const trace of traces) {
      trace.count = 0;
      trace.lastX = null;
      trace.lastZ = null;
      trace.mesh.geometry.setDrawRange(0, 0);
    }
  };

  const dispose = () => {
    for (const trace of traces) {
      trace.mesh.geometry.dispose();
      group.remove(trace.mesh);
    }
    traces.length = 0;
    scene.remove(group);
  };

  return { update, clear, dispose };
};

// Snow spray particles: emitted when carving, braking, or landing.
// Affected by gravity, surface type, and speed.
export const createSnowSpray = (scene) => {
  const count = MAX_PARTICLES;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const lifetimes = new Float32Array(count);
  const sizes = new Float32Array(count);
  let cursor = 0;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));

  const material = new THREE.PointsMaterial({
    color: '#ffffff',
    size: 0.12,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);

  // Hide all initially
  for (let i = 0; i < count; i += 1) {
    positions[i * 3 + 1] = -9999;
    lifetimes[i] = 0;
  }

  const spawn = (x, y, z, baseVelX, baseVelY, baseVelZ, surfaceType, amount = 1) => {
    const isIce = surfaceType === 1;
    const isPowder = surfaceType === 2;
    const spread = isPowder ? 2.5 : isIce ? 0.8 : 1.5;
    const upBoost = isPowder ? 1.8 : isIce ? 0.4 : 1.0;
    for (let n = 0; n < amount; n += 1) {
      const i = cursor;
      cursor = (cursor + 1) % count;
      positions[i * 3] = x + (Math.random() - 0.5) * 0.3;
      positions[i * 3 + 1] = y + Math.random() * 0.1;
      positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
      velocities[i * 3] = baseVelX + (Math.random() - 0.5) * spread;
      velocities[i * 3 + 1] = baseVelY + Math.random() * upBoost;
      velocities[i * 3 + 2] = baseVelZ + (Math.random() - 0.5) * spread;
      lifetimes[i] = 0.4 + Math.random() * 0.6;
      sizes[i] = 0.06 + Math.random() * 0.12;
    }
  };

  const update = (dt) => {
    let anyActive = false;
    for (let i = 0; i < count; i += 1) {
      if (lifetimes[i] <= 0) continue;
      anyActive = true;
      lifetimes[i] -= dt;
      if (lifetimes[i] <= 0) {
        positions[i * 3 + 1] = -9999;
        continue;
      }
      velocities[i * 3 + 1] -= 9.8 * dt; // gravity
      positions[i * 3] += velocities[i * 3] * dt;
      positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
      positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
      // Fade out
      sizes[i] *= 0.98;
    }
    if (anyActive) {
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.size.needsUpdate = true;
      geometry.attributes.lifetime.needsUpdate = true;
    }
  };

  const clear = () => {
    for (let i = 0; i < count; i += 1) {
      lifetimes[i] = 0;
      positions[i * 3 + 1] = -9999;
    }
    geometry.attributes.position.needsUpdate = true;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
    scene.remove(points);
  };

  return { spawn, update, clear, dispose };
};
