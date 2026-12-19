'use strict';

function chooseSurvival(candidates) {
  const eligible = (Array.isArray(candidates) ? candidates : [])
    .filter(item => item && Number.isSafeInteger(item.online) && item.online >= 0);

  if (!eligible.length) return null;

  const highest = Math.max(...eligible.map(item => item.online));
  const winners = eligible.filter(item => item.online === highest);

  // A tie is ambiguous: never guess which mode the user intended.
  return winners.length === 1 ? winners[0] : null;
}

class BotStateMachine {
  constructor({ clock, sendChat = () => {}, log = () => {} } = {}) {
    if (!clock || typeof clock.setTimeout !== 'function') {
      throw new TypeError('A clock implementing setTimeout is required');
    }

    this.clock = clock;
    this.sendChat = sendChat;
    this.log = log;
    this.sessionId = 1;
    this.flowId = 0;
    this.flow = null;
    this.guiBusy = false;
    this.authenticated = false;
    this.authCommandsSent = new Set();
    this.tpaTimer = null;
  }

  beginFlow(name) {
    if (typeof name !== 'string' || !name) {
      throw new TypeError('Flow name must be a non-empty string');
    }
    this.flowId += 1;
    this.flow = name;
    return { sessionId: this.sessionId, flowId: this.flowId };
  }

  isCurrent(token) {
    return Boolean(token) &&
      token.sessionId === this.sessionId &&
      token.flowId === this.flowId &&
      this.flow !== null;
  }

  runCallback(token, callback) {
    if (!this.isCurrent(token)) return false;
    callback();
    return true;
  }

  disconnect() {
    this.sessionId += 1;
    this.flowId += 1;
    this.flow = null;
    this.guiBusy = false;
    if (this.tpaTimer !== null) {
      this.clock.clearTimeout(this.tpaTimer);
      this.tpaTimer = null;
    }
  }

  setGuiBusy(value) {
    this.guiBusy = Boolean(value);
  }

  authenticate(kind, password) {
    if (kind !== 'login' && kind !== 'register') {
      throw new TypeError('Unsupported auth command');
    }
    if (this.authCommandsSent.has(kind)) return false;
    if (typeof password !== 'string' || !password) {
      this.log('[AUTH] Missing server password; command not sent.');
      return false;
    }

    const command = kind === 'login'
      ? `/login ${password}`
      : `/register ${password} ${password}`;

    // Never include the command or password in diagnostic output.
    this.log(`[AUTH] Sending / ${kind} command.`);
    this.sendChat(command);
    this.authCommandsSent.add(kind);
    return true;
  }

  confirmAuth() {
    this.authenticated = true;
  }

  beginTpa(timeoutMs = 10000) {
    if (this.flow !== null) return null;
    const token = this.beginFlow('tpa');

    this.tpaTimer = this.clock.setTimeout(() => {
      // Expiry is a flow invariant, not a GUI-idle callback.
      if (this.isCurrent(token)) {
        this.flow = null;
        this.guiBusy = false;
        this.log('[TPA] Request expired.');
      }
      this.tpaTimer = null;
    }, timeoutMs);

    return token;
  }

  finishFlow(token) {
    if (!this.isCurrent(token)) return false;
    this.flow = null;
    if (this.tpaTimer !== null) {
      this.clock.clearTimeout(this.tpaTimer);
      this.tpaTimer = null;
    }
    return true;
  }
}

module.exports = { BotStateMachine, chooseSurvival };
