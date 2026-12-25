import { PRESET_MODULES } from "./modules.mjs";
import { bounds, mount } from "./assembly.mjs";
import { normalize } from "./schema.mjs";

export const imageParts = [
  { type: "Rotor", name: "原形旋转", description: "保留圆形零件的纹理，绕圆心旋转" },
  { type: "Lift", name: "原形升降", description: "选区竖直往复" },
  { type: "Slide", name: "原形平移", description: "选区水平往复" },
  ...PRESET_MODULES.filter(
    (m) => !["结构与图框", "标注与指示"].includes(m.category) || m.type === "BracketMountModule",
  ).map(({ type, name, description }) => ({ type, name, description })),
];

export function cleanRegions(input) {
  if (!Array.isArray(input)) return [];
  return input
    .flatMap((r) => {
      if (
        !imageParts.some((m) => m.type === r?.type) ||
        ![r.x, r.y, r.w, r.h].every(Number.isFinite)
      )
        return [];
      const x = Math.max(0, Math.round(r.x)),
        y = Math.max(0, Math.round(r.y));
      const w = Math.min(1000 - x, Math.round(r.x + r.w) - x),
        h = Math.min(1000 - y, Math.round(r.y + r.h) - y);
      if (w < 10 || h < 10) return [];
      return [
        {
          type: r.type,
          x,
          y,
          w,
          h,
          angle: Number.isFinite(r.angle) ? r.angle % 360 : 0,
          reverse: r.reverse === true,
        },
      ];
    })
    .slice(0, 16);
}

// Gradient-directed Hough voting. Work on a thumbnail and verify angular
// coverage on each candidate to reject straight lines and partial arcs.
export function circles({ data, width: w, height: h }) {
  const gray = new Float32Array(w * h),
    edges = [];
  for (let i = 0; i < gray.length; i++)
    gray[i] = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const dx = gray[i + 1] - gray[i - 1],
        dy = gray[i + w] - gray[i - w],
        mag = Math.hypot(dx, dy);
      if (mag > 40) edges.push({ x, y, u: dx / mag, v: dy / mag });
    }
  const found = [],
    votes = new Uint16Array(w * h);
  for (let r = 10; r <= Math.min(w, h) / 2; r += 2) {
    votes.fill(0);
    for (const p of edges)
      for (const sign of [-1, 1]) {
        const x = Math.round(p.x + sign * r * p.u),
          y = Math.round(p.y + sign * r * p.v);
        if (x < r - 2 || y < r - 2 || x > w - r + 1 || y > h - r + 1) continue;
        const i = x + y * w;
        for (const j of [i - w, i, i + w]) {
          votes[j - 1]++;
          votes[j]++;
          votes[j + 1]++;
        }
      }
    const candidates = [];
    for (let i = 0; i < votes.length; i++) {
      if (
        votes[i] < Math.max(12, r * 0.34) ||
        votes[i] < votes[i - 1] ||
        votes[i] <= votes[i + 1] ||
        votes[i] < votes[i - w] ||
        votes[i] <= votes[i + w]
      )
        continue;
      candidates.push(i);
    }
    for (const peak of candidates.sort((a, b) => votes[b] - votes[a]).slice(0, 20)) {
      const x = peak % w,
        y = Math.floor(peak / w);
      let hits = 0;
      for (let j = 0; j < 64; j++) {
        const a = (j * Math.PI) / 32,
          cos = Math.cos(a),
          sin = Math.sin(a);
        for (let t = r - 2; t <= r + 2; t++) {
          const i = Math.round(x + t * cos) + w * Math.round(y + t * sin);
          const dx = gray[i + 1] - gray[i - 1],
            dy = gray[i + w] - gray[i - w];
          const gradient = Math.hypot(dx, dy);
          if (gradient > 32 && Math.abs(dx * cos + dy * sin) > 0.9 * gradient) {
            hits++;
            break;
          }
        }
      }
      if (hits >= 51) found.push({ x, y, r, score: hits * Math.sqrt(r) + votes[peak] * 0.45 });
    }
  }
  const picked = [];
  for (const c of found.sort((a, b) => b.score - a.score)) {
    if (!picked.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < (p.r + c.r) * 0.96)) picked.push(c);
    if (picked.length >= 6) break;
  }
  return cleanRegions(
    picked.map(({ x, y, r }) => ({
      type: "Rotor",
      x: (1000 * (x - r)) / w,
      y: (1000 * (y - r)) / h,
      w: (2000 * r) / w,
      h: (2000 * r) / h,
    })),
  );
}

export function imageProject({ width, height, outline, texture }, regions, showBody = true) {
  const ratio = Math.min(1152 / width, 610 / height);
  const box = {
    x: (1280 - width * ratio) / 2,
    y: (720 - height * ratio) / 2,
    width: width * ratio,
    height: height * ratio,
  };
  const layers = [],
    animations = [];
  function trace(id, bitmap, rect, type = "rect") {
    const l = { id, type, part: "trace", bitmap, ...rect, fill: "#152d40" };
    layers.push(l);
    return l;
  }
  if (showBody || !regions.length) {
    for (const [i, bitmap] of [outline, texture].entries()) {
      const layer = trace(i ? "表面材质" : "结构轮廓", bitmap, box);
      layer.group = "主体";
      animations.push({
        id: i ? "显现金属表面" : "描绘轮廓",
        targets: [layer.id],
        start: i * 520,
        duration: 840,
        ease: "outSine",
        props: { opacity: { from: i ? 0 : 0.25, to: 1 } },
      });
    }
  }
  for (const [index, r] of regions.entries()) {
    const prefix = index + 1 + " · " + imageParts.find((p) => p.type === r.type).name;
    const width = (box.width * r.w) / 1000,
      height = (box.height * r.h) / 1000;
    const center = {
      x: box.x + (box.width * (r.x + r.w / 2)) / 1000,
      y: box.y + (box.height * (r.y + r.h / 2)) / 1000,
    };
    const mod = PRESET_MODULES.find((p) => p.type === r.type);
    const direction = r.reverse ? -1 : 1;
    if (mod) {
      const params = { ...mod.defaultParams };
      if ("angle" in params) params.angle *= direction;
      const built = mod.build(params, prefix);
      const b = bounds(built.layers);
      mount(built.layers, b, r.angle, 1);
      const rotated = bounds(built.layers);
      const factor = Math.min(width / rotated.width, height / rotated.height);
      mount(built.layers, rotated, 0, factor, center);
      layers.push(...built.layers);
      animations.push(...built.animations);
    } else {
      const spins = r.type === "Rotor",
        size = Math.min(width, height);
      const w = spins ? size : width,
        h = spins ? size : height;
      const layer = trace(
        prefix,
        r.bitmap,
        { x: center.x - w / 2, y: center.y - h / 2, width: w, height: h },
        spins ? "circle" : "rect",
      );
      layer.group = prefix;
      layer.mountAngle = r.angle;
      const prop = spins ? "rotate" : r.type === "Lift" ? "y" : "x";
      const distance = direction * (prop === "y" ? -h : w) * 0.27;
      animations.push({
        id: prefix + " · 运行",
        targets: [prefix],
        start: 640,
        duration: 4000,
        ease: "inOutSine",
        props: {
          [prop]: spins
            ? { from: 0, to: direction * 720 }
            : {
                from: 0,
                to: 0,
                keyframes: [
                  { at: 25, value: distance },
                  { at: 50, value: 0 },
                  { at: 75, value: distance },
                ],
              },
        },
      });
    }
  }
  const doc = {
    canvas: { width: 1280, height: 720, background: "#091622", fps: 30 },
    duration: 4800,
    layers,
    animations,
  };
  normalize(doc);
  return doc;
}
