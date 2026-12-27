import * as THREE from 'three';
import { getWeatherProfile } from './weather-profiles.js';

const randomBetween = (min, max) => min + Math.random() * (max - min);

export const createSnowWeather = (scene, mapId, { reducedMotion = false, coarsePointer = false } = {}) => {
  const profile = getWeatherProfile(mapId, reducedMotion, coarsePointer);
  const positions = new Float32Array(profile.count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));

  for (let i = 0; i < profile.count; i += 1) {
    const offset = i * 3;
    positions[offset] = randomBetween(-22, 22);
    positions[offset + 1] = randomBetween(2, 26);
    positions[offset + 2] = randomBetween(-34, 22);
  }
  geometry.attributes.position.needsUpdate = true;

  const material = new THREE.PointsMaterial({
    color: '#f5fbff',
    size: profile.size,
    sizeAttenuation: true,
    transparent: true,
    opacity: profile.opacity,
    depthWrite: false,
    fog: true,
  });
  const flakes = new THREE.Points(geometry, material);
  flakes.name = 'ambient-snowfall';
  flakes.frustumCulled = false;
  flakes.renderOrder = 1;
  scene.add(flakes);

  const update = (dt, center) => {
    flakes.position.set(center.x, center.y, center.z);
    const step = Math.min(dt, 0.05);
    for (let i = 0; i < profile.count; i += 1) {
      const offset = i * 3;
      positions[offset] -= profile.windX * step;
      positions[offset + 1] -= profile.fallSpeed * step;
      positions[offset + 2] -= profile.windZ * step;
      if (positions[offset + 1] < -2 || Math.abs(positions[offset]) > 25 || positions[offset + 2] < -38 || positions[offset + 2] > 26) {
        positions[offset] = randomBetween(-22, 22);
        positions[offset + 1] = randomBetween(16, 28);
        positions[offset + 2] = randomBetween(-34, 22);
      }
    }
    if (profile.count > 0) geometry.attributes.position.needsUpdate = true;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
    scene.remove(flakes);
  };

  return { update, dispose, count: profile.count };
};
