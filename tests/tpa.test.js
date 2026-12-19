'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MockClock } = require('./helpers/mock-clock');
const { BotStateMachine } = require('./helpers/state-machine');

test('TPA expiry clears the flow even while GUI is busy', () => {
  const logs = [];
  const clock = new MockClock();
  const machine = new BotStateMachine({
    clock,
    log: line => logs.push(line)
  });

  const token = machine.beginTpa(5000);
  machine.setGuiBusy(true);
  clock.tick(4999);
  assert.equal(machine.flow, 'tpa');

  clock.tick(1);
  assert.equal(machine.flow, null);
  assert.equal(machine.guiBusy, false);
  assert.equal(machine.isCurrent(token), false);
  assert.ok(logs.some(line => line.includes('Request expired')));
});

test('finishing TPA cancels its expiry timer', () => {
  const clock = new MockClock();
  const machine = new BotStateMachine({ clock });
  const token = machine.beginTpa(3000);

  assert.equal(machine.finishFlow(token), true);
  assert.equal(clock.pendingCount(), 0);
  clock.tick(3000);
  assert.equal(machine.flow, null);
});
