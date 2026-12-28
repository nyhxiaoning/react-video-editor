import { playback } from "./flow-passes.mjs";
import { createLogic } from "./logic.mjs";
import { flowNodes } from "./flow.mjs";
import { targetStart } from "./object-blocks.mjs";
import { BASE, normalize } from "./schema.mjs";

// Each cue waits for the preceding event tree to settle. A stable virtual
// clock drives the same callbacks used by the interactive Anime.js players.
export function compileBoard(doc) {
  return compileFlow(doc, null);
}

export function compileFlow(doc, plan) {
  const scene = normalize(doc);
  const nodes = flowNodes(doc);
  const clips = nodes.filter((c) => c.actions.length);
  const jobs = new Map(),
    events = [],
    plays = [],
    animations = [],
    played = new Set();
  let now = 0,
    steps = 0,
    serial = 0,
    engine;
  const clock = {
    setTimeout(fn, ms) {
      const key = ++serial;
      jobs.set(key, { at: now + ms, fn });
      return key;
    },
    clearTimeout(key) {
      jobs.delete(key);
    },
  };
  const trace = (entry) => {
    if (events.length >= 10000) throw Error("调试记录过多，请减少循环轮数");
    events.push({ ...entry, at: now });
  };
  const players = clips.map((c, i) => {
    let job,
      round = 0;
    return {
      seek() {},
      pause() {
        if (jobs.has(job))
          throw Error(c.name + " 的播放被其他分支打断，请用等待全部完成或空闲时响应");
      },
      play() {
        const clip = playback(doc, c, ++round);
        plays.push({ node: c, clip, round, at: now });
        for (const a of clip.actions) {
          a.targets.forEach((id, index) => {
            if (!c.ids.has(id)) return;
            if (animations.length >= 20000) throw Error("时间轴过长，请减少动作数量或循环轮数");
            const { stagger, ...copy } = a;
            const start = now + (targetStart(a, index) - c.start);
            animations.push({
              ...copy,
              id: a.id + " · " + (animations.length + 1),
              start,
              targets: [id],
            });
            played.add(id);
          });
        }
        job = clock.setTimeout(() => engine.complete(i), clip.end - clip.start);
      },
    };
  });
  engine = createLogic(
    clips,
    players,
    () => {},
    clock,
    () => {},
    trace,
  );
  function drain() {
    while (jobs.size) {
      let key, job;
      for (const [id, j] of jobs)
        if (!job || j.at < job.at) {
          job = j;
          key = id;
        }
      if (++steps > 20000 || job.at > 3600000)
        throw Error("执行时间过长，请拆分编排或减少循环次数");
      jobs.delete(key);
      now = job.at;
      job.fn();
    }
  }
  if (plan === null) {
    // Preserve the existing placement and stagger of independent tracks.
    // Linked receivers are scheduled by their upstream node, never twice.
    const incoming = new Set(clips.flatMap((c) => c.edges).filter(Boolean));
    const messages = new Set(clips.map((c) => c.logic.emit).filter(Boolean));
    let roots = clips.filter((c) => !incoming.has(c.id) && !messages.has(c.logic.listen));
    if (!roots.length) roots = clips.filter((c) => c.trigger);
    if (!roots.length) throw Error("添加动作或设置一个触发入口后即可预览");
    for (const c of roots) clock.setTimeout(() => engine.fire(clips.indexOf(c)), c.start);
    drain();
    now = Math.max(now, doc.duration || 0);
  } else {
    if (!plan.length) throw Error("请添加一个触发步骤");
    for (const cue of plan) {
      const i = clips.findIndex((c) => c.ids.has(cue.id));
      if (i < 0) throw Error("触发对象没有动画，请重新选择");
      const gap = cue.delay ?? 0;
      if (!Number.isInteger(gap) || gap < 0 || gap > 60000)
        throw Error("等待时间需为 0 到 60000 毫秒的整数");
      now += gap;
      engine.fire(i);
      drain();
    }
  }
  engine.dispose();
  const ran = animations.length > 0;
  // Unvisited branches retain their initial pose, including initially hidden parts.
  for (const l of scene.layers) {
    if (played.has(l.id)) continue;
    const props = {};
    for (const [key, track] of Object.entries(l.tracks)) {
      const v = track[0].initial ?? track[0].from;
      if (v !== BASE[key]) props[key] = { from: v, to: v };
    }
    if (Object.keys(props).length)
      animations.push({
        id: "初态 · " + (animations.length + 1),
        targets: [l.id],
        props,
        start: 0,
        duration: 1,
        ease: "linear",
      });
  }
  const result = {
    ...doc,
    animations: structuredClone(animations.sort((a, b) => a.start - b.start)),
    duration: Math.max(now, 1),
  };
  delete result.playEdits;
  const normalized = normalize(result);
  const inactive = nodes.filter(
    (n) => !played.has(n.id) && ![...n.ids].some((id) => played.has(id)),
  );
  return { result, scene: normalized, events, plays, inactive, ran };
}
