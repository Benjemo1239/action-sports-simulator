
// MTB Physics – upgraded simulation
// Bikes: downhill, enduro, dirtjump

export const BIKE_CONFIGS = {
  downhill: {
    label: "Downhill",
    mass: 17.5,
    acceleration: 8.2,
    maxSpeed: 36,
    braking: 24,
    rollingResistance: 0.52,
    steering: 1.28,
    steeringAtSpeed: 0.68,
    grip: 1.12,
    stability: 1.28,
    wheelbase: 1.22,
    suspensionTravelFront: 0.20,
    suspensionTravelRear: 0.19,
    suspensionSpring: 30,
    suspensionDamping: 8.5,
    airControl: 0.52
  },

  enduro: {
    label: "Enduro",
    mass: 15.2,
    acceleration: 9.4,
    maxSpeed: 34,
    braking: 22,
    rollingResistance: 0.62,
    steering: 1.48,
    steeringAtSpeed: 0.82,
    grip: 1.0,
    stability: 1.0,
    wheelbase: 1.14,
    suspensionTravelFront: 0.16,
    suspensionTravelRear: 0.15,
    suspensionSpring: 36,
    suspensionDamping: 7.4,
    airControl: 0.72
  },

  dirtjump: {
    label: "Dirtjump",
    mass: 11.8,
    acceleration: 11.2,
    maxSpeed: 29,
    braking: 20,
    rollingResistance: 0.78,
    steering: 1.82,
    steeringAtSpeed: 1.02,
    grip: 0.91,
    stability: 0.78,
    wheelbase: 1.02,
    suspensionTravelFront: 0.105,
    suspensionTravelRear: 0.035,
    suspensionSpring: 47,
    suspensionDamping: 6.2,
    airControl: 1.0
  }
};

const clamp = (v, min, max) =>
  Math.max(min, Math.min(max, v));

const damp = (current, target, rate, dt) =>
  current + (target - current) *
  (1 - Math.exp(-rate * dt));

export function getBikeConfig(type = "downhill") {
  return BIKE_CONFIGS[type] || BIKE_CONFIGS.downhill;
}

export function setBikeType(state, type) {
  state.bikeType = BIKE_CONFIGS[type]
    ? type
    : "downhill";

  const bike = getBikeConfig(state.bikeType);

  state.suspensionFront =
    bike.suspensionTravelFront * 0.22;

  state.suspensionRear =
    bike.suspensionTravelRear * 0.22;

  state.suspensionFrontVelocity = 0;
  state.suspensionRearVelocity = 0;

  return state;
}

export function createRiderState() {
  return {
    x: 0,
    z: 8,
    y: 0,
    heading: 0,
    speed: 0,
    steer: 0,
    verticalVelocity: 0,
    grounded: true,
    lean: 0,

    bikeType: "downhill",

    suspensionFront: 0.044,
    suspensionRear: 0.042,

    suspensionFrontVelocity: 0,
    suspensionRearVelocity: 0,

    terrainPitch: 0,
    terrainRoll: 0,
    pitch: 0,
    airRotation: 0,
    airtime: 0,
    groundHeight: 0
  };
}

function sampleGround(world, x, z) {
  if (!world ||
      typeof world.heightAt !== "function") {
    return 0;
  }

  const value = world.heightAt(x, z);

  return Number.isFinite(value) ? value : 0;
}

function updateSuspension(
  state,
  bike,
  frontGround,
  rearGround,
  dt
) {
  const frontTravel = bike.suspensionTravelFront;
  const rearTravel = bike.suspensionTravelRear;

  const frontTarget = clamp(
    frontTravel * 0.22 +
    (state.groundHeight - frontGround) * 0.34,
    0,
    frontTravel * 0.92
  );

  const rearTarget = clamp(
    rearTravel * 0.22 +
    (state.groundHeight - rearGround) * 0.34,
    0,
    rearTravel * 0.92
  );

  const spring = bike.suspensionSpring;
  const damping = bike.suspensionDamping;

  state.suspensionFrontVelocity +=
    (frontTarget - state.suspensionFront) *
    spring * dt;

  state.suspensionFrontVelocity *=
    Math.exp(-damping * dt);

  state.suspensionFront +=
    state.suspensionFrontVelocity * dt;

  state.suspensionFront = clamp(
    state.suspensionFront,
    0,
    frontTravel
  );

  state.suspensionRearVelocity +=
    (rearTarget - state.suspensionRear) *
    spring * dt;

  state.suspensionRearVelocity *=
    Math.exp(-damping * dt);

  state.suspensionRear +=
    state.suspensionRearVelocity * dt;

  state.suspensionRear = clamp(
    state.suspensionRear,
    0,
    rearTravel
  );

  state.terrainPitch = clamp(
    Math.atan2(
      rearGround - frontGround,
      bike.wheelbase
    ),
    -0.65,
    0.65
  );

  state.pitch = damp(
    state.pitch,
    state.terrainPitch +
    (state.suspensionRear -
     state.suspensionFront) * 0.65,
    7,
    dt
  );
}

export function updateRider(
  state,
  input = {},
  world = {},
  dt = 1 / 60
) {
  const step = clamp(
    Number.isFinite(dt) ? dt : 1 / 60,
    0,
    1 / 20
  );

  if (step === 0) return state;

  const bike = getBikeConfig(state.bikeType);

  // Steering: left and right are intentionally correct.
  const targetSteer =
    (input.left ? 1 : 0) -
    (input.right ? 1 : 0);

  state.steer = damp(
    state.steer,
    targetSteer,
    7.5,
    step
  );

  const throttle = input.accelerate ? 1 : 0;
  const brake = input.brake ? 1 : 0;

  const forwardX = Math.sin(state.heading);
  const forwardZ = -Math.cos(state.heading);

  const probeDistance = bike.wheelbase * 0.5;

  const frontX =
    state.x + forwardX * probeDistance;

  const frontZ =
    state.z + forwardZ * probeDistance;

  const rearX =
    state.x - forwardX * probeDistance;

  const rearZ =
    state.z - forwardZ * probeDistance;

  const frontGround =
    sampleGround(world, frontX, frontZ);

  const rearGround =
    sampleGround(world, rearX, rearZ);

  const centerGround =
    sampleGround(world, state.x, state.z);

  state.groundHeight = centerGround;

  const slope = clamp(
    (rearGround - frontGround) / bike.wheelbase,
    -0.8,
    0.8
  );

  const gravityAlongTrail = slope * 9.81 * 0.48;

  // Acceleration and braking.
  state.speed +=
    throttle * bike.acceleration * step;

  state.speed -=
    brake * bike.braking * step;

  state.speed +=
    gravityAlongTrail * step;

  const rolling =
    bike.rollingResistance +
    Math.abs(state.speed) * 0.022;

  if (!throttle && !brake) {
    state.speed -=
      Math.sign(state.speed) * rolling * step;
  } else {
    state.speed -=
      Math.sign(state.speed) *
      rolling * 0.34 * step;
  }

  state.speed = clamp(
    state.speed,
    0,
    bike.maxSpeed
  );

  // Steering behaviour changes with speed and bike type.
  const speedFactor = clamp(state.speed / 9, 0, 1);

  const steerRate =
    bike.steering * (1 - speedFactor) +
    bike.steeringAtSpeed * speedFactor;

  const stabilityFactor =
    1 / Math.max(0.7, bike.stability);

  const steeringAmount =
    state.steer * steerRate * stabilityFactor;

  if (state.speed > 0.12) {
    state.heading +=
      steeringAmount *
      step *
      clamp(state.speed / 5, 0.22, 1.25);
  }

  const targetLean =
    -state.steer *
    clamp(state.speed / 34, 0, 0.42) *
    (1 / Math.max(0.75, bike.stability));

  state.lean = damp(
    state.lean,
    targetLean,
    5.5,
    step
  );

  // Move the bike.
  const moveX = Math.sin(state.heading);
  const moveZ = -Math.cos(state.heading);

  state.x += moveX * state.speed * step;
  state.z += moveZ * state.speed * step;

  // Sample terrain beneath both wheels again.
  const newFrontGround = sampleGround(
    world,
    state.x + moveX * probeDistance,
    state.z + moveZ * probeDistance
  );

  const newRearGround = sampleGround(
    world,
    state.x - moveX * probeDistance,
    state.z - moveZ * probeDistance
  );

  const newGround = sampleGround(
    world,
    state.x,
    state.z
  );

  state.groundHeight = newGround;

  updateSuspension(
    state,
    bike,
    newFrontGround,
    newRearGround,
    step
  );

  // Jump and gravity.
  if (
    state.y > newGround + 0.08 ||
    state.verticalVelocity > 0
  ) {
    state.verticalVelocity -= 18 * step;
    state.y += state.verticalVelocity * step;

    if (state.y <= newGround) {
      state.y = newGround;
      state.verticalVelocity = 0;
      state.grounded = true;
      state.airtime = 0;
    } else {
      state.grounded = false;
      state.airtime += step;
    }
  } else {
    state.y = newGround;
    state.grounded = true;
    state.verticalVelocity = 0;
    state.airtime = 0;
  }

  if (!state.grounded) {
    state.pitch = damp(
      state.pitch,
      state.terrainPitch,
      2.4 * bike.airControl + 1,
      step
    );
  }

  return state;
}
