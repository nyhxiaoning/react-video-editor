import { normalize } from "./schema.mjs";

const curve = (from, to, ...points) => ({
  from,
  to,
  ...(points.length ? { keyframes: points.map(([at, value]) => ({ at, value })) } : {}),
});
const enter = { opacity: curve(0, 1) },
  exit = { opacity: curve(1, 0) };
const pulse = (prop, base, value) => ({ [prop]: curve(base, base, [50, value]) });
const block = (category, name, duration, props, ease = "inOutSine") => ({
  category,
  name,
  steps: [{ name, start: 0, duration, props, ease }],
});
export const blocks = [
  block("入场", "淡入", 500, enter),
  block("入场", "上浮入场", 650, { ...enter, y: curve(76, 0) }, "outCubic"),
  block("入场", "左侧滑入", 600, { ...enter, x: curve(-160, 0) }, "outCubic"),
  block(
    "入场",
    "弹出",
    640,
    { ...enter, scale: curve(0.16, 1, [58, 1.12], [80, 0.96]) },
    "outQuad",
  ),
  block("强调", "弹跳", 840, { y: curve(0, 0, [26, -72], [54, 0], [76, -24]) }),
  block("强调", "左右抖动", 480, {
    x: curve(0, 0, [15, -14], [30, 14], [45, -10], [60, 10], [75, -5], [90, 5]),
  }),
  block("强调", "摇摆", 900, { rotate: curve(0, 0, [20, -14], [42, 12], [64, -7], [82, 4]) }),
  block("强调", "心跳", 920, { scale: curve(1, 1, [15, 1.16], [33, 1], [50, 1.1], [70, 1]) }),
  block("循环", "呼吸", 1800, pulse("scale", 1, 1.1)),
  block("循环", "漂浮", 1900, pulse("y", 0, -42)),
  block("循环", "水平往返", 1600, pulse("x", 0, 135)),
  block("循环", "顺时针", 1600, { rotate: curve(0, 360) }, "linear"),
  block("循环", "逆时针", 1600, { rotate: curve(0, -360) }, "linear"),
  block("循环", "闪烁", 900, pulse("opacity", 1, 0.18)),
  block("退场", "淡出", 500, exit),
  block("退场", "下沉退场", 650, { ...exit, y: curve(0, 80) }, "inCubic"),
  block("退场", "右侧滑出", 600, { ...exit, x: curve(0, 160) }, "inCubic"),
  block("退场", "缩小消失", 520, { ...exit, scale: curve(1, 0.12) }, "inQuad"),
];

function combo(name, ...timings) {
  return {
    name,
    category: "快捷组合",
    steps: timings.map(([label, start]) => ({
      ...blocks.find((b) => b.name === label).steps[0],
      start,
    })),
  };
}
blocks.push(
  combo("弹跳登场", ["弹出", 0], ["弹跳", 640], ["摇摆", 640]),
  combo("标题展示", ["上浮入场", 0], ["心跳", 700], ["淡出", 2100]),
  combo("轻盈悬浮", ["淡入", 0], ["漂浮", 0], ["呼吸", 0]),
  combo("强调退场", ["左右抖动", 0], ["缩小消失", 550]),
);

export const lengthOf = (a) =>
  a.duration +
  ((a.stagger?.step || 0) * (a.targets.length - 1)) / (a.stagger?.from === "center" ? 2 : 1);
export const endOf = (a) => a.start + lengthOf(a);

export function sequence(doc, targets) {
  const ids = new Set(targets);
  return doc.animations
    .filter(
      (a) =>
        typeof a.block === "string" &&
        a.block &&
        a.targets.length === ids.size &&
        a.targets.every((t) => ids.has(t)),
    )
    .sort((a, b) => a.start - b.start);
}

export function recipeOf(items, name) {
  if (!items.length) throw Error("先添加动作积木");
  const start = Math.min(...items.map((a) => a.start));
  return {
    name,
    category: "我的组合",
    steps: items.map((a) => ({
      name: a.block,
      start: a.start - start,
      duration: a.duration,
      props: a.props,
      ease: a.ease,
      ...(a.stagger && { stagger: a.stagger }),
    })),
  };
}

export function attach(doc, targets, recipe, mode, playhead) {
  if (!targets.length) throw Error("请先选择图层");
  const scene = normalize(doc);
  const active = scene.layers.filter((l) => targets.includes(l.id));
  const list = sequence(doc, targets);
  const tracks = active.flatMap((l) => Object.values(l.tracks).flat());
  const previousEnd = tracks.reduce((max, s) => Math.max(max, s.end), 0);
  let start =
    mode === "after" ? previousEnd : mode === "along" && list.length ? list.at(-1).start : playhead;
  const ids = new Set(doc.animations.map((a) => a.id));
  const additions = recipe.steps.map((step) => {
    let n = 1;
    while (ids.has(step.name + " " + n)) n++;
    const id = step.name + " " + n;
    ids.add(id);
    return {
      id,
      block: step.name,
      start: step.start,
      duration: step.duration,
      targets: [...targets],
      ease: step.ease,
      props: structuredClone(step.props),
      ...(step.stagger && { stagger: step.stagger }),
    };
  });
  // Move the whole recipe as a unit. Distinct channels can run concurrently.
  const requested = start;
  const busy = [];
  for (const a of additions) {
    for (const l of active)
      for (const prop of Object.keys(a.props)) {
        for (const s of l.tracks[prop] || []) busy.push([s.start - endOf(a), s.end - a.start]);
      }
  }
  for (const [left, right] of busy.sort((a, b) => a[0] - b[0])) {
    if (start > left && start < right) start = right;
  }
  for (const a of additions) a.start += start;
  doc.animations.push(...additions);
  return { id: additions[0].id, start, shift: start - requested };
}

export function moveBlock(doc, items, from, to) {
  // Explicit sorting makes a sequential run; never modify unrelated tracks.
  const order = items.slice();
  order.splice(to, 0, order.splice(from, 1)[0]);
  let start = items[0].start;
  for (const item of order) {
    const a = doc.animations.find((a) => a.id === item.id);
    a.start = start;
    start = endOf(a);
  }
}

export function resizeBlock(doc, id, duration) {
  if (!Number.isFinite(duration) || duration <= 0) throw Error("时长必须大于零");
  const a = doc.animations.find((a) => a.id === id);
  const end = endOf(a);
  for (const other of sequence(doc, a.targets)) {
    if (other.start >= end) other.start += duration - a.duration;
  }
  a.duration = duration;
}
