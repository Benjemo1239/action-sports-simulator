export const TERRAIN = {
  width: 260,
  length: 1700,
  slope: 0.18,
  finishZ: 1560,
  startZ: 6,
};

const TERRAIN_PROFILES = {
  alpine: { slope: 0.18, xFreq: 0.045, zFreq: 0.035, waveA: 3, mixedFreq: 0.02, mixedZ: 0.02, waveB: 5 },
  glacier: { slope: 0.205, xFreq: 0.031, zFreq: 0.027, waveA: 2.2, mixedFreq: 0.013, mixedZ: 0.024, waveB: 3.8 },
  forest: { slope: 0.155, xFreq: 0.055, zFreq: 0.042, waveA: 3.2, mixedFreq: 0.03, mixedZ: 0.017, waveB: 4.5 },
  sunset: { slope: 0.175, xFreq: 0.035, zFreq: 0.04, waveA: 2.4, mixedFreq: 0.019, mixedZ: 0.027, waveB: 6.2 },
};

export const terrainHeight = (x, z, mapId = 'alpine') => {
  const profile = TERRAIN_PROFILES[mapId] ?? TERRAIN_PROFILES.alpine;
  return -z * profile.slope +
    Math.sin(x * profile.xFreq) * Math.cos(z * profile.zFreq) * profile.waveA +
    Math.sin(x * profile.mixedFreq + z * profile.mixedZ) * profile.waveB;
};

const GRAVITY = 12;
const AIR_DENSITY = 1.2;
const DRAG_AREA = 0.35;
const MASS = 85;
const DRAG = (0.5 * AIR_DENSITY * DRAG_AREA) / MASS;
const FRICTION_KINETIC = 0.04;
const FRICTION_STATIC = 0.06;
const THRUST = 1.5;
const BRAKE = 6;
const STEER_RATE = 1.9;
const STAND_STILL = 0.05;
const JUMP_VELOCITY = 6;
const FLIP_RATE = 6;
const SPIN_RATE = 5;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const RAMP_SHOULDER = 0.8;

export const surfaceCenterAt = (surface, z) => (surface.centerAt ? surface.centerAt(z) : surface.x);

export const surfaceLaunchHeadingAt = (surface, z, x, speed, vy, height, fallback = 0) => {
  if (!surface.centerAt) return fallback;
  const flightTime = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, height))) / GRAVITY;
  const distance = Math.max(4, speed * flightTime);
  const targetX = surface.centerAt(z + distance);
  return Math.atan2(targetX - x, distance);
};

export const railCenterAt = (rail, z) => {
  const progress = clamp((z - rail.z) / rail.length, 0, 1);
  return surfaceCenterAt(rail, z) + Math.sin(progress * Math.PI) * 0.6;
};

const rampLateral = (ramp, x, z) => {
  const distance = Math.abs(x - surfaceCenterAt(ramp, z));
  const halfWidth = ramp.width / 2;
  const lateral = distance <= halfWidth ? 1 : Math.max(0, 1 - (distance - halfWidth) / RAMP_SHOULDER);
  return lateral * lateral * (3 - 2 * lateral);
};

export const rampHeightAt = (ramp, z, x = surfaceCenterAt(ramp, z)) => {
  const progress = clamp((z - ramp.z) / ramp.length, 0, 1);
  let height;
  if (ramp.profile === 'roller') {
    height = progress === 0 || progress === 1 ? 0 : ramp.height * Math.sin(progress * Math.PI);
  } else {
    height = ramp.height * progress * progress;
  }
  return height * rampLateral(ramp, x, z);
};

export const rampSlopeAt = (ramp, z, x = surfaceCenterAt(ramp, z)) => {
  const progress = clamp((z - ramp.z) / ramp.length, 0, 1);
  const slope = ramp.profile === 'roller'
    ? (ramp.height * Math.PI * Math.cos(progress * Math.PI)) / ramp.length
    : (2 * ramp.height * progress) / ramp.length;
  return slope * rampLateral(ramp, x, z);
};

export const createRun = (mapId = 'alpine') => ({
  mapId,
  x: 0,
  z: TERRAIN.startZ,
  heading: 0,
  speed: 0,
  time: 0,
  started: false,
  finished: false,
  stun: 0,
  nextGate: 0,
  gatesPassed: 0,
  yOffset: 0,
  vy: 0,
  airborne: false,
  flip: 0,
  spin: 0,
  grab: null,
  slide: null,
  onRamp: null,
  grinding: null,
  lastTrick: null,
});

const RESPAWN_DISTANCE = 10;

const resetAfterCrash = (state, obstacles = []) => {
  const x = clamp(state.x, -TERRAIN.width / 2 + 4, TERRAIN.width / 2 - 4);
  let z = Math.max(TERRAIN.startZ, state.z - RESPAWN_DISTANCE);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const blocked = obstacles.some((obstacle) => {
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      const radius = obstacle.radius + 0.5;
      return dx * dx + dz * dz < radius * radius;
    });
    if (!blocked) break;
    z = Math.max(TERRAIN.startZ, z - 4);
  }
  Object.assign(state, {
    x,
    z,
    heading: 0,
    speed: 0,
    yOffset: 0,
    vy: 0,
    airborne: false,
    flip: 0,
    spin: 0,
    grab: null,
    slide: null,
    onRamp: null,
    grinding: null,
    stun: 1,
    lastTrick: null,
  });
};

export const stepRun = (state, input, dt, obstacles = [], gates = [], ramps = [], rails = [], tuning = {}) => {
  const steerRate = tuning.steerRate ?? STEER_RATE;
  const thrustForce = tuning.thrust ?? THRUST;
  const frictionKinetic = tuning.frictionKinetic ?? FRICTION_KINETIC;
  const frictionStatic = tuning.frictionStatic ?? FRICTION_STATIC;
  const jumpVelocity = tuning.jumpVelocity ?? JUMP_VELOCITY;
  if (state.finished) return;

  if (state.stun > 0) state.stun = Math.max(0, state.stun - dt);
  const stunned = state.stun > 0;

  if (!state.started && (input.throttle || input.brake || input.jump || state.speed !== 0)) state.started = true;
  if (state.started) state.time += dt;

  if (state.grinding) {
    state.grab = null;
    state.slide = input.grab1 && tuning.slide1
      ? tuning.slide1
      : input.grab2 && tuning.slide2
        ? tuning.slide2
        : null;
    state.lastTrick = state.slide;
    const surface = state.grinding;
    state.x = railCenterAt(surface, state.z);
    state.z += state.speed * dt;
    state.yOffset = surface.height;
    state.speed = Math.max(0, state.speed - 0.5 * dt);
    if (state.z > surface.z + surface.length) {
      state.grinding = null;
      state.airborne = true;
      state.vy = 0;
    }
  } else if (state.airborne) {
    const previousYOffset = state.yOffset;
    state.vy -= GRAVITY * dt;
    state.yOffset += state.vy * dt;
    if (input.throttle) state.flip += FLIP_RATE * dt;
    if (input.brake) state.flip -= FLIP_RATE * dt;
    if (input.left) state.spin += SPIN_RATE * dt;
    if (input.right) state.spin -= SPIN_RATE * dt;
    state.grab = null;
    if (input.grab1 && tuning.grab1) state.grab = tuning.grab1;
    if (input.grab2 && tuning.grab2) state.grab = tuning.grab2;
    if (input.grab3 && tuning.grab3) state.grab = tuning.grab3;
    if (input.grab4 && tuning.grab4) state.grab = tuning.grab4;
    state.speed = Math.max(0, state.speed - DRAG * state.speed * state.speed * dt);
    state.x += Math.sin(state.heading) * state.speed * dt;
    state.z += Math.cos(state.heading) * state.speed * dt;
    state.x = clamp(state.x, -TERRAIN.width / 2 + 4, TERRAIN.width / 2 - 4);
    state.z = clamp(state.z, 0, TERRAIN.length - 4);
    const rail = rails.find((r) => {
      const crossedRail =
        state.vy < 0 &&
        previousYOffset >= r.height - 0.5 &&
        state.yOffset <= r.height + 0.3;
      return (
        crossedRail &&
        Math.abs(state.x - railCenterAt(r, state.z)) <= 1 &&
        state.z >= r.z &&
        state.z <= r.z + r.length
      );
    });
    if (rail) {
      state.grinding = rail;
      state.airborne = false;
      state.yOffset = rail.height;
      state.vy = 0;
      state.x = railCenterAt(rail, state.z);
      state.flip = 0;
      state.spin = 0;
      state.grab = null;
      state.slide = null;
      state.lastTrick = null;
    } else if (state.yOffset <= 0) {
      state.yOffset = 0;
      state.vy = 0;
      state.airborne = false;
      const twoPi = Math.PI * 2;
      const flipRest = Math.abs(state.flip - Math.round(state.flip / twoPi) * twoPi);
      const roundedSpin = Math.round(state.spin / Math.PI) * Math.PI;
      const spinRest = Math.abs(state.spin - roundedSpin);
      if (flipRest > Math.PI / 4 || spinRest > Math.PI / 4) {
        resetAfterCrash(state, obstacles);
      } else {
        const flips = Math.round(Math.abs(state.flip) / twoPi);
        const halfSpins = Math.round(Math.abs(roundedSpin) / Math.PI);
        const carriedTrick = state.lastTrick;
        const trickParts = carriedTrick ? [carriedTrick] : [];
        if (flips > 0) trickParts.push(flips === 1 ? state.flip > 0 ? 'Frontflip' : 'Backflip' : `${flips}× Flip`);
        if (halfSpins > 0) {
          trickParts.push(`${halfSpins * 180}° Spin`);
          if (halfSpins % 2 === 1) trickParts.push('Switch');
        }
        if (state.grab) trickParts.push(state.grab);
        state.lastTrick = trickParts.length ? trickParts.join(' + ') : null;
        state.heading += roundedSpin;
        state.flip = Math.round(state.flip / twoPi) * twoPi;
        state.spin = 0;
        state.grab = null;
        state.slide = null;
      }
    }
  } else {
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const steerAuthority = stunned
      ? 0
      : Math.min(Math.abs(state.speed) / 6, 1) / (1 + Math.abs(state.speed) * 0.025);

    const ds = 0.5;
    const dhDx =
      (terrainHeight(state.x + ds, state.z, state.mapId) - terrainHeight(state.x - ds, state.z, state.mapId)) / (2 * ds);
    const dhDz =
      (terrainHeight(state.x, state.z + ds, state.mapId) - terrainHeight(state.x, state.z - ds, state.mapId)) / (2 * ds);
    const grade = dhDx * Math.sin(state.heading) + dhDz * Math.cos(state.heading);
    const cosSlope = 1 / Math.sqrt(1 + grade * grade);
    const sinSlope = grade * cosSlope;

    const gravity = -GRAVITY * sinSlope;
    const drag = -DRAG * state.speed * Math.abs(state.speed);
    const thrust = input.throttle && !stunned ? thrustForce : 0;
    const normalForce = GRAVITY * cosSlope;

    let acceleration;
    if (Math.abs(state.speed) > STAND_STILL) {
      const direction = Math.sign(state.speed);
      const friction = -frictionKinetic * normalForce * direction;
      let brake = 0;
      if (input.brake && !stunned) brake = state.speed > 0 ? -BRAKE : -6;
      acceleration = gravity + drag + thrust + friction + brake;
      if (stunned) acceleration -= direction * 6;
    } else {
      if (input.brake && !stunned) {
        state.speed = Math.max(state.speed - 6 * dt, -8);
        acceleration = 0;
      } else {
        let resting = gravity + thrust;
        if (input.brake) {
          resting -= Math.sign(resting) * Math.min(BRAKE, Math.abs(resting));
        }
        if (Math.abs(resting) <= frictionStatic * normalForce) {
          state.speed = 0;
          acceleration = 0;
        } else {
          const direction = Math.sign(resting);
          acceleration = resting - direction * frictionKinetic * normalForce;
          if (Math.sign(acceleration) !== direction) {
            state.speed = 0;
            acceleration = 0;
          }
        }
      }
    }

    let nextSpeed = state.speed + acceleration * dt;
    if (Math.sign(nextSpeed) !== Math.sign(state.speed) && state.speed !== 0) nextSpeed = 0;
    state.speed = Math.max(nextSpeed, -8);

    const rollDirection = state.speed < 0 ? -1 : 1;
    state.heading += steerInput * steerRate * steerAuthority * rollDirection * dt;
    state.x += Math.sin(state.heading) * state.speed * dt;
    state.z += Math.cos(state.heading) * state.speed * dt;
    state.x = clamp(state.x, -TERRAIN.width / 2 + 4, TERRAIN.width / 2 - 4);
    state.z = clamp(state.z, 0, TERRAIN.length - 4);

    const ramp = ramps.find((r) => {
      const center = surfaceCenterAt(r, state.z);
      return (
        Math.abs(state.x - center) <= r.width / 2 + RAMP_SHOULDER &&
        state.z >= r.z &&
        state.z <= r.z + r.length
      );
    });
    if (ramp) {
      state.onRamp = ramp;
      state.yOffset = rampHeightAt(ramp, state.z, state.x);
    } else if (state.onRamp) {
      const leftRamp = state.onRamp;
      state.onRamp = null;
      const launchZ = leftRamp.z + leftRamp.length;
      const launchHeight = rampHeightAt(leftRamp, launchZ, state.x);
      const launchVelocity = state.speed * rampSlopeAt(leftRamp, launchZ, state.x) * 1.2;
      if (leftRamp.profile !== 'roller' && state.z > launchZ - 0.6 && state.speed > 4 && launchVelocity > 0) {
        state.heading = surfaceLaunchHeadingAt(
          leftRamp,
          launchZ,
          state.x,
          state.speed,
          launchVelocity,
          launchHeight,
          state.heading,
        );
        state.airborne = true;
        state.vy = launchVelocity;
        state.yOffset = launchHeight;
        state.slide = null;
        state.lastTrick = null;
      } else {
        state.yOffset = 0;
      }
    } else {
      state.yOffset = 0;
    }

    if (input.jump && state.speed > 3 && !stunned) {
      state.airborne = true;
      state.vy = jumpVelocity;
      state.slide = null;
      state.lastTrick = null;
    }
  }

  if (!state.airborne && !state.grinding && !stunned && state.speed > 2) {
    for (const obstacle of obstacles) {
      const dx = state.x - obstacle.x;
      const dz = state.z - obstacle.z;
      const radius = obstacle.radius + 0.5;
      if (dx * dx + dz * dz < radius * radius) {
        resetAfterCrash(state, obstacles);
        break;
      }
    }
  }

  if (state.nextGate < gates.length) {
    const gate = gates[state.nextGate];
    if (state.z >= gate.z) {
      if (Math.abs(state.x - gate.x) <= gate.halfWidth) state.gatesPassed += 1;
      state.nextGate += 1;
    }
  }

  if (state.z >= TERRAIN.finishZ) state.finished = true;
};
