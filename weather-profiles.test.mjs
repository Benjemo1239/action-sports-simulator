import test from 'node:test';
import assert from 'node:assert/strict';
import { getWeatherProfile } from './weather-profiles.js';

test('all environments have distinct snowfall intensity and finite movement values', () => {
  const ids = ['alpine', 'glacier', 'forest', 'sunset'];
  const profiles = ids.map((id) => getWeatherProfile(id));
  assert.ok(new Set(profiles.map((profile) => profile.count)).size > 1);
  for (const profile of profiles) {
    assert.ok(profile.count >= 1 && profile.count <= 180);
    for (const key of ['fallSpeed', 'windX', 'windZ', 'size', 'opacity']) {
      assert.ok(Number.isFinite(profile[key]));
    }
  }
  assert.ok(getWeatherProfile('unknown').count > 0);
});

test('snowfall budget drops on coarse pointers and respects reduced-motion preference', () => {
  const desktop = getWeatherProfile('glacier');
  const mobile = getWeatherProfile('glacier', false, true);
  const reduced = getWeatherProfile('glacier', true, false);
  assert.ok(mobile.count < desktop.count);
  assert.equal(reduced.count, 0);
  assert.equal(getWeatherProfile('glacier', true, true).count, 0);
});
