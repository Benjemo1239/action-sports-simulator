export const TERRAIN = {
  width: 260,
  length: 1700,
  slope: 0.16,
  finishZ: 1560,
  startZ: 6,
};

export const terrainHeight = (x, z) =>
  -z * TERRAIN.slope +
  Math.sin(x * 0.045) * Math.cos(z * 0.035) * 3 +
  Math.sin(x * 0.02 + z * 0.02) * 5;

const GRAVITY = 9.81;
const AIR_DENSITY = 1.2;
const DRAG_AREA = 0.45;
const MASS = 85;
const DRAG = (0.5 * AIR_DENSITY * DRAG_AREA) / MASS;
const ROLL_FRICTION = 0.04;
const THRUST = 3;
const BRAKE = 6;
const STEER_RATE = 1.9;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const createRun = () => ({
  x: 0,
  z: TERRAIN.startZ,
  heading: 0,
  speed: 0,
  time: 0,
  started: false,
  finished: false,
});

export const stepRun = (state, input, dt) => {
  if (state.finished) return;

  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const steerAuthority = Math.min(state.speed / 6, 1);

  if (!state.started && (input.throttle || input.brake || state.speed > 0)) state.started = true;
  if (state.started) state.time += dt;

  const ds = 0.5;
  const dhDx =
    (terrainHeight(state.x + ds, state.z) - terrainHeight(state.x - ds, state.z)) / (2 * ds);
  const dhDz =
    (terrainHeight(state.x, state.z + ds) - terrainHeight(state.x, state.z - ds)) / (2 * ds);
  const grade = dhDx * Math.sin(state.heading) + dhDz * Math.cos(state.heading);
  const cosSlope = 1 / Math.sqrt(1 + grade * grade);
  const sinSlope = grade * cosSlope;

  let acceleration = -GRAVITY * sinSlope;
  acceleration -= ROLL_FRICTION * GRAVITY * cosSlope;
  acceleration -= DRAG * state.speed * state.speed;
  if (input.throttle) acceleration += THRUST;
  if (input.brake) acceleration -= BRAKE;

  state.speed = Math.max(0, state.speed + acceleration * dt);
  state.heading += steerInput * STEER_RATE * steerAuthority * dt;
  state.x += Math.sin(state.heading) * state.speed * dt;
  state.z += Math.cos(state.heading) * state.speed * dt;
  state.x = clamp(state.x, -TERRAIN.width / 2 + 4, TERRAIN.width / 2 - 4);
  state.z = clamp(state.z, 0, TERRAIN.length - 4);

  if (state.z >= TERRAIN.finishZ) state.finished = true;
};
