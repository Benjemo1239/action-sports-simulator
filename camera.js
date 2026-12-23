import * as THREE from 'three';
import { terrainHeight } from './physics.js';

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

  const update = (state, dt, blend) => {
    const sinH = Math.sin(state.heading);
    const cosH = Math.cos(state.heading);
    const groundY = terrainHeight(state.x, state.z);
    forward.set(sinH, 0, cosH);

    desiredThird.set(state.x - forward.x * 9, groundY + 4.5 + state.yOffset, state.z - forward.z * 9);
    const minY = terrainHeight(desiredThird.x, desiredThird.z) + 1.5;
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
    camera.position.copy(desiredPosition);

    thirdTarget.set(state.x + forward.x * 6, groundY + 1.2, state.z + forward.z * 6);

    const ds = 0.5;
    const dhDx =
      (terrainHeight(state.x + ds, state.z) - terrainHeight(state.x - ds, state.z)) / (2 * ds);
    const dhDz =
      (terrainHeight(state.x, state.z + ds) - terrainHeight(state.x, state.z - ds)) / (2 * ds);
    const gradeForward = dhDx * sinH + dhDz * cosH;
    const pitch = 0.5 + Math.atan(gradeForward) * 0.5;
    firstTarget.set(
      firstPosition.x + viewSin * 20 * Math.cos(pitch),
      firstPosition.y - 20 * Math.sin(pitch),
      firstPosition.z + viewCos * 20 * Math.cos(pitch),
    );

    lookTarget.copy(thirdTarget).lerp(firstTarget, eased);
    camera.lookAt(lookTarget);
  };

  const reset = (state, blend = 0) => {
    initialized = false;
    update(state, 1 / 60, blend);
  };

  return { update, reset };
};
