import test from "node:test";
import assert from "node:assert/strict";
import { createLogic } from "./logic.mjs";

function fixture(...rules) {
  const timers = new Map(),
    events = [],
    starts = [];
  const clips = rules.map((logic, i) => ({
    name: String(i),
    ids: new Set([String(i)]),
    logic,
    start: i * 100,
  }));
  const players = rules.map((_, i) => ({
    seek(t) {
      assert.equal(t, i * 100);
    },
    play() {
      starts.push(i);
    },
    pause() {},
  }));
  const clock = {
    setTimeout(fn, ms) {
      timers.set(fn, ms);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
    },
  };
  const engine = createLogic(clips, players, (e) => events.push(e), clock);
  function tick(ms = 0) {
    const [fn, time] = timers.entries().next().value;
    assert.equal(time, ms);
    timers.delete(fn);
    fn();
  }
  return { ...engine, timers, starts, events, tick };
}

test("delay runs once before repetitions, then links and prevents a cycle", () => {
  const e = fixture({ delay: 150, repeat: 2, next: "1" }, { next: "0" });
  e.fire(0);
  assert.deepEqual(e.starts, []);
  e.tick(150);
  e.complete(0);
  e.tick();
  e.complete(0);
  e.tick();
  e.complete(1);
  e.tick();
  assert.deepEqual(e.starts, [0, 0, 1]);
  assert.match(e.events.at(-1), /循环/);
  assert.equal(e.timers.size, 0);
});

test("once lasts for the preview, idle ignores events during waits and runs", () => {
  const e = fixture({ condition: "once" }, { condition: "idle", delay: 20 });
  e.fire(0);
  e.complete(0);
  e.tick();
  e.fire(0);
  e.fire(1);
  e.fire(1);
  e.tick(20);
  e.fire(1);
  e.complete(1);
  e.tick();
  e.fire(1);
  e.tick(20);
  assert.deepEqual(e.starts, [0, 1, 1]);
});

test("retrigger replaces a wait and closing cancels queued playback", () => {
  const e = fixture({ delay: 20, repeat: 4 });
  e.fire(0);
  e.fire(0);
  assert.equal(e.timers.size, 1);
  e.tick(20);
  e.complete(0);
  e.dispose();
  e.fire(0);
  assert.equal(e.timers.size, 0);
  assert.deepEqual(e.starts, [0]);
});

test("parallel fan out starts both branches and fires a common successor once", () => {
  const e = fixture(
    { mode: "parallel", next: "1", parallel: ["2"] },
    { next: "3" },
    { next: "3" },
    {},
  );
  e.fire(0);
  e.complete(0);
  e.tick();
  assert.deepEqual(e.starts, [0, 1, 2]);
  e.complete(2);
  e.tick();
  e.complete(1);
  e.tick();
  assert.deepEqual(e.starts, [0, 1, 2, 3]);
  e.fire(0);
  e.complete(0);
  e.tick();
  assert.deepEqual(e.starts, [0, 1, 2, 3, 0, 1, 2]);
});

test("conditions count finished runs, not repetitions", () => {
  for (const test of ["odd", "first"]) {
    const e = fixture({ mode: "if", test, repeat: 2, next: "1", otherwise: "2" }, {}, {});
    for (let i = 0; i < 3; i++) {
      e.fire(0);
      e.complete(0);
      e.tick();
      e.complete(0);
      e.tick();
    }
    assert.deepEqual(e.starts, [0, 0, 1, 0, 0, 2, 0, 0, test === "odd" ? 1 : 2]);
  }
});

function finish(e, i) {
  e.complete(i);
  e.tick();
}

test("wait-all holds the exit until every chain and repeat finishes", () => {
  const e = fixture(
    { mode: "parallel", waitAll: true, next: "1", parallel: ["2"], after: "4" },
    { next: "4" },
    { next: "3" },
    { repeat: 2, next: "4" },
    {},
  );
  e.fire(0);
  finish(e, 0);
  finish(e, 1);
  finish(e, 2);
  finish(e, 3);
  assert.deepEqual(e.starts, [0, 1, 2, 3, 3]);
  finish(e, 3);
  assert.deepEqual(e.starts, [0, 1, 2, 3, 3, 4]);
});

test("loop waits for its complete nested parallel body and tests the accumulated variable", () => {
  const e = fixture(
    { mode: "loop", next: "1", after: "4", loops: 2, gap: 80 },
    { mode: "parallel", waitAll: true, next: "2", parallel: ["3"] },
    { write: "points", operation: "add", amount: 2 },
    { write: "points", amount: -1 },
    {
      mode: "if",
      test: "variable",
      read: "points",
      compare: "eq",
      threshold: 2,
      next: "5",
      otherwise: "6",
    },
    {},
    {},
  );
  e.fire(0);
  finish(e, 0);
  finish(e, 1);
  finish(e, 2);
  finish(e, 3);
  e.tick(80);
  finish(e, 1);
  finish(e, 3);
  finish(e, 2);
  finish(e, 4);
  assert.deepEqual(e.starts, [0, 1, 2, 3, 1, 2, 3, 4, 5]);
});

test("assign, increment and branch use the value after writing", () => {
  const e = fixture(
    { write: "score", operation: "set", amount: 4, next: "1" },
    {
      mode: "if",
      write: "score",
      read: "score",
      test: "variable",
      compare: "gt",
      threshold: 5,
      next: "2",
      otherwise: "3",
    },
    {},
    {},
  );
  e.fire(0);
  finish(e, 0);
  finish(e, 1);
  e.fire(1);
  finish(e, 1);
  assert.deepEqual(e.starts, [0, 1, 3, 1, 2]);
});

test("interrupting a branch releases idle guard and cancels the old join", () => {
  const e = fixture(
    { mode: "parallel", condition: "idle", waitAll: true, next: "1", parallel: ["2"], after: "3" },
    {},
    {},
    {},
  );
  e.fire(0);
  finish(e, 0);
  e.fire(1);
  finish(e, 1);
  e.fire(0);
  finish(e, 0);
  finish(e, 2);
  finish(e, 1);
  assert.deepEqual(e.starts, [0, 1, 2, 1, 0, 1, 2, 3]);
});

test("closing while between loop iterations clears pending timers", () => {
  const e = fixture({ mode: "loop", loops: 5, gap: 500, next: "1" }, {});
  e.fire(0);
  finish(e, 0);
  finish(e, 1);
  assert.equal(e.timers.size, 1);
  e.dispose();
  assert.equal(e.timers.size, 0);
});
