import { BASE, easeAt, normalize } from "../../../../motion/core.mjs";
import { ATMOSPHERE_TYPES, BACKDROPS, mulberry32 } from "./realistic-textures.mjs";

export const BEHAVIORS = [
  { id: "calm", name: "静息呼吸", desc: "柔和的胸腹呼吸、自然眨眼与尾尖轻摆" },
  { id: "alert", name: "警觉凝视", desc: "抬头锁视前方、双耳微动倾听环境" },
  { id: "prowl", name: "自然行进", desc: "四足潜行 / 展翅翱翔 / 锦鲤游弋（随物种自适应）" },
  { id: "pounce", name: "跃动蓄力", desc: "重心压低蓄势、舒展发力与姿态回稳" },
  { id: "groom", name: "舒展小憩", desc: "低头轻俯、半眯眼休憩与缓慢呼吸" },
];

export function defaultPartMotion(archetype, partKey, behavior, isEyelid = false) {
  if (isEyelid) {
    return {
      enabled: true,
      ampX: 0,
      ampY: 0,
      ampRotate: 0,
      ampScale: 0,
      phaseOffset: 0,
      cycles: 1,
      ease: "inOutSine",
      isBlink: true,
      blinkAt: behavior === "groom" ? 30 : 68,
      blinkHold: behavior === "groom" ? 45 : 6,
    };
  }

  const base = {
    enabled: true,
    ampX: 0,
    ampY: 0,
    ampRotate: 0,
    ampScale: 0,
    phaseOffset: 0,
    cycles: 1,
    ease: "inOutSine",
    isBlink: false,
  };

  if (archetype === "bird") {
    if (partKey === "wingNear") {
      return {
        ...base,
        ampY: behavior === "prowl" ? 14 : behavior === "pounce" ? 20 : 5,
        ampRotate: behavior === "prowl" ? 24 : behavior === "pounce" ? 32 : 7,
        cycles: behavior === "pounce" ? 2 : 1,
        phaseOffset: 5,
      };
    }
    if (partKey === "wingFar") {
      return {
        ...base,
        ampY: behavior === "prowl" ? 11 : behavior === "pounce" ? 16 : 4,
        ampRotate: behavior === "prowl" ? 21 : behavior === "pounce" ? 28 : 6,
        cycles: behavior === "pounce" ? 2 : 1,
        phaseOffset: 0,
      };
    }
    if (partKey === "tail") {
      return {
        ...base,
        ampRotate: behavior === "prowl" ? 8 : 5,
        phaseOffset: 18,
      };
    }
    if (partKey === "body") {
      return {
        ...base,
        ampY: behavior === "prowl" ? 11 : behavior === "pounce" ? 15 : 4,
        ampRotate: behavior === "prowl" ? 3 : 1.5,
        ampScale: 0.018,
        cycles: behavior === "pounce" ? 2 : 1,
        phaseOffset: 25,
      };
    }
    if (partKey === "head") {
      return {
        ...base,
        ampY: behavior === "prowl" ? 8 : 3,
        ampRotate: behavior === "alert" ? 7 : 3,
        phaseOffset: 30,
      };
    }
    return base;
  }

  if (archetype === "aquatic") {
    if (partKey === "tail") {
      return {
        ...base,
        ampY: behavior === "prowl" ? 10 : behavior === "pounce" ? 14 : 4,
        ampRotate: behavior === "prowl" ? 18 : behavior === "pounce" ? 26 : 8,
        cycles: behavior === "pounce" ? 2 : 1,
        phaseOffset: 65,
      };
    }
    if (partKey === "body" || partKey === "dorsal") {
      return {
        ...base,
        ampY: behavior === "prowl" ? 7 : 3,
        ampRotate: behavior === "prowl" ? 5 : 2,
        ampScale: 0.012,
        cycles: behavior === "pounce" ? 2 : 1,
        phaseOffset: 35,
      };
    }
    if (partKey === "head") {
      return {
        ...base,
        ampY: behavior === "prowl" ? 5 : 2,
        ampRotate: behavior === "prowl" ? 4 : 2.5,
        cycles: behavior === "pounce" ? 2 : 1,
        phaseOffset: 10,
      };
    }
    if (partKey === "pectoralL" || partKey === "pectoralR") {
      return {
        ...base,
        ampRotate: behavior === "prowl" ? 16 : 9,
        phaseOffset: partKey === "pectoralL" ? 15 : 65,
      };
    }
    return base;
  }

  // Quadruped defaults
  if (partKey === "body") {
    return {
      ...base,
      ampY: behavior === "prowl" ? 5 : behavior === "pounce" ? 12 : 3,
      ampScale: behavior === "calm" || behavior === "groom" ? 0.025 : 0.018,
      ampRotate: behavior === "pounce" ? 5 : 1,
      cycles: behavior === "prowl" ? 2 : 1,
    };
  }
  if (partKey === "head") {
    return {
      ...base,
      ampY: behavior === "prowl" ? 4 : behavior === "pounce" ? 10 : 3,
      ampX: behavior === "pounce" ? 8 : behavior === "alert" ? 3 : 0,
      ampRotate: behavior === "alert" ? 6 : behavior === "groom" ? 7 : 3.5,
      phaseOffset: 12,
    };
  }
  if (partKey === "earL" || partKey === "earR") {
    return {
      ...base,
      ampRotate: behavior === "alert" ? 11 : 6,
      phaseOffset: partKey === "earL" ? 18 : 28,
      cycles: 2,
    };
  }
  if (partKey === "tail") {
    return {
      ...base,
      ampRotate: behavior === "alert" ? 7 : behavior === "prowl" ? 12 : 9,
      phaseOffset: 30,
    };
  }
  if (partKey === "frontLeg") {
    return {
      ...base,
      ampRotate: behavior === "prowl" ? 14 : behavior === "pounce" ? 18 : 1.5,
      ampY: behavior === "prowl" ? 6 : behavior === "pounce" ? 8 : 0,
      cycles: behavior === "prowl" ? 2 : 1,
      phaseOffset: 0,
    };
  }
  if (partKey === "hindLeg") {
    return {
      ...base,
      ampRotate: behavior === "prowl" ? 13 : behavior === "pounce" ? 16 : 1.5,
      ampY: behavior === "prowl" ? 5 : behavior === "pounce" ? 6 : 0,
      cycles: behavior === "prowl" ? 2 : 1,
      phaseOffset: 50,
    };
  }
  return base;
}

export const WAVE_SHAPES = [
  { id: "sine", name: "柔和正弦（呼吸/游弋）" },
  { id: "snappy", name: "敏捷弹动（扑跃/振翅）" },
  { id: "glide", name: "滑翔停顿（凝视/翱翔）" },
];

export function waveAt(pct, cycles = 1, phaseOffset = 0, shape = "sine") {
  const rad = Math.PI * 2 * ((cycles * pct) / 100 + phaseOffset / 100);
  const s = Math.sin(rad);
  if (shape === "snappy") {
    return Math.sign(s) * Math.pow(Math.abs(s), 0.62);
  }
  if (shape === "glide") {
    return Math.sin(rad) * 0.78 + Math.sin(rad * 2) * 0.22;
  }
  return s;
}

export function applyFollowThrough(parts) {
  const order = {
    body: 0,
    dorsal: 10,
    wingFar: 8,
    wingNear: 14,
    frontLeg: 16,
    head: 20,
    earL: 30,
    earR: 35,
    pectoralL: 24,
    pectoralR: 48,
    hindLeg: 50,
    tail: 42,
  };
  return parts.map((p) => {
    if (p.isEyelid) return p;
    const lag = order[p.key] ?? 25;
    return { ...p, motion: { ...p.motion, phaseOffset: lag } };
  });
}

function buildWavePair(center, amplitude, cycles = 1, phaseOffset = 0, power = 100, shape = "sine") {
  const amp = (amplitude * power) / 100;
  if (Math.abs(amp) < 1e-5) return null;
  const steps = Math.max(8, Math.round(cycles) * 8);
  const valAt = (pct) => Number((center + amp * waveAt(pct, cycles, phaseOffset, shape)).toFixed(4));
  const from = valAt(0);
  const keyframes = [];
  for (let i = 1; i < steps; i++) {
    const at = Number(((i * 100) / steps).toFixed(3));
    keyframes.push({ at, value: valAt(at) });
  }
  return { from, to: from, keyframes };
}

function buildBlinkPair(blinkAt = 68, blinkHold = 6) {
  const t1 = Math.max(5, Math.min(82, blinkAt));
  const t2 = Math.min(88, t1 + 3);
  const t3 = Math.min(93, t2 + Math.max(2, blinkHold));
  const t4 = Math.min(97, t3 + 3);
  return {
    from: 0,
    to: 0,
    keyframes: [
      { at: t1, value: 0 },
      { at: t2, value: 1 },
      { at: t3, value: 1 },
      { at: t4, value: 0 },
    ],
  };
}

export function buildRealisticDoc({
  canvasWidth = 800,
  canvasHeight = 640,
  duration = 3600,
  power = 100,
  backdrop = "snow-night",
  customBg = "#101822",
  atmosphere = "none",
  parts = [],
  partBitmaps = new Map(),
  groupName = "写实动物",
}) {
  const bgObj = BACKDROPS.find((b) => b.id === backdrop);
  const background = backdrop === "custom" ? customBg : bgObj?.color || "#101822";

  const layers = [];
  const animations = [];

  for (const part of parts) {
    if (part.visible === false) continue;
    const bitmap = partBitmaps.get(part.id);
    if (!bitmap) continue;
    layers.push({
      id: part.id,
      type: "rect",
      part: "trace",
      bitmap,
      fill: "#ffffff",
      x: Math.round(part.x),
      y: Math.round(part.y),
      width: Math.max(4, Math.round(part.w)),
      height: Math.max(4, Math.round(part.h)),
      pivotX: Math.round((part.px ?? part.w / 2) * 10) / 10,
      pivotY: Math.round((part.py ?? part.h / 2) * 10) / 10,
      ...(part.mountAngle ? { mountAngle: part.mountAngle } : {}),
      ...(part.mountScale && part.mountScale !== 1 ? { mountScale: part.mountScale } : {}),
      group: groupName,
    });

    const m = part.motion;
    if (!m || !m.enabled) continue;
    const props = {};
    if (m.isBlink) {
      props.opacity = buildBlinkPair(m.blinkAt, m.blinkHold);
    } else {
      const shape = m.waveShape || "sine";
      const px = buildWavePair(0, m.ampX ?? 0, m.cycles ?? 1, m.phaseOffset ?? 0, power, shape);
      const py = buildWavePair(0, m.ampY ?? 0, m.cycles ?? 1, m.phaseOffset ?? 0, power, shape);
      const pr = buildWavePair(0, m.ampRotate ?? 0, m.cycles ?? 1, m.phaseOffset ?? 0, power, shape);
      const ps = buildWavePair(1, m.ampScale ?? 0, m.cycles ?? 1, m.phaseOffset ?? 0, power, shape);
      if (px) props.x = px;
      if (py) props.y = py;
      if (pr) props.rotate = pr;
      if (ps) props.scale = ps;
    }

    if (Object.keys(props).length > 0) {
      animations.push({
        id: `${part.id} · 动作`,
        targets: [part.id],
        start: 0,
        duration,
        ease: m.isBlink ? "inOutSine" : "linear",
        props,
      });
    }
  }

  // Optional atmospheric particles encoded as real Motion Studio layers so MP4/TSX matches preview
  if (atmosphere && atmosphere !== "none" && ATMOSPHERE_TYPES.some((a) => a.id === atmosphere)) {
    const rand = mulberry32(4242);
    const count = 12;
    for (let i = 0; i < count; i++) {
      const pid = `氛围粒子 ${i + 1}`;
      const size = Math.round(4 + rand() * 5);
      const sx = Math.round(rand() * (canvasWidth - 40));
      const sy = Math.round(rand() * (canvasHeight - 60));
      const fill =
        atmosphere === "snow"
          ? "#eef6ff"
          : atmosphere === "firefly"
            ? "#ffe178"
            : atmosphere === "caustics"
              ? "#8debe0"
              : "#ffecc2";
      layers.push({
        id: pid,
        type: "circle",
        x: sx,
        y: sy,
        width: atmosphere === "caustics" ? size * 4 : size,
        height: atmosphere === "caustics" ? Math.max(4, Math.round(size * 1.2)) : size,
        fill,
        group: groupName,
      });
      const driftX = Math.round((rand() - 0.5) * 48);
      const driftY = atmosphere === "snow" ? Math.round(32 + rand() * 48) : Math.round(-28 - rand() * 34);
      animations.push({
        id: `${pid} 漂浮`,
        targets: [pid],
        start: 0,
        duration,
        ease: "inOutSine",
        props: {
          x: { from: 0, to: 0, keyframes: [{ at: 50, value: driftX }] },
          y: { from: 0, to: 0, keyframes: [{ at: 50, value: driftY }] },
          opacity: {
            from: 0.15,
            to: 0.15,
            keyframes: [
              { at: 25 + (i % 3) * 10, value: 0.72 },
              { at: 75, value: 0.28 },
            ],
          },
        },
      });
    }
  }

  const doc = {
    canvas: { width: canvasWidth, height: canvasHeight, fps: 30, background },
    duration,
    layers,
    animations,
  };
  normalize(doc);
  return doc;
}

export function samplePose(tracks, time) {
  const pose = { ...BASE };
  for (const prop of Object.keys(BASE)) {
    const segments = tracks?.[prop] || [];
    if (!segments.length) continue;
    let v = segments[0].from;
    for (const s of segments) {
      if (time < s.start) break;
      if (time < s.end) {
        const p = (time - s.start) / Math.max(1e-6, s.end - s.start);
        v = s.from + (s.to - s.from) * easeAt(s.ease, p);
        break;
      }
      v = s.to;
    }
    pose[prop] = v;
  }
  return pose;
}
