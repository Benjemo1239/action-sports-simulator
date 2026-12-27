import test from 'node:test';
import assert from 'node:assert/strict';
import { getSkiCarvePose } from './ski-style.js';

test('ski carve pose stays neutral without steering or speed', () => {
  assert.deepEqual(getSkiCarvePose(0, 0), { edgeLean: -0, bodyLean: -0 });
  assert.deepEqual(getSkiCarvePose(20, 0), { edgeLean: -0, bodyLean: -0 });
});

test('ski carve lean is symmetric and scales with speed', () => {
  const slowLeft = getSkiCarvePose(4.5, 1);
  const fastLeft = getSkiCarvePose(18, 1);
  const fastRight = getSkiCarvePose(18, -1);
  assert.ok(Math.abs(slowLeft.edgeLean) < Math.abs(fastLeft.edgeLean));
  assert.equal(fastLeft.edgeLean, -fastRight.edgeLean);
  assert.equal(fastLeft.bodyLean, -fastRight.bodyLean);
});

test('invalid steering and speed values safely fall back to neutral', () => {
  assert.deepEqual(getSkiCarvePose(Number.NaN, Number.NaN), { edgeLean: -0, bodyLean: -0 });
  assert.equal(getSkiCarvePose(100, 4).edgeLean, -0.38);
});
