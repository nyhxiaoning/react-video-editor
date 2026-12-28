import { styleOf, panelColors, styleArt } from "./comic-styles.mjs";
import { dress, human } from "./roles.mjs";
import { presets } from "./skeleton.mjs";
import { petPhoto } from "./heads.mjs";
import { objectImage } from "./objects.mjs";
import { puppetSource } from "./puppet-art.mjs";
import { scenery } from "./scenes.mjs";
import { stack, poses, tailPoint } from "./composition.mjs";
import { compilePortrait } from "../portrait-motion.mjs";
import { photoData, customSource } from "./characters.mjs";
import { mount } from "../../../../motion/assembly.mjs";
import { prepare } from "../animals/animation.mjs";
import { animals, defaults } from "../animals/stickers.mjs";
import { insertAnimal } from "../animals/collection.mjs";
import { blocks } from "../../../../motion/blocks.mjs";
import { normalize, samplePose } from "../../../../motion/core.mjs";

export const size = { width: 1120, height: 720, fps: 30, background: "#fff6dd" };
export const palettes = [
  ["晴日", "#ffdb81", "#ffaf69", "#ff8560"],
  ["薄荷", "#b4e8da", "#76c5b9", "#549a98"],
  ["暮色", "#d2cbff", "#ac94e8", "#735cb5"],
  ["桃子", "#ffd4cb", "#f8acaf", "#df7897"],
  ["蓝天", "#bce4ff", "#8ac5ea", "#618bbc"],
];
export const motions = blocks.filter((b) =>
  ["弹跳", "左右抖动", "摇摆", "心跳", "漂浮", "呼吸"].includes(b.name),
);
export const actor = (animal = 0, mood = 0) => ({
  animal,
  mood,
  power: 100,
  motion: "",
  enabled: true,
});
export const line = (text = "", speaker = 0) => ({ text, speaker, style: "对白", ms: 2200 });
export const panel = (caption = "", text = "", speaker = 0, bg = 0, left = 2, right = 0) => ({
  caption,
  bg,
  cast: [actor(0, left), actor(1, right)],
  lines: [line(text, speaker)],
  font: 48,
  ink: "#30243a",
});
function sample(name, title, comicStyle, rows) {
  return {
    name,
    title,
    panels: rows.map(([caption, text, speaker, left, right], i) => {
      const p = panel(
        caption,
        text,
        speaker,
        comicStyle === "dream" ? 2 : comicStyle === "office" ? 1 : 0,
        left,
        right,
      );
      p.comicStyle = comicStyle;
      p.lines[0].layout = { x: 0, y: -56, scale: 1 };
      if (comicStyle === "office") {
        p.cast = [dress("女性", "职场"), human("男性")].map((c, n) => {
          const action = n === speaker && i === 0 ? "招手" : n === 0 && i === 3 ? "鞠躬" : "站立";
          c.rig.clip = { name: action, frames: structuredClone(presets[action]), loop: true };
          return { ...c, enabled: true, mood: n ? right : left };
        });
      } else p.cast[speaker].motion = comicStyle === "dream" ? "漂浮" : "弹跳";
      return p;
    }),
  };
}
export const templates = [
  {
    name: "故事连载",
    title: "消失的月亮",
    panels: [
      panel("周五 · 屋顶", "今晚的月亮去哪儿了？", 0, 2, 2, 6),
      panel("三分钟前", "我把它放进冰箱了。", 1, 4, 6, 7),
      panel("厨房 · 未完待续", "不信你看，它还在发光！", 1, 0, 6, 0),
    ],
  },
  {
    name: "日常记录",
    title: "今天也有小确幸",
    panels: [
      panel("07:30 · 起床", "再睡五分钟……", 0, 4, 5, 2),
      panel("08:20 · 门口", "早饭给你带好了！", 1, 1, 1, 0),
    ],
  },
  {
    name: "短笑话",
    title: "早起的秘诀",
    panels: [
      panel("周一 · 早餐前", "你怎么每天都能早起？", 0, 0, 2, 7),
      panel("答案揭晓", "我每天定了八个闹钟。", 1, 1, 6, 7),
      panel("追问", "八个？那前七个呢？", 0, 4, 6, 7),
      panel("08:59 · 真相", "前七个负责叫醒邻居。", 1, 3, 3, 5),
    ],
  },
  { name: "空白四格", title: "新四格", panels: [panel()] },
  { name: "自由创作", title: "新篇章", panels: [panel("第一幕", "从这里开始吧！")] },
  sample("热血挑战", "最后一圈", "rush", [
    ["最后一圈", "腿已经不听使唤了！", 0, 4, 6],
    ["还剩一百米", "那就让耳朵先跑！", 1, 2, 7],
    ["终点线前", "我听见开罐头的声音了！", 0, 6, 0],
    ["赛后采访", "冠军说，明天换金枪鱼。", 1, 7, 0],
  ]),
  sample("职场短会", "五分钟短会", "office", [
    ["周一 · 09:00", "今天只开五分钟。", 0, 0, 2],
    ["09:04", "那我们先定个议程？", 1, 2, 7],
    ["09:05", "时间到了，散会。", 0, 7, 6],
    ["09:06", "我约了明天讨论议程的会。", 1, 5, 0],
  ]),
  sample("奇妙梦境", "云朵失物处", "dream", [
    ["入梦", "你好，我丢了一场梦。", 0, 4, 2],
    ["云朵失物处", "是不是会飞，还带着鱼香？", 1, 6, 7],
    ["找到了", "对！能帮我打包吗？", 0, 0, 1],
    ["闹钟响起", "已经寄到你下一次午睡啦。", 1, 5, 0],
  ]),
];
export const duration = (p) => p.lines.reduce((s, l) => s + l.ms, 0);
const ink = "#30243a";
function art(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  paint(g);
  return c.toDataURL();
}
function backdrop(p) {
  return art(1120, 720, (g) => paintPanel(g, p));
}
export function paintPanel(g, p) {
  const theme = styleOf(p.comicStyle);
  const classic = theme.id === "classic";
  const [sky, light, deep] = panelColors(theme, palettes[p.bg].slice(1));
  g.fillStyle = sky;
  g.fillRect(0, 0, 1120, 720);
  if (classic) {
    g.fillStyle = light;
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      g.beginPath();
      g.moveTo(560, 500);
      g.lineTo(560 + 900 * Math.cos(a), 500 + 900 * Math.sin(a));
      g.lineTo(560 + 900 * Math.cos(a + 0.08), 500 + 900 * Math.sin(a + 0.08));
      g.fill();
    }
    g.fillStyle = deep + "66";
    for (let x = 0; x < 1120; x += 16)
      for (let y = 0; y < 630; y += 16) {
        g.beginPath();
        g.arc(x, y, Math.max(0, 3.4 - Math.min(x, 1120 - x) / 95), 0, Math.PI * 2);
        g.fill();
      }
  }
  scenery(g, p.scene, sky, light, deep);
  g.fillStyle = light;
  g.fillRect(0, 603, 1120, 117);
  g.fillStyle = deep;
  g.fillRect(0, 601, 1120, 5);
  if (!classic) {
    styleArt(g, theme, [sky, light, deep], p.scene, p.caption);
    g.fillStyle = theme.ink + "38";
  }
  for (const [i, c] of p.cast.entries()) {
    if (!c.enabled || p.hidden?.includes("actor" + i)) continue;
    const s = c.layout?.scale ?? 1;
    const x = (spots(p)[i] ?? 560) + (c.layout?.x ?? 0) + 246 * (s - 1);
    g.beginPath();
    g.ellipse(x, 635 + (c.layout?.y ?? 0) + 440 * (s - 1), 164 * s, 23 * s, 0, 0, 2 * Math.PI);
    g.fill();
  }
  if (classic)
    for (const [x, y, r] of [
      [84, 295, 24],
      [1010, 380, 37],
      [576, 420, 22],
      [991, 310, 14],
      [142, 255, 12],
    ]) {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const t = (i * Math.PI) / 4;
        g.lineTo(
          x + Math.cos(t) * (i % 2 ? r * 0.3 : r),
          y + Math.sin(t) * (i % 2 ? r * 0.3 : r) * 1.25,
        );
      }
      g.closePath();
      g.fillStyle = "#fff8db";
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 4;
      g.stroke();
    }
  g.strokeStyle = theme.ink;
  g.lineWidth = classic ? 20 : theme.line * 3;
  g.strokeRect(0, 0, 1120, 720);
  if (theme.id === "dream" || theme.id === "pop") {
    g.strokeStyle = "#fffbea";
    g.lineWidth = 3;
    g.strokeRect(13, 13, 1094, 694);
  }
}
function spots(p) {
  return [
    p.cast[1].enabled ? 305 : 560,
    p.cast[0].enabled ? 815 : 560,
    ...p.cast.slice(2).map(() => 560),
  ];
}
export function paintBubble(g, w, h, tip, style, comicStyle) {
  const theme = styleOf(comicStyle);
  const dx = tip.x - w / 2,
    dy = tip.y - h / 2;
  const horizontal = Math.abs(dx) * h > Math.abs(dy) * w;
  const edge = horizontal ? (dx < 0 ? 4 : w + 4) : dy < 0 ? 4 : h + 4;
  const clamp = (v, max) => Math.min(max - 36, Math.max(44, v));
  const x = horizontal ? edge : clamp(tip.x, w),
    y = horizontal ? clamp(tip.y, h) : edge;
  const rx = horizontal ? 0 : 26,
    ry = horizontal ? 18 : 0;
  const box = () => {
    g.beginPath();
    if (theme.id === "rush") {
      g.moveTo(4, 24);
      g.lineTo(30, 4);
      g.lineTo(w + 4, 4);
      g.lineTo(w + 4, h - 18);
      g.lineTo(w - 21, h + 4);
      g.lineTo(4, h + 4);
      g.closePath();
    } else g.roundRect(4, 4, w, h, style === "旁白" ? Math.min(10, theme.radius) : theme.radius);
    g.fill();
    g.stroke();
    if (style === "对白") {
      g.beginPath();
      g.moveTo(x - rx, y - ry);
      g.lineTo(tip.x, tip.y);
      g.lineTo(x + rx, y + ry);
      g.fill();
      g.stroke();
    } else if (style === "心声") {
      for (const [cx, cy, r] of [
        [x + (tip.x - x) * 0.4, y + (tip.y - y) * 0.4, 13],
        [tip.x, tip.y, 7],
      ]) {
        g.beginPath();
        g.arc(cx, cy, r, 0, 7);
        g.fill();
        g.stroke();
      }
    }
  };
  g.lineWidth = theme.line;
  g.lineJoin = "round";
  g.strokeStyle = theme.ink;
  if (theme.shadow) {
    g.fillStyle = theme.id === "pop" ? "#fd4c75" : theme.id === "dream" ? "#ab92ed" : theme.ink;
    g.translate(theme.shadow, theme.shadow);
    box();
    g.translate(-theme.shadow, -theme.shadow);
  }
  g.fillStyle = style === "旁白" ? theme.note : theme.paper;
  box();
}
const sprites = new Map();
async function character(c, ms, lines, index) {
  if (c.rig) return puppetSource(c, ms);
  if (c.parts?.length) {
    const layers = await Promise.all(
      c.parts.map(async ({ photo, id, x, y, width, height, pivotX, pivotY }) => ({
        id,
        x,
        y,
        width,
        height,
        pivotX,
        pivotY,
        type: "rect",
        part: "trace",
        fill: "#fff",
        bitmap: await photoData(photo),
      })),
    );
    return compilePortrait(layers, lines, index, c.acting);
  }
  const key = JSON.stringify([c.animal, c.breed, c.fur, c.mood, c.power, c.headSwap]);
  const custom = c.photo || c.cut;
  if (!custom && !sprites.has(key)) {
    if (sprites.size > 36) sprites.delete(sprites.keys().next().value);
    sprites.set(
      key,
      prepare({
        ...defaults,
        ...(await petPhoto(c.headSwap)),
        animal: c.animal,
        breed: c.breed,
        fur: c.fur,
        mood: c.mood,
        power: c.power,
        caption: "",
      }).then((m) => m.documentData()),
    );
  }
  const source = custom ? await customSource(c, ms) : await sprites.get(key);
  const result = {
    ...source,
    duration: ms,
    animations: source.animations.map((a) => ({ ...a, props: { ...a.props }, duration: ms })),
  };
  const step = motions.find((b) => b.name === c.motion)?.steps[0];
  if (step) {
    const targets = source.layers.filter((l) => !l.id.startsWith("点缀")).map((l) => l.id);
    for (const a of result.animations)
      if (a.targets.every((id) => targets.includes(id)))
        for (const k of Object.keys(step.props)) delete a.props[k];
    result.animations = result.animations.filter((a) => Object.keys(a.props).length);
    result.animations.push({
      id: step.name,
      block: step.name,
      targets,
      props: step.props,
      start: 0,
      duration: ms,
      ease: step.ease,
    });
  }
  return result;
}
function wrap(text, max) {
  return text.split("\n").flatMap((line) => {
    const chars = Array.from(line),
      lines = [];
    do {
      lines.push(chars.splice(0, max).join(""));
    } while (chars.length);
    return lines;
  });
}
export async function comicDocument(episode, boxes = []) {
  const doc = { canvas: { ...size }, layers: [], animations: [], duration: 0 };
  let start = 0;
  for (const [i, p] of episode.panels.entries()) {
    const first = doc.layers.length,
      ranks = new Map(),
      order = stack(p);
    const tag = "镜" + (i + 1) + " · ",
      ms = duration(p);
    function place(key, layout, layers, x, y, w, h, line) {
      const scale = layout?.scale ?? 1;
      const target = { x: x + (layout?.x ?? 0), y: y + (layout?.y ?? 0) };
      if (layout) mount(layers, { x, y }, 0, scale, target);
      const box = {
        ...target,
        key,
        w: w * scale,
        h: h * scale,
        line,
        scale,
        ids: new Set(layers.map((l) => l.id)),
      };
      if (key !== "text") for (const layer of layers) ranks.set(layer.id, order.indexOf(key));
      boxes.push(box);
      return box;
    }
    function image(name, x, y, width, height, bitmap, group) {
      doc.layers.push({
        id: tag + name,
        type: "rect",
        part: "trace",
        bitmap,
        x,
        y,
        width,
        height,
        fill: "#fff",
        group,
      });
    }
    function text(name, value, x, y, width, fontSize, color, group) {
      doc.layers.push({
        id: tag + name,
        type: "text",
        text: value,
        x,
        y,
        width,
        height: Math.ceil(fontSize * 1.35),
        fontSize,
        color,
        group,
      });
    }
    function gate(group, at, end) {
      const targets = doc.layers.filter((l) => l.group === group).map((l) => l.id);
      if (at > 0)
        doc.animations.push({
          id: group + " 出现",
          targets,
          start: at - 1,
          duration: 1,
          ease: "linear",
          props: { opacity: { from: 0, to: 1 } },
        });
      if (end)
        doc.animations.push({
          id: group + " 收起",
          targets,
          start: end - 1,
          duration: 1,
          ease: "linear",
          props: { opacity: { from: 1, to: 0 } },
        });
    }
    const bg = tag + "场景";
    image("背景", 0, 0, 1120, 720, backdrop(p), bg);
    if (p.caption.trim() && !p.hidden?.includes("caption")) {
      const width = Math.min(1000, Array.from(p.caption).length * 26 + 52);
      doc.layers.push({
        id: tag + "旁白底色",
        group: bg,
        type: "rect",
        x: 32,
        y: 30,
        width,
        height: 51,
        fill: styleOf(p.comicStyle).ink,
      });
      text("旁白", p.caption, 52, 42, width - 25, 26, "#fff9df", bg);
      place("caption", p.captionLayout, doc.layers.slice(-2), 32, 30, width, 51);
    }
    gate(bg, start);
    for (const [index, c] of p.cast.entries()) {
      if (!c.enabled || p.hidden?.includes("actor" + index)) continue;
      const x = spots(p)[index] ?? 560;
      const before = doc.layers.length;
      insertAnimal(
        doc,
        await character(c, ms, p.lines, index),
        tag +
          (index > 1 ? "角色" + (index + 1) : index ? "右" : "左") +
          (c.name?.trim() || animals[c.animal][1]),
        start,
        { x, y: 441, side: 492 },
      );
      const [angle, dx, dy] = poses[c.pose] ?? poses.自然;
      mount(doc.layers.slice(before), { x, y: 441 }, angle, 1, { x: x + dx, y: 441 + dy });
      place("actor" + index, c.layout, doc.layers.slice(before), x - 246, 195, 492, 492);
    }
    for (const [n, item] of (p.props ?? []).entries()) {
      const key = "prop" + n;
      if (p.hidden?.includes(key)) continue;
      const name = "物件" + (n + 1) + " · " + item.name,
        group = tag + name;
      image(
        name,
        450,
        415,
        220,
        220,
        item.photo ? await photoData(item.photo) : objectImage(item.kind),
        group,
      );
      place(key, item.layout, doc.layers.slice(-1), 450, 415, 220, 220);
      gate(group, start);
    }
    let at = start;
    for (const [j, l] of p.lines.entries()) {
      if (l.text.trim() && !p.hidden?.includes("bubble")) {
        const name = "对白" + (j + 1),
          group = tag + name;
        let font = p.font,
          lines;
        do {
          lines = wrap(l.text, Math.floor(764 / font));
          if (lines.length * font * 1.13 <= 128) break;
          font -= 1;
        } while (font > 14);
        const w = Math.max(265, Math.max(...lines.map((v) => Array.from(v).length)) * font + 76),
          h = Math.max(94, Math.round(lines.length * font * 1.13) + 38);
        const speaker = l.style === "旁白" ? 560 : (spots(p)[l.speaker] ?? 560);
        const x = Math.min(1060 - w, Math.max(50, speaker - w / 2)),
          y = 252 - h;
        const tip = tailPoint(l.tail ?? { x: speaker - x + 10, y: h + 45 }, w, h);
        const left = Math.min(0, Math.floor(tip.x) - 20),
          top = Math.min(0, Math.floor(tip.y) - 20);
        const bw = Math.max(w + 14, Math.ceil(tip.x) + 20) - left,
          bh = Math.max(h + 14, Math.ceil(tip.y) + 20) - top;
        image(
          name + "气泡",
          x + left,
          y + top,
          bw,
          bh,
          art(bw, bh, (g) => {
            g.translate(-left, -top);
            paintBubble(g, w, h, tip, l.style, p.comicStyle);
          }),
          group,
        );
        lines.forEach((v, k) =>
          text(
            name + " 文本" + (k + 1),
            v,
            x + 4 + (w - Array.from(v).length * font) / 2,
            y + 4 + (h - lines.length * font * 1.13) / 2 + k * font * 1.13,
            w,
            font,
            p.ink,
            group,
          ),
        );
        const parts = doc.layers.slice(-lines.length - 1);
        const box = place("bubble", l.layout, parts, x, y, w + 14, h + 60, j);
        if (l.style !== "旁白")
          box.tail = { tip, w, h, comicStyle: p.comicStyle, style: l.style, id: parts[0].id };
        const tw = Math.max(...lines.map((v) => Array.from(v).length)) * font;
        const th = lines.length * font * 1.13;
        place(
          "text",
          l.textLayout,
          parts.slice(1),
          box.x + (4 + (w - tw) / 2) * box.scale,
          box.y + (4 + (h - th) / 2) * box.scale,
          tw * box.scale,
          th * box.scale,
          j,
        );
        gate(group, at, j === p.lines.length - 1 ? 0 : at + l.ms);
      }
      at += l.ms;
    }
    for (const [k, f] of (p.labels ?? []).entries()) {
      if (p.hidden?.includes("label" + k)) continue;
      const name = "自由文字" + (k + 1),
        group = tag + name;
      const font = Math.min(58, Math.floor(1040 / Math.max(1, Array.from(f.text).length)));
      const w = Math.max(64, Array.from(f.text).length * font);
      text(name, f.text, 560 - w / 2, 320, w + 8, font, f.color, group);
      place("label" + k, f.layout, doc.layers.slice(-1), 560 - w / 2, 320, w, font * 1.12);
      gate(group, start);
    }
    const layers = doc.layers.splice(first);
    doc.layers.push(...layers.sort((a, b) => (ranks.get(a.id) ?? -1) - (ranks.get(b.id) ?? -1)));
    start += ms;
  }
  doc.duration = start;
  normalize(doc);
  return doc;
}

// The storyboard, PNG strip and Motion Studio all sample the same tracks.
export async function frames(episode) {
  const boxes = [];
  const doc = await comicDocument(episode, boxes),
    scene = normalize(doc);
  const images = new Map();
  for (const l of scene.layers)
    if (l.bitmap && !images.has(l.bitmap)) {
      const image = new Image();
      image.src = l.bitmap;
      images.set(l.bitmap, image);
    }
  await Promise.all([...images.values()].map((image) => image.decode()));
  function draw(canvas, t, drag) {
    const g = canvas.getContext("2d");
    g.save();
    g.scale(canvas.width / 1120, canvas.height / 720);
    for (const l of scene.layers) {
      const pose = samplePose(l.tracks, t);
      if (!pose.opacity) continue;
      const x = l.pivotX ?? l.width / 2,
        y = l.pivotY ?? l.height / 2;
      g.save();
      if (drag?.tip && drag.box.tail.id === l.id) {
        const { x, y, scale, tail } = drag.box;
        g.translate(x, y);
        g.scale(scale, scale);
        paintBubble(g, tail.w, tail.h, drag.tip, tail.style, tail.comicStyle);
        g.restore();
        continue;
      }
      if (!drag?.tip && drag?.box.ids.has(l.id)) {
        const { box, next } = drag;
        g.translate(next.x, next.y);
        g.scale(next.scale / box.scale, next.scale / box.scale);
        g.translate(-box.x, -box.y);
      }
      g.globalAlpha = pose.opacity;
      g.translate(l.x + x, l.y + y);
      g.scale(l.mountScale ?? 1, l.mountScale ?? 1);
      g.rotate(((l.mountAngle ?? 0) * Math.PI) / 180);
      g.translate(pose.x, pose.y);
      g.rotate((pose.rotate * Math.PI) / 180);
      g.scale(pose.scale, pose.scale);
      g.translate(-x, -y);
      if (l.bitmap) g.drawImage(images.get(l.bitmap), 0, 0, l.width, l.height);
      else if (l.type === "text") {
        g.font = "bold " + l.fontSize + "px Arial,sans-serif";
        g.textBaseline = "middle";
        g.fillStyle = l.color;
        g.fillText(l.text, 0, l.fontSize * 0.525);
      } else {
        g.fillStyle = l.fill;
        g.fillRect(0, 0, l.width, l.height);
      }
      g.restore();
    }
    g.restore();
  }
  return { doc, draw, boxes };
}
