'use strict';

class MockClock {
  constructor(startAt = 0) {
    this.now = startAt;
    this.nextId = 1;
    this.timers = new Map();
  }

  setTimeout(callback, delay = 0) {
    const id = this.nextId++;
    this.timers.set(id, {
      id,
      callback,
      at: this.now + Math.max(0, Number(delay) || 0),
      order: id
    });
    return id;
  }

  clearTimeout(id) {
    this.timers.delete(id);
  }

  tick(milliseconds = 0) {
    const target = this.now + Math.max(0, Number(milliseconds) || 0);
    let executions = 0;

    while (true) {
      const due = [...this.timers.values()]
        .filter(timer => timer.at <= target)
        .sort((a, b) => a.at - b.at || a.order - b.order)[0];

      if (!due) break;
      if (++executions > 10000) {
        throw new Error('MockClock runaway timer loop');
      }

      this.timers.delete(due.id);
      this.now = due.at;
      due.callback();
    }

    this.now = target;
  }

  pendingCount() {
    return this.timers.size;
  }
}

module.exports = { MockClock };
