import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP_OPTIONS, getMap } from './maps.js';
import { terrainHeight, createRun } from './physics.js';

test('the original Alps and three additional environment maps are available', () => {
  assert.deepEqual(MAP_OPTIONS.map(({ id }) => id), ['alpine', 'glacier', 'forest', 'sunset']);
  assert.equal(new Set(MAP_OPTIONS.map(({ label }) => label)).size, 4);
});

test('maps have distinct terrain profiles and safely fall back to the Alps', () => {
  const height = (id) => terrainHeight(17, 700, id);
  assert.equal(height('missing'), height('alpine'));
  assert.equal(new Set(MAP_OPTIONS.map(({ id }) => height(id))).size, 4);
  assert.equal(createRun('glacier').mapId, 'glacier');
});

test('map backdrops are opaque low-cost color themes', () => {
  for (const { id } of MAP_OPTIONS) {
    const map = getMap(id);
    assert.ok(map.skyTop && map.skyHorizon && map.mountain && map.farMountain);
    assert.ok(map.treeSkipChance >= 0 && map.treeSkipChance <= 1);
  }
});
