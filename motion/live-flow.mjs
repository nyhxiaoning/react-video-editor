import { createLogic } from "./logic.mjs";

// Drive all players and timers from one pausable playhead so parallel branches
// and waits freeze together. No work is scheduled outside the caller's frames.
export function liveFlow(nodes, players, breaks, report) {
  let now = 0,
    serial = 0,
    paused = false,
    step = false,
    hit,
    ended = false;
  const jobs = new Map(),
    running = new Map(),
    path = new Set(),
    edges = new Set();
  const clock = {
    setTimeout(fn, ms) {
      jobs.set(++serial, { at: now + ms, fn });
      return serial;
    },
    clearTimeout(id) {
      jobs.delete(id);
    },
  };
  const adapters = nodes.map((n, i) => ({
    prepare() {
      this.end = players[i].prepare?.() ?? n.end;
    },
    seek(t) {
      players[i].seek(t);
    },
    pause() {
      clock.clearTimeout(running.get(i)?.id);
      running.delete(i);
    },
    play() {
      const id = clock.setTimeout(() => {
        players[i].seek(this.end);
        running.delete(i);
        engine.complete(i);
      }, this.end - n.start);
      running.set(i, { at: now, id });
    },
  }));
  let last;
  function trace(e) {
    last = e;
    if (e.kind === "播放") {
      path.add(e.id);
      if (e.from) edges.add(JSON.stringify([e.from, e.id]));
      if (breaks.has(e.id) || step) {
        paused = true;
        step = false;
        hit ??= e;
      }
    }
  }
  const engine = createLogic(
    nodes,
    adapters,
    () => {},
    clock,
    () => {},
    trace,
  );
  function publish() {
    ended = !jobs.size;
    report({
      paused,
      ended,
      entry: hit || last,
      now,
      path: new Set(path),
      edges: new Set(edges),
      current: new Set([...running.keys()].map((i) => nodes[i].id)),
    });
  }
  function advance(ms) {
    if (paused || ended) return;
    const limit = now + ms;
    let changed = false;
    while (jobs.size && !paused) {
      let key, job;
      for (const [id, item] of jobs)
        if (!job || item.at < job.at) {
          key = id;
          job = item;
        }
      if (job.at > limit) break;
      now = job.at;
      jobs.delete(key);
      job.fn();
      changed = true;
    }
    if (!paused && jobs.size) now = limit;
    for (const [i, item] of running) players[i].seek(nodes[i].start + now - item.at);
    if (changed) publish();
  }
  return {
    fire(i) {
      engine.fire(i);
      publish();
    },
    pause() {
      paused = true;
      publish();
    },
    resume(single = false) {
      hit = null;
      step = single;
      paused = false;
      publish();
    },
    advance,
    dispose() {
      engine.dispose();
      jobs.clear();
      ended = true;
    },
  };
}
