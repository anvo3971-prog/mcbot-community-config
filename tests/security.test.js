'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MockClock } = require('./helpers/mock-clock');
const { BotStateMachine } = require('./helpers/state-machine');

function assertNoSecret(text, secret, label) {
  assert.equal(
    String(text).includes(secret),
    false,
    `${label} must not contain the configured password`
  );
}

test('password is absent from logs and diagnostic output while chat still receives auth command', () => {
  const password = 'private-test-password-7391';
  const logs = [];
  const botOutput = [];
  const sentChat = [];

  const machine = new BotStateMachine({
    clock: new MockClock(),
    sendChat: command => {
      sentChat.push(command);
      // Model a bot-side diagnostic stream: it records only command type.
      botOutput.push('[BOT] auth command dispatched');
    },
    log: line => logs.push(line)
  });

  machine.authenticate('login', password);
  machine.authenticate('register', password);

  const allLogs = logs.join('\n');
  const allBotOutput = botOutput.join('\n');

  assertNoSecret(allLogs, password, 'Logs');
  assertNoSecret(allBotOutput, password, 'Bot output');
  assert.equal(sentChat.some(command => command.includes(password)), true);
  assert.match(allLogs, /Sending \/ login command/);
  assert.match(allLogs, /Sending \/ register command/);
});

test('password is not echoed when auth password is missing', () => {
  const logs = [];
  const machine = new BotStateMachine({
    clock: new MockClock(),
    log: line => logs.push(line)
  });

  assert.equal(machine.authenticate('login', ''), false);
  assert.doesNotMatch(logs.join('\n'), /password\s*[:=]\s*\S+/i);
});
