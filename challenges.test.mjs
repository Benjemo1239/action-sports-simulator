import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getChallenge, getChallengeProgress, isChallengeComplete, formatChallengeProgress } from './challenges.js';

test('every piste has a distinct named objective', () => {
  const names = ['normal', 'park', 'freestyle', 'big-air'].map((id) => getChallenge(id).title);
  assert.equal(new Set(names).size, 4);
});

test('normal piste progress counts gates, while parks count trick points', () => {
  const gates = getChallenge('normal');
  const park = getChallenge('park');
  assert.equal(getChallengeProgress(gates, { gatesPassed: 4, bonusPoints: 900 }), 4);
  assert.equal(getChallengeProgress(park, { gatesPassed: 4, bonusPoints: 900 }), 900);
  assert.equal(isChallengeComplete(gates, 5), false);
  assert.equal(isChallengeComplete(gates, 6), true);
});

test('challenge progress is capped in presentation and missing pistes fall back safely', () => {
  const challenge = getChallenge('missing');
  assert.equal(challenge.title, getChallenge('park').title);
  assert.equal(formatChallengeProgress(challenge, 900), '700 / 700 Punkte');
});
