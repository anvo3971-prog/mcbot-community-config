'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MockClock } = require('./helpers/mock-clock');
const { BotStateMachine } = require('./helpers/state-machine');

test('callback rejects mismatched sessionId', () => {
  const machine = new BotStateMachine({ clock: new MockClock() });
  const token = machine.beginFlow('spawn');
  machine.disconnect();
  let called = false;

  assert.equal(machine.runCallback(token, () => { called = true; }), false);
  assert.equal(called, false);
});

test('callback rejects mismatched flowId within the same session', () => {
  const machine = new BotStateMachine({ clock: new MockClock() });
  const oldToken = machine.beginFlow('spawn');
  const newToken = machine.beginFlow('tpa');
  let called = false;

  assert.equal(oldToken.sessionId, newToken.sessionId);
  assert.notEqual(oldToken.flowId, newToken.flowId);
  assert.equal(machine.runCallback(oldToken, () => { called = true; }), false);
  assert.equal(called, false);
});

test('callback accepts only matching sessionId and flowId', () => {
  const machine = new BotStateMachine({ clock: new MockClock() });
  const token = machine.beginFlow('spawn');
  let called = false;

  assert.equal(machine.runCallback(token, () => { called = true; }), true);
  assert.equal(called, true);
});
