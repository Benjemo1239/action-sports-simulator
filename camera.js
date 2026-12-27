import * as THREE from 'three';
import { terrainHeight } from './physics.js';

const BASE_FOV = 60;
const MAX_FOV = 75;

export const createCameraRig = (camera) => {
  const forward = new THREE.Vector3();
  const desiredThird = new THREE.Vector3();
  const thirdPosition = new THREE.Vector3();
  const firstPosition = new THREE.Vector3();
  const desiredPosition = new THREE.Vector3();
  const thirdTarget = new THREE.Vector3();
  const firstTarget = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  let initialized = false;

  // Dynamic camera state
  let currentFov = BASE_FOV;
  let shakeTime = 0;
  let currentRoll = 0;
  let currentShakeX = 0;
  let currentShakeY = 0;

  const update = (state, dt, blend, input = {}) => {
    const sinH = Math.sin(state.heading);
    const cosH = Math.cos(state.heading);
    const groundY = terrainHeight(state.x, state.z, state.mapId);
    forward.set(sinH, 0, cosH);

    const speed = Math.abs(state.speed);
    const speedFactor = Math.min(speed / 30, 1);

    // Speed pulls camera back slightly
    const portrait = camera.aspect < 0.8;
    const backDistance = (portrait ? 7 : 9) + speedFactor * (portrait ? 1.5 : 2.5);
    const heightOffset = (portrait ? 3.6 : 4.5) + speedFactor * 0.8;

    desiredThird.set(
      state.x - forward.x * backDistance,
      groundY + heightOffset + state.yOffset,
      state.z - forward.z * backDistance,
    );
    const minY = terrainHeight(desiredThird.x, desiredThird.z, state.mapId) + 1.5;
    if (desiredThird.y < minY) desiredThird.y = minY;

    if (!initialized) {
      thirdPosition.copy(desiredThird);
      initialized = true;
    } else {
      thirdPosition.lerp(desiredThird, 1 - Math.pow(0.001, dt));
    }

    const viewHeading = state.heading + (state.airborne ? state.spin : 0);
    const viewSin = Math.sin(viewHeading);
    const viewCos = Math.cos(viewHeading);
    firstPosition.set(
      state.x - viewSin * 0.25,
      groundY + 1.75 + state.yOffset,
      state.z - viewCos * 0.25,
    );

    const eased = blend * blend * (3 - 2 * blend);
    desiredPosition.copy(thirdPosition).lerp(firstPosition, eased);

    // --- Camera shake from terrain roughness ---
    shakeTime += dt * (8 + speedFactor * 12);
    const ds = 0.5;
    const dhDx =
      (terrainHeight(state.x + ds, state.z, state.mapId) - terrainHeight(state.x - ds, state.z, state.mapId)) / (2 * ds);
    const dhDz =
      (terrainHeight(state.x, state.z + ds, state.mapId) - terrainHeight(state.x, state.z - ds, state.mapId)) / (2 * ds);
    const roughness = Math.min(Math.sqrt(dhDx * dhDx + dhDz * dhDz) * 2, 1);
    const shakeAmount = roughness * speedFactor * 0.08 * (1 - eased * 0.7);
    currentShakeX = Math.sin(shakeTime * 2.3) * shakeAmount;
    currentShakeY = Math.cos(shakeTime * 3.1) * shakeAmount * 0.6;

    camera.position.set(
      desiredPosition.x + currentShakeX,
      desiredPosition.y + currentShakeY,
      desiredPosition.z,
    );

    thirdTarget.set(state.x + forward.x * 6, groundY + 1.2, state.z + forward.z * 6);

    const pitch = 0.5 + Math.atan(dhDx * sinH + dhDz * cosH) * 0.5;
    firstTarget.set(
      firstPosition.x + viewSin * 20 * Math.cos(pitch),
      firstPosition.y - 20 * Math.sin(pitch),
      firstPosition.z + viewCos * 20 * Math.cos(pitch),
    );

    lookTarget.copy(thirdTarget).lerp(firstTarget, eased);
    camera.lookAt(lookTarget);

    // --- Camera roll from steering ---
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const steerAuthority = Math.min(speed / 6, 1);
    const targetRoll = -steerInput * 0.12 * steerAuthority * (1 - eased * 0.5);
    currentRoll = THREE.MathUtils.lerp(currentRoll, targetRoll, 1 - Math.pow(0.01, dt));
    if (Math.abs(currentRoll) > 0.001) camera.rotateZ(currentRoll);

    // --- FOV expansion with speed ---
    const targetFov = BASE_FOV + speedFactor * (MAX_FOV - BASE_FOV);
    currentFov = THREE.MathUtils.lerp(currentFov, targetFov, 1 - Math.pow(0.05, dt));
    if (Math.abs(camera.fov - currentFov) > 0.01) {
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }
  };

  const reset = (state, blend = 0) => {
    initialized = false;
    currentFov = BASE_FOV;
    currentRoll = 0;
    currentShakeX = 0;
    currentShakeY = 0;
    if (camera.fov !== BASE_FOV) {
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
    }
    update(state, 1 / 60, blend);
  };

  return { update, reset };
};
