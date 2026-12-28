import { comicInk } from "./portrait.mjs";

export const finishes = {
  柔漫: { ink: 64, lines: 38, blend: 48, dots: 0 },
  彩漫: { ink: 86, lines: 65, blend: 32, dots: 0 },
  网点: { ink: 83, lines: 58, blend: 26, dots: 45 },
};
export const framing = { crop: 100, panX: 0, panY: 0 };

export function validFinish(h) {
  return (
    (h.comic === undefined || typeof h.comic === "boolean") &&
    Object.entries({ ...finishes.柔漫, ...framing }).every(([key]) => {
      const v = h[key];
      if (v === undefined) return true;
      if (!Number.isFinite(v)) return false;
      if (key === "crop") return v >= 100 && v <= 350;
      return key.startsWith("pan") ? Math.abs(v) <= 100 : v >= 0 && v <= 100;
    })
  );
}

// Measure visible bounds once. Ignore fully transparent margins around sticker artwork.
export function visibleBounds(data, w, h) {
  let l = w,
    r = -1,
    t = h,
    b = -1;
  for (let i = 0; i < w * h; i++) {
    if (data[4 * i + 3] < 12) continue;
    const x = i % w,
      y = Math.floor(i / w);
    if (x < l) l = x;
    if (x > r) r = x;
    if (y < t) t = y;
    if (y > b) b = y;
  }
  return r < 0 ? null : [l, t, r - l + 1, b - t + 1];
}
export function uploadShape(data, w, h) {
  if (!visibleBounds(data, w, h)) throw Error("empty");
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 50) clear++;
  return clear > w * h * 0.025 ? "original" : "face";
}

const side = 400,
  pad = 14,
  span = side - 2 * pad;
const cache = new Map();
function surface() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  return canvas.getContext("2d", { willReadFrequently: true });
}
// Coordinates use 10,000 units along the longest side of the original photo.
export function validMask(mask) {
  if (mask === undefined) return true;
  if (
    !mask ||
    !Number.isFinite(mask.softness) ||
    mask.softness < 0 ||
    mask.softness > 10 ||
    !Array.isArray(mask.strokes) ||
    mask.strokes.length > 500
  )
    return false;
  let count = 0;
  return mask.strokes.every((s) => {
    if (
      !s ||
      typeof s.restore !== "boolean" ||
      !Number.isInteger(s.size) ||
      s.size < 1 ||
      s.size > 4000 ||
      !Array.isArray(s.points) ||
      s.points.length < 2 ||
      s.points.length % 2
    )
      return false;
    count += s.points.length;
    return count <= 60000 && s.points.every((n) => Number.isInteger(n) && Math.abs(n) <= 20000);
  });
}

export function paintStroke(g, stroke, frame) {
  const { x, y, unit } = frame;
  const p = stroke.points;
  g.save();
  g.globalCompositeOperation = stroke.restore ? "destination-out" : "source-over";
  g.translate(x, y);
  g.scale(unit, unit);
  g.lineWidth = stroke.size;
  g.lineCap = g.lineJoin = "round";
  g.beginPath();
  if (p.length === 2) {
    g.arc(p[0], p[1], stroke.size / 2, 0, 2 * Math.PI);
    g.fill();
  } else {
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  }
  g.restore();
}

export function maskHead(ctx, mask, frame) {
  if (!mask?.strokes.length) return;
  const erased = surface();
  for (const stroke of mask.strokes) paintStroke(erased, stroke, frame);
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  if (mask.softness) ctx.filter = "blur(" + mask.softness + "px)";
  ctx.drawImage(erased.canvas, 0, 0);
  ctx.restore();
}

export function headFrame(img, h) {
  const original = (h.shape ?? "original") === "original";
  const scale =
    ((span / (original ? Math.max(img.width, img.height) : Math.min(img.width, img.height))) *
      (h.crop ?? 100)) /
    100;
  const w = img.width * scale,
    height = img.height * scale;
  const x = (side - w) / 2 - ((h.panX ?? 0) * Math.max(0, w - span)) / 200;
  const y = (side - height) / 2 - ((h.panY ?? 0) * Math.max(0, height - span)) / 200;
  return { x, y, w, height, unit: Math.max(w, height) / 10000 };
}
export function cropSource(ctx, img, h) {
  const { x, y, w, height } = headFrame(img, h);
  const original = (h.shape ?? "original") === "original",
    circle = h.shape === "circle";
  ctx.save();
  if (original) {
    ctx.beginPath();
    ctx.rect(pad, pad, span, span);
    ctx.clip();
  } else if (circle) {
    ctx.beginPath();
    ctx.arc(200, 200, span / 2, 0, Math.PI * 2);
    ctx.clip();
  } else
    ctx.clip(
      new Path2D(
        "M200 14 C320 14 380 77 376 195 C375 268 345 311 297 347 Q200 424 103 347 C55 311 25 268 24 195 C20 77 80 14 200 14Z",
      ),
    );
  ctx.drawImage(img, x, y, w, height);
  ctx.restore();
}

// Bring midtone chroma closer to the character palette without tinting ink or highlights.
export function harmonize(data, tint, blend) {
  if (!/^#[0-9a-f]{6}$/i.test(tint) || !blend) return;
  const rgb = tint
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
  const light = 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const y = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
    const weight = blend * 0.006 * Math.min(1, y / 90, (255 - y) / 45);
    for (let k = 0; k < 3; k++) {
      const target = y + (rgb[k] - light) * 0.85 + (light - y) * 0.28;
      data[i + k] += (target - data[i + k]) * weight;
    }
  }
}

export function comicHead(img, head, tint) {
  const h = { ...finishes.柔漫, ...framing, ...head };
  // Deliberately exclude stage translation, zoom and rotation from the texture key.
  const key = JSON.stringify([
    h.photo,
    h.shape,
    h.ink,
    h.lines,
    h.blend,
    h.dots,
    h.crop,
    h.panX,
    h.panY,
    h.mask,
    tint,
  ]);
  if (cache.has(key)) return cache.get(key);
  const raw = surface(),
    soft = surface(),
    out = surface();
  cropSource(raw, img, h);
  const pixels = raw.getImageData(0, 0, side, side);
  const bounds = visibleBounds(pixels.data, side, side) ?? [pad, pad, span, span];
  if (h.ink) {
    soft.filter = "blur(1.8px)";
    soft.drawImage(raw.canvas, 0, 0);
    const blur = soft.getImageData(0, 0, side, side);
    comicInk(pixels.data, blur.data, side, h.ink / 100, {
      look: h.dots ? 5 : 0,
      lines: h.lines,
      dots: h.dots,
    });
  }
  harmonize(pixels.data, tint, h.blend);
  raw.putImageData(pixels, 0, 0);

  // Expand the alpha silhouette to match the body's dark line, including transparent hair.
  if (h.lines) {
    const radius = 3 + h.lines * 0.09;
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10;
      out.drawImage(raw.canvas, radius * Math.cos(a), radius * Math.sin(a));
    }
    out.globalCompositeOperation = "source-in";
    out.fillStyle = "#352a40";
    out.fillRect(0, 0, side, side);
    out.globalCompositeOperation = "source-over";
  }
  out.drawImage(raw.canvas, 0, 0);
  // Cut through both the photo and its ink without moving the original chin anchor.
  maskHead(out, h.mask, headFrame(img, h));
  const [l, t, w, height] = bounds;
  const result = {
    canvas: out.canvas,
    x: l + w / 2,
    bottom: t + height,
    extent: Math.max(w, height, span * 0.4),
  };
  if (cache.size >= 24) cache.delete(cache.keys().next().value);
  cache.set(key, result);
  return result;
}
