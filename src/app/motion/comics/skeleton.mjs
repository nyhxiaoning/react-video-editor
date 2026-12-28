import { baseOf, lengthOf, validBindings } from "./binding.mjs";
const rad = Math.PI / 180;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const delta = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
const angle = (x, y) => Math.atan2(-x, y) / rad;
function offset([x, y], dx, dy, d) {
  const a = d * rad,
    c = Math.cos(a),
    s = Math.sin(a);
  return [x + dx * c - dy * s, y + dx * s + dy * c];
}
export const rest = {
  x: 256,
  y: 321,
  body: 0,
  head: 0,
  la: 25,
  lb: 8,
  ra: -25,
  rb: -8,
  lt: 10,
  ls: 2,
  rt: -10,
  rs: -2,
};
export const presets = {
  站立: [rest],
  招手: [
    { ...rest, ra: -73, rb: -142, head: -6 },
    { ...rest, ra: -91, rb: -195, head: 6 },
    { ...rest, ra: -82, rb: -133, head: -6 },
  ],
  欢呼: [
    { ...rest, la: 92, lb: 134, ra: -92, rb: -134 },
    { ...rest, y: 285, la: 124, lb: 158, ra: -124, rb: -158, lt: 24, rt: -24 },
  ],
  奔跑: [
    { ...rest, body: 12, la: 50, lb: 95, ra: -62, rb: 12, lt: 42, ls: 85, rt: -54, rs: -24 },
    { ...rest, y: 311, body: 8, la: -62, lb: 12, ra: 50, rb: 95, lt: -54, ls: -24, rt: 42, rs: 85 },
  ],
  鞠躬: [rest, { ...rest, body: 28, head: 18, la: 3, lb: -20, ra: -4, rb: 20 }],
};
export const baseBody = {
  headSize: 100,
  width: 100,
  arm: 100,
  leg: 100,
  face: "圆脸",
  eye: "圆眼",
  coat: "卫衣",
  pants: "长裤",
  hand: "手掌",
  shoe: "球鞋",
  accessory: "无",
  trousers: "#464973",
  shoes: "#ff805a",
};
export const newRig = () => ({
  body: { ...baseBody },
  clip: { name: "招手", frames: structuredClone(presets.招手), loop: true },
});
export function validClip(clip) {
  return (
    typeof clip?.name === "string" &&
    typeof clip.loop === "boolean" &&
    Array.isArray(clip.frames) &&
    clip.frames.length > 0 &&
    clip.frames.length <= 16 &&
    clip.frames.every((f) =>
      Object.keys(rest).every((k) => Number.isFinite(f?.[k]) && Math.abs(f[k]) <= 3600),
    )
  );
}
export function validRig(rig) {
  return (
    validClip(rig?.clip) &&
    !!rig.body &&
    validBindings(rig.body) &&
    ["headSize", "width", "arm", "leg"].every(
      (k) => Number.isFinite(rig.body?.[k]) && rig.body[k] >= 60 && rig.body[k] <= 145,
    )
  );
}
export function mirror(f) {
  const next = { ...f, x: 512 - f.x, body: -f.body, head: -f.head };
  for (const k of "abts") {
    next["l" + k] = -f["r" + k];
    next["r" + k] = -f["l" + k];
  }
  return next;
}
export function skeleton(body, f) {
  const hip = [f.x, f.y],
    neck = offset(hip, 0, -lengthOf(body, "body"), f.body);
  const bones = { body: { p: hip, d: f.body }, head: { p: neck, d: f.body + f.head } };
  const handles = {
    root: hip,
    body: neck,
    head: offset(neck, 0, (-82 * body.headSize) / 100, bones.head.d),
  };
  const chains = {};
  for (const side of ["l", "r"]) {
    const sign = side === "l" ? -1 : 1;
    for (const arm of [true, false]) {
      const a = side + (arm ? "a" : "t"),
        b = side + (arm ? "b" : "s");
      const base = offset(hip, ...baseOf(body, a), f.body);
      const length = lengthOf(body, a),
        lower = lengthOf(body, b);
      const middle = offset(base, 0, length, f[a]);
      const end = offset(middle, 0, lower, f[b]);
      bones[a] = { p: base, d: f[a] };
      bones[b] = { p: middle, d: f[b] };
      bones[side + (arm ? "hand" : "foot")] = {
        p: end,
        d: arm ? f[b] : clamp(delta(0, f[b]) * 0.32, -32, 32),
      };
      handles[a] = middle;
      handles[b] = end;
      chains[a] = chains[b] = { a, b, base, length, lower, sign };
    }
  }
  return { bones, handles, chains };
}
export function dragJoint(body, f, key, [x, y]) {
  const { handles, chains } = skeleton(body, f);
  if (key === "root") return { ...f, x: clamp(x, 125, 387), y: clamp(y, 240, 350) };
  if (key === "body" || key === "head") {
    const [cx, cy] = handles[key === "body" ? "root" : "body"];
    const tilt = angle(cx - x, cy - y) - (key === "head" ? f.body : 0);
    return { ...f, [key]: clamp(delta(0, tilt), -55, 55) };
  }
  const {
    a,
    b,
    base: [cx, cy],
    length,
    lower,
    sign,
  } = chains[key];
  const dir = angle(x - cx, y - cy);
  if (key === a) {
    // Aim the lower link back toward the previous wrist/ankle, allowing a bend reversal.
    const [mx, my] = offset([cx, cy], 0, length, dir);
    return { ...f, [a]: dir, [b]: angle(handles[b][0] - mx, handles[b][1] - my) };
  }
  // Two-link IK for independently calibrated upper and lower segments.
  const distance = clamp(
    Math.hypot(x - cx, y - cy),
    Math.max(0.01, Math.abs(length - lower)),
    length + lower,
  );
  const side = Math.sign(delta(f[a], f[b])) || sign;
  const tilt = (l, r) =>
    Math.acos(clamp((distance ** 2 + l ** 2 - r ** 2) / (2 * distance * l), -1, 1)) / rad;
  return { ...f, [a]: dir - side * tilt(length, lower), [b]: dir + side * tilt(lower, length) };
}
export function sampleClip(clip, t) {
  const { frames, loop } = clip;
  const progress = clamp(t, 0, 1) * (frames.length - (loop ? 0 : 1));
  const i = Math.floor(progress) % frames.length;
  const from = frames[i],
    to = frames[(i + 1) % frames.length],
    u = (1 - Math.cos(Math.PI * (progress % 1))) / 2;
  return Object.fromEntries(
    Object.keys(rest).map((k) => [
      k,
      from[k] + u * (k === "x" || k === "y" ? to[k] - from[k] : delta(from[k], to[k])),
    ]),
  );
}
export const order = [
  "lt",
  "ls",
  "lfoot",
  "rt",
  "rs",
  "rfoot",
  "body",
  "head",
  "la",
  "lb",
  "lhand",
  "ra",
  "rb",
  "rhand",
];
export const names = {
  root: "腰部",
  body: "肩颈",
  head: "头部",
  la: "左肘",
  lb: "左腕",
  ra: "右肘",
  rb: "右腕",
  lt: "左膝",
  ls: "左踝",
  rt: "右膝",
  rs: "右踝",
  lfoot: "左鞋",
  rfoot: "右鞋",
  lhand: "左手",
  rhand: "右手",
};
// Bake joint positions so the existing flat Motion Studio tracks retain parent-child motion.
export function boneTracks(rig, ms) {
  const steps =
    rig.clip.frames.length === 1 ? 1 : 12 * (rig.clip.frames.length - (rig.clip.loop ? 0 : 1));
  const samples = Array.from(
    { length: steps + 1 },
    (_, i) => skeleton(rig.body, sampleClip(rig.clip, i / steps)).bones,
  );
  const tracks = [];
  for (const key of order) {
    const initial = samples[0][key],
      props = {};
    const angles = [];
    for (const { [key]: bone } of samples) {
      const prev = angles.at(-1);
      angles.push(prev === undefined ? bone.d : prev + delta(prev, bone.d));
    }
    for (const [i, prop] of ["x", "y", "rotate"].entries()) {
      const values = samples.map((sample, n) =>
        i === 2 ? angles[n] : sample[key].p[i] - initial.p[i],
      );
      if (values.every((v) => v === 0)) continue;
      props[prop] = {
        from: values[0],
        to: values.at(-1),
        keyframes: values.every((v) => v === values[0])
          ? []
          : values.slice(1, -1).map((value, j) => ({ at: (100 * (j + 1)) / steps, value })),
      };
    }
    if (Object.keys(props).length)
      tracks.push({
        id: names[key] + "姿势",
        targets: [names[key]],
        start: 0,
        duration: ms,
        ease: "linear",
        props,
      });
  }
  return tracks;
}
