import { animals, paint } from "./stickers.mjs";
import { normalize, BASE, easeAt } from "../../../../motion/core.mjs";

export function project(settings) {
  const { mood: m, bg, duration, power, caption } = settings;
  const layers = [],
    animations = [];
  const sprite = (id, key, x = 0, y = 0, width = 512, pivotY = 330) => {
    layers.push({
      id,
      type: "rect",
      fill: "#ffffff",
      x,
      y,
      width,
      height: width,
      pivotY,
      asset: key,
    });
    return id;
  };
  const track = (id, targets, props) =>
    animations.push({ id, targets, start: 0, duration, ease: "inOutSine", props });
  const loop = (from, ...pairs) => ({
    from,
    to: from,
    keyframes: pairs.map(([at, value]) => ({ at, value })),
  });
  const motion = (...values) =>
    loop(0, ...values.map((v, i) => [((i + 1) * 100) / (values.length + 1), (v * power) / 100]));
  const hasPhotoFace = Boolean(settings.photo);
  const photoMode = settings.photoMode || "fill";
  const hideCartoonEyes = hasPhotoFace && photoMode !== "fill";
  const hideBody = hasPhotoFace && photoMode === "replace" && !settings.photoBody;

  const body = hideBody ? null : sprite("身体与脚掌", "body", 0, 0, 512, 421);
  const face = hideCartoonEyes ? ["脸部"] : ["脸部", "眼神", "闭眼"];
  (hideCartoonEyes ? ["face"] : ["face", "eyes", "rest"]).forEach((key, i) => {
    sprite(face[i], key);
    layers.at(-1).group = "头部";
  });
  const poses = [
    { y: motion(7, -28, 2, -16, 0), rotate: motion(0, -6, 1, 5, 0) },
    { rotate: motion(-9, -9, 7, 7), y: motion(-9, -6, -10, -6) },
    { rotate: motion(-12, -12, 3, 8, 8), y: motion(-13, -12, 3, 0, 0) },
    { x: motion(-9, 9, -8, 8, -6, 6, 0, 0, 0), y: motion(11, 9, 12, 4) },
    { y: motion(12, 18, 14, 19), rotate: motion(5, 5, -3) },
    { y: motion(11, 22, 23, 12), rotate: motion(-3, -6, -6, -4) },
    { y: motion(-27, -19, -22, 0, 0, 0), rotate: motion(5, 3, -1, 0) },
    { rotate: motion(9, 10, 6, -4), y: motion(-15, -15, -4) },
  ];
  track("头部动作", face, poses[m]);
  if (body) track("身体呼吸", [body], { scale: loop(1, [40, 1 + 0.00045 * power], [83, 1]) });
  if (!hideCartoonEyes) {
    for (const [i, id] of face.slice(1).entries()) {
      track(id + "切换", [id], { opacity: loop(1 - i, [72, 1 - i], [75, i], [79, i], [82, 1 - i]) });
    }
  }
  for (let i = 0; i < 2; i++) {
    const size = m === 4 ? 45 : i ? 71 : 56;
    const id = sprite(
      "点缀" + (i + 1),
      "effect",
      m === 4 ? (i ? 317 : 150) : i ? 407 : 36,
      m === 4 ? 274 : i ? 141 : 205,
      size,
      size / 2,
    );
    const t = 6 + i * 15;
    track(id + "飘动", [id], {
      opacity: loop(0, [t, 0], [t + 9, 1], [t + 43, 1], [t + 59, 0]),
      y: loop(0, [t, 0], [t + 59, ((m === 4 ? 68 : -46) * power) / 100]),
      scale: loop(0.4, [t, 0.4], [t + 16, 1.12], [t + 33, 0.95], [t + 49, 1]),
      rotate: motion(-8, 10),
    });
  }
  if (caption.trim()) {
    const fontSize = Math.min(48, Math.floor(460 / Array.from(caption).length));
    const c = document.createElement("canvas").getContext("2d");
    c.font = "bold " + fontSize + "px Arial,sans-serif";
    const width = Math.ceil(c.measureText(caption).width);
    layers.push({
      id: "配文",
      type: "text",
      text: caption,
      x: Math.round((512 - width) / 2),
      y: 445,
      width: width + 6,
      height: 60,
      fontSize,
      color: "#382933",
    });
  }
  return {
    canvas: { width: 512, height: 512, fps: 30, background: bg },
    duration,
    layers,
    animations,
  };
}

export async function prepare(settings) {
  const doc = project(settings),
    sprites = {};
  let photo;
  if (settings.photo) {
    photo = new Image();
    photo.src = settings.photo;
    await photo.decode();
  }
  for (const l of doc.layers) {
    if (l.type === "text" || sprites[l.asset]) continue;
    const c = document.createElement("canvas");
    c.width = c.height = l.asset === "effect" ? 100 : 512;
    paint(c.getContext("2d"), l.asset, animals[settings.animal], settings.mood, photo, settings);
    sprites[l.asset] = c;
  }
  const scene = normalize(doc);
  function draw(canvas, time) {
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(canvas.width / 512, canvas.height / 512);
    ctx.fillStyle = doc.canvas.background;
    ctx.fillRect(0, 0, 512, 512);
    for (const l of scene.layers) {
      const value = (k) => {
        const segments = l.tracks[k] || [];
        let v = segments[0]?.initial ?? segments[0]?.from ?? BASE[k];
        for (const s of segments) {
          if (time < s.start) break;
          if (time < s.end)
            return s.from + (s.to - s.from) * easeAt(s.ease, (time - s.start) / (s.end - s.start));
          v = s.to;
        }
        return v;
      };
      ctx.save();
      if (l.type === "text") {
        ctx.font = "bold " + l.fontSize + "px Arial,sans-serif";
        ctx.fillStyle = l.color;
        ctx.textBaseline = "middle";
        ctx.fillText(l.text, l.x, l.y + l.fontSize * 0.525);
      } else {
        ctx.globalAlpha = value("opacity");
        ctx.translate(l.x + l.width / 2 + value("x"), l.y + l.pivotY + value("y"));
        ctx.rotate((value("rotate") * Math.PI) / 180);
        ctx.scale(value("scale"), value("scale"));
        ctx.drawImage(sprites[l.asset], -l.width / 2, -l.pivotY, l.width, l.height);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function documentData() {
    return {
      ...doc,
      layers: doc.layers.map(({ asset, ...l }) =>
        asset ? { ...l, part: "trace", bitmap: sprites[asset].toDataURL() } : l,
      ),
    };
  }
  return { draw, documentData };
}

export async function gif(settings, progress) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const { draw } = await prepare(settings);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const encoder = GIFEncoder();
  const frames = settings.duration / 50;
  for (let i = 0; i < frames; i++) {
    draw(canvas, i * 50);
    const data = ctx.getImageData(0, 0, 384, 384).data;
    const palette = quantize(data, 128);
    encoder.writeFrame(applyPalette(data, palette), 384, 384, { palette, delay: 50, repeat: 0 });
    if (i % 4 === 0) {
      progress(Math.round(((i + 1) / frames) * 100));
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  encoder.finish();
  return new Blob([encoder.bytes()], { type: "image/gif" });
}
