import { routesFor, hasExit } from "./routes.mjs";

// State lives for one preview. Each trigger has its own visited set. Each loop
// iteration gets a fresh one, but keeps the enclosing path and exit boundaries.
export function createLogic(
  clips,
  players,
  report,
  clock = globalThis,
  onVariables = () => {},
  trace = () => {},
) {
  const runs = new Map(),
    seen = new Set(),
    variables = new Map();
  const byId = new Map(),
    counts = new Map();
  clips.forEach((clip, i) => clip.ids.forEach((id) => byId.set(id, i)));
  const states = new Map();
  function log(i, kind, detail) {
    const parent = [...(runs.get(i)?.ctx.path || [])].at(-1);
    trace({
      from: clips[parent]?.ids.values().next().value,
      id: clips[i].ids.values().next().value,
      name: clips[i].name,
      kind,
      detail,
      states: [...states],
      variables: [...variables],
    });
  }
  let closed = false;
  function fire(i) {
    start(
      i,
      {
        origin: clips[i]?.trigger,
        visited: new Set(),
        path: new Set(),
        stops: new Set(),
        valid: () => true,
      },
      () => {},
    );
  }
  function start(i, ctx, done) {
    if (closed || !ctx.valid()) return;
    if (i === undefined || ctx.stops.has(i)) return done();
    const { name, logic = {}, start: time } = clips[i];
    const machine = logic.machine || "主状态";
    const state = states.get(machine) || "待机";
    if (logic.fromState && logic.fromState !== state) {
      log(i, "跳过", machine + " 为 " + state + "，需要 " + logic.fromState);
      report("状态不匹配 · " + name);
      return done();
    }
    if (ctx.path.has(i)) {
      log(i, "跳过", "循环保护");
      report("已阻止循环联动 · " + name);
      return done();
    }
    if (ctx.visited.has(i)) return done();
    ctx.visited.add(i);
    if (logic.condition === "once" && seen.has(i)) {
      log(i, "跳过", "仅触发一次");
      report("本次预览已触发过 · " + name);
      return done();
    }
    if (logic.condition === "idle" && runs.has(i)) {
      log(i, "跳过", "忙碌中");
      report("正在执行 · " + name);
      return done();
    }
    const old = runs.get(i);
    if (old) {
      // Interrupt the enclosing wait as well: an abandoned child cannot
      // complete its old barrier or leave its controller permanently busy.
      let root = old;
      while (root.ctx.parent) root = root.ctx.parent;
      root.cancel();
      if (!ctx.valid()) return;
    }
    players[i].pause();
    seen.add(i);
    const run = {
      count: 0,
      ctx,
      done,
      cancel() {
        if (runs.get(i) !== run) return;
        runs.delete(i);
        clock.clearTimeout(run.timer);
        players[i].pause();
        for (const child of runs.values()) if (child.ctx.parent === run) child.cancel();
      },
    };
    runs.set(i, run);
    run.play = () => {
      if (closed || runs.get(i) !== run || !ctx.valid()) return;
      run.count++;
      run.playing = true;
      players[i].prepare?.();
      players[i].seek(time);
      log(i, "播放", run.count + " / " + (logic.repeat || 1));
      players[i].play();
      report("已触发 · " + name + (logic.repeat > 1 ? " · " + run.count + "/" + logic.repeat : ""));
    };
    if (logic.delay) {
      log(i, "等待", logic.delay + " ms");
      report("等待 " + logic.delay + " ms · " + name);
      run.timer = clock.setTimeout(run.play, logic.delay);
    } else run.play();
  }
  function complete(i) {
    const run = runs.get(i);
    if (!run?.playing || closed) return;
    run.playing = false;
    const { logic = {}, name } = clips[i];
    // Resume outside Anime's completion callback.
    run.timer = clock.setTimeout(() => {
      if (closed || runs.get(i) !== run || !run.ctx.valid()) return;
      if (run.count < (logic.repeat ?? 1)) return run.play();
      const count = (counts.get(i) || 0) + 1;
      counts.set(i, count);
      log(i, "完成", "第 " + count + " 次");
      if (logic.write) {
        const value =
          (logic.operation === "set" ? 0 : variables.get(logic.write) || 0) + (logic.amount ?? 1);
        if (Number.isFinite(value)) variables.set(logic.write, value);
        onVariables([...variables]);
        log(i, "变量", logic.write + " = " + variables.get(logic.write));
      }
      const machine = logic.machine || "主状态";
      if (logic.toState) {
        const before = states.get(machine) || "待机";
        states.set(machine, logic.toState);
        log(i, "状态", machine + " · " + before + " → " + logic.toState);
      }
      const ctx = { ...run.ctx, path: new Set(run.ctx.path).add(i) };
      const targets = routesFor(logic, count, ctx.origin, variables).map((id) => byId.get(id));
      if (logic.mode === "if")
        log(i, "判断", targets.length ? "进入 " + clips[targets[0]]?.name : "结束");
      if (logic.emit) {
        const receivers = [];
        clips.forEach((c, j) => {
          if (c.logic?.listen === logic.emit) receivers.push(j);
        });
        log(i, "广播", logic.emit + " · " + receivers.length + " 个接收者");
        // Messages run independently of the sender's explicit join and loop.
        for (const j of receivers)
          start(j, { ...ctx, parent: undefined, valid: () => true }, () => {});
      }
      if (!hasExit(logic)) {
        runs.delete(i);
        return fanOut(targets, ctx, run.done);
      }
      const exit = byId.get(logic.after);
      const valid = () => !closed && runs.get(i) === run && ctx.valid();
      const body = { ...ctx, parent: run, valid, stops: new Set(ctx.stops).add(exit) };
      let round = 0;
      function iterate() {
        if (!valid()) return;
        round++;
        const loop = logic.mode === "loop";
        if (loop) log(i, "循环", round + " / " + (logic.loops ?? 3));
        if (loop) report(name + " · 循环 " + round + "/" + (logic.loops ?? 3));
        fanOut(targets, { ...body, visited: loop ? new Set() : ctx.visited }, () => {
          if (!valid()) return;
          if (loop && round < (logic.loops ?? 3) && targets.length) {
            run.timer = clock.setTimeout(iterate, logic.gap ?? 0);
            return;
          }
          log(i, "汇合", loop ? "循环结束" : "全部完成");
          runs.delete(i);
          start(exit, ctx, run.done);
        });
      }
      iterate();
    }, 0);
  }
  function fanOut(targets, ctx, done) {
    let pending = targets.length;
    if (!pending) return done();
    for (const target of targets)
      start(target, ctx, () => {
        if (--pending === 0) done();
      });
  }
  return {
    fire,
    complete,
    dispose() {
      closed = true;
      runs.forEach((run) => clock.clearTimeout(run.timer));
      runs.clear();
    },
  };
}
