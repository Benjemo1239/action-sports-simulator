import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODE_TUNING } from './sport-tuning.js';

test('ski turns and accelerates more directly than snowboard', () => {
  assert.ok(MODE_TUNING.ski.steerRate > MODE_TUNING.snowboard.steerRate);
  assert.ok(MODE_TUNING.ski.thrust > MODE_TUNING.snowboard.thrust);
  assert.ok(MODE_TUNING.ski.frictionKinetic > MODE_TUNING.snowboard.frictionKinetic);
});

test('snowboard keeps a higher ollie and board-specific rail tricks', () => {
  assert.ok(MODE_TUNING.snowboard.jumpVelocity > MODE_TUNING.ski.jumpVelocity);
  assert.equal(MODE_TUNING.snowboard.slide1, 'Boardslide');
  assert.equal(MODE_TUNING.snowboard.slide2, 'Lipslide');
});
