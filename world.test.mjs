import { createWorld, PISTE_OPTIONS, PISTE_HALF_WIDTH, getPisteLabel, centerX } from './world.js';
import { getNavigationInfo } from './minimap.js';
import { TERRAIN } from './physics.js';

let passed = 0;
let failed = 0;

const test = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`  FAIL - ${name}: ${error.message}`);
  }
};

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

console.log('world and navigation');

test('provides four uniquely named piste options', () => {
  assert(PISTE_OPTIONS.length === 4, 'expected four piste options');
  assert(new Set(PISTE_OPTIONS.map((option) => option.id)).size === 4, 'piste ids must be unique');
  for (const option of PISTE_OPTIONS) assert(getPisteLabel(option.id) === option.label, `wrong label for ${option.id}`);
});

test('normal piste keeps gates and no park obstacles', () => {
  const world = createWorld('normal');
  assert(world.gates.length === 8, 'expected eight gates');
  assert(world.ramps.length === 0 && world.rails.length === 0, 'normal piste must not contain park features');
});

test('all park layouts contain valid features and no gates', () => {
  for (const id of ['park', 'freestyle', 'big-air']) {
    const world = createWorld(id);
    assert(world.piste === id, `wrong piste id for ${id}`);
    assert(world.gates.length === 0, `${id} must not contain gates`);
    assert(world.ramps.length > 0 && world.rails.length > 0, `${id} needs ramps and rails`);
    for (const feature of [...world.ramps, ...world.rails]) {
      assert(feature.z >= 0 && feature.z + feature.length <= TERRAIN.length, `${id} feature outside terrain`);
      assert(Math.abs(feature.offset) <= PISTE_HALF_WIDTH, `${id} feature outside piste`);
    }
  }
});

test('park layouts have distinct layouts and invalid ids fall back safely', () => {
  assert(createWorld('freestyle').ramps[0].z !== createWorld('big-air').ramps[0].z, 'park layouts must differ');
  assert(createWorld('unknown').piste === 'park', 'unknown piste should fall back to park');
});

test('navigation targets the next slalom gate', () => {
  const world = createWorld('normal');
  const info = getNavigationInfo({ x: centerX(20), z: 20, heading: 0, nextGate: 0 }, world);
  assert(info.kind === 'gate' && info.label === 'Tor 1', 'expected first gate target');
  assert(info.distance > 0 && info.text.includes('m'), 'expected distance and text');
});

test('navigation targets park features and the finish', () => {
  const park = createWorld('freestyle');
  const info = getNavigationInfo({ x: centerX(20), z: 20, heading: 0 }, park);
  assert(info.kind === 'ramp' && info.distance > 0, 'expected next park ramp');
  const finish = getNavigationInfo({ x: 0, z: TERRAIN.finishZ + 10, heading: 0 }, createWorld('normal'));
  assert(finish.kind === 'finish', 'expected finish target after the course');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
