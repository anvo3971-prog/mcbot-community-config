'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MockClock } = require('./helpers/mock-clock');
const { BotStateMachine } = require('./helpers/state-machine');

test('GUI callback runs only for the active flow', () => {
  const machine = new BotStateMachine({ clock: new MockClock() });
  const token = machine.beginFlow('spawn');
  let handled = 0;

  assert.equal(machine.runCallback(token, () => { handled += 1; }), true);
  assert.equal(handled, 1);
  assert.equal(machine.finishFlow(token), true);
  assert.equal(machine.runCallback(token, () => { handled += 1; }), false);
  assert.equal(handled, 1);
});

test('GUI busy flag does not authorize a stale callback', () => {
  const machine = new BotStateMachine({ clock: new MockClock() });
  const oldToken = machine.beginFlow('spawn');
  machine.setGuiBusy(true);
  const newToken = machine.beginFlow('tpa');
  let handled = false;

  assert.equal(machine.runCallback(oldToken, () => { handled = true; }), false);
  assert.equal(machine.runCallback(newToken, () => { handled = true; }), true);
  assert.equal(handled, true);
});
