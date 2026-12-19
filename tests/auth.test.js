'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MockClock } = require('./helpers/mock-clock');
const { BotStateMachine } = require('./helpers/state-machine');

test('auth sends login/register once and confirms authenticated state', () => {
  const sent = [];
  const logs = [];
  const machine = new BotStateMachine({
    clock: new MockClock(),
    sendChat: command => sent.push(command),
    log: line => logs.push(line)
  });

  assert.equal(machine.authenticate('login', 'test-secret'), true);
  assert.equal(machine.authenticate('login', 'test-secret'), false);
  assert.equal(machine.authenticate('register', 'test-secret'), true);
  machine.confirmAuth();

  assert.deepEqual(sent, [
    '/login test-secret',
    '/register test-secret test-secret'
  ]);
  assert.equal(machine.authenticated, true);
  assert.equal(logs.some(line => line.includes('test-secret')), false);
});

test('auth refuses empty password and unsupported command', () => {
  const sent = [];
  const machine = new BotStateMachine({
    clock: new MockClock(),
    sendChat: command => sent.push(command)
  });

  assert.equal(machine.authenticate('login', ''), false);
  assert.throws(() => machine.authenticate('password', 'x'), /Unsupported auth/);
  assert.deepEqual(sent, []);
});
