import { surfaceTypeAt, centerX, PISTE_HALF_WIDTH } from './world.js';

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

console.log('surfaceTypeAt');

test('returns 2 (powder) far off-piste', () => {
  const x = centerX(100) + PISTE_HALF_WIDTH + 20;
  assert(surfaceTypeAt(x, 100) === 2, 'expected powder off-piste');
});

test('returns 0 or 1 on-piste', () => {
  for (let z = 50; z < 500; z += 50) {
    const type = surfaceTypeAt(centerX(z), z);
    assert(type === 0 || type === 1, `expected piste or ice at z=${z}, got ${type}`);
  }
});

test('ice patches exist somewhere on the piste', () => {
  let foundIce = false;
  for (let z = 20; z < 800; z += 2) {
    for (let offset = -12; offset <= 12; offset += 2) {
      if (surfaceTypeAt(centerX(z) + offset, z) === 1) {
        foundIce = true;
        break;
      }
    }
    if (foundIce) break;
  }
  assert(foundIce, 'expected at least one ice patch on the piste');
});

test('piste areas exist (type 0)', () => {
  let foundPiste = false;
  for (let z = 20; z < 800; z += 2) {
    for (let offset = -12; offset <= 12; offset += 2) {
      if (surfaceTypeAt(centerX(z) + offset, z) === 0) {
        foundPiste = true;
        break;
      }
    }
    if (foundPiste) break;
  }
  assert(foundPiste, 'expected groomed piste areas');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
