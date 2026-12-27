import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRotationGuidance } from './rotation-guidance.js';

const radians = (degrees) => degrees * Math.PI / 180;

test('rotation HUD marks near-complete flip/spin rotations as safe to land', () => {
  const guidance = getRotationGuidance(radians(320), radians(200));
  assert.equal(guidance.flipTarget, 360);
  assert.equal(guidance.spinTarget, 180);
  assert.equal(guidance.ready, true);
});

test('rotation HUD warns when either axis is outside the safe landing window', () => {
  const guidance = getRotationGuidance(radians(270), radians(180));
  assert.equal(guidance.ready, false);
});
