'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { chooseSurvival } = require('./helpers/state-machine');

test('selects the unique mode with the highest online count', () => {
  const survival = { name: 'Survival', online: 12 };
  const chosen = chooseSurvival([
    { name: 'Lobby', online: 3 },
    survival,
    { name: 'SkyBlock', online: 8 }
  ]);

  assert.equal(chosen, survival);
});

test('stops instead of choosing when highest online count is tied', () => {
  const result = chooseSurvival([
    { name: 'Survival', online: 14 },
    { name: 'SkyBlock', online: 14 },
    { name: 'Lobby', online: 2 }
  ]);

  assert.equal(result, null);
});

test('zero-player mode is valid only when it is the unique maximum', () => {
  assert.deepEqual(chooseSurvival([{ name: 'Survival', online: 0 }]), {
    name: 'Survival',
    online: 0
  });
  assert.equal(chooseSurvival([]), null);
});
