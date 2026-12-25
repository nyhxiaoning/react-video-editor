import { circles, imageProject } from "../../../motion/image-model.mjs";

function surface(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return canvas.getContext("2d", { willReadFrequently: true });
}

function raster(ctx) {
  return ctx.canvas.toDataURL("image/webp", 0.91);
}

export async function readReference(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("请选择 JPG、PNG 或 WebP 图片");
  if (file.size > 16 * 1024 * 1024) throw new Error("图片过大，请选择 16 MB 以内的图片");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("无法解码图片，请重新选择");
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale),
    h = Math.round(bitmap.height * scale);
  const source = surface(w, h);
  source.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  if (Math.min(w, h) < 24 || Math.max(w, h) > Math.min(w, h) * 12)
    throw new Error("图片过窄或尺寸过小，请先裁剪到物品周围");
  const preview = surface(w, h);
  preview.fillStyle = "#091622";
  preview.fillRect(0, 0, w, h);
  preview.drawImage(source.canvas, 0, 0);
  const thumbRatio = Math.min(1, 300 / Math.max(w, h));
  const thumb = surface(w * thumbRatio, h * thumbRatio);
  thumb.imageSmoothingQuality = "high";
  thumb.drawImage(preview.canvas, 0, 0, thumb.canvas.width, thumb.canvas.height);
  const regions = circles(thumb.getImageData(0, 0, thumb.canvas.width, thumb.canvas.height));
  const original = preview.canvas.toDataURL("image/jpeg", 0.88);
  const texture = surface(w, h),
    outline = surface(w, h);
  const pixels = source.getImageData(0, 0, w, h),
    ink = outline.createImageData(w, h);
  const light = new Float32Array(w * h);
  const d = pixels.data;
  for (let i = 0; i < w * h; i++)
    light[i] = ((0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) * d[i * 4 + 3]) / 255;
  // Retain the object's colour and fine edges while bringing surface tones
  // into the same blue-grey range as the machined vector parts.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = x + w * y,
        j = 4 * i;
      const dx = light[x + 1 < w ? i + 1 : i] - light[x ? i - 1 : i];
      const dy = light[y + 1 < h ? i + w : i] - light[y ? i - w : i];
      const edge = Math.min(1, Math.hypot(dx, dy) / 95);
      const steel = 0.42 * light[i] + Math.max(-35, Math.min(45, (dx + dy) * 0.4));
      for (let k = 0; k < 3; k++) {
        ink.data[j + k] = [138, 214, 241][k];
        d[j + k] = d[j + k] * 0.43 + steel + [8, 23, 34][k] + edge * 18;
      }
      ink.data[j + 3] = Math.round(255 * edge);
    }
  outline.putImageData(ink, 0, 0);
  texture.putImageData(pixels, 0, 0);
  return {
    width: w,
    height: h,
    original,
    outline,
    texture,
    regions,
    title: file.name.replace(/\.[^.]*$/, ""),
  };
}

// Suppress the fine fixed spokes in the photo while keeping broad fork,
// swingarm and chain stays visible through a replacement wheel.
function clearSpokes(ctx, cx, cy, radius) {
  const left = Math.floor(cx - radius),
    top = Math.floor(cy - radius);
  const size = Math.ceil(2 * radius);
  const pixels = ctx.getImageData(left, top, size, size);
  const data = pixels.data,
    source = data.slice();
  const step = Math.max(1, Math.round(radius * 0.022));
  const samples = new Array(9);
  for (let y = step; y < size - step; y++)
    for (let x = step; x < size - step; x++) {
      if (Math.hypot(x - radius, y - radius) > radius * 0.86) continue;
      const idx = 4 * (x + y * size);
      let n = 0;
      for (const i of [-step, 0, step])
        for (const j of [-step, 0, step]) {
          samples[n++] = idx + 4 * (i + j * size);
        }
      samples.sort((a, b) => source[a + 1] - source[b + 1]);
      for (let c = 0; c < 4; c++) data[idx + c] = source[samples[4] + c];
    }
  ctx.putImageData(pixels, left, top);
}

export function buildModel(ref, regions, showBody) {
  const { width, height } = ref;
  const back = [ref.outline, ref.texture].map((ctx) => {
    const copy = surface(width, height);
    copy.drawImage(ctx.canvas, 0, 0);
    return copy;
  });
  const parts = regions.map((r) => {
    const cx = ((r.x + r.w / 2) * width) / 1000,
      cy = ((r.y + r.h / 2) * height) / 1000;
    const w = (r.w * width) / 1000,
      h = (r.h * height) / 1000;
    const spins = r.type === "Rotor",
      moves = ["Slide", "Lift"].includes(r.type);
    const round = [
      "RoadWheel",
      "MotorWheel",
      "GearModule",
      "BearingModule",
      "TurbineModule",
    ].includes(r.type);
    if (!spins && !moves && !round) return r;
    const size = Math.min(w, h),
      rw = spins ? size : w,
      rh = spins ? size : h;
    const wheel = ["RoadWheel", "MotorWheel"].includes(r.type);
    if (wheel) clearSpokes(back[1], cx, cy, size / 2);
    for (const ctx of back) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      if (spins || round) {
        ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
        if (wheel && ctx === back[1]) {
          const inner = size * (r.type === "RoadWheel" ? 0.43 : 0.365);
          ctx.moveTo(cx + inner, cy);
          ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
        }
      } else ctx.rect(cx - rw / 2, cy - rh / 2, rw, rh);
      ctx.fill();
      ctx.restore();
    }
    if (round) return r;
    const crop = surface(rw, rh);
    crop.drawImage(
      ref.texture.canvas,
      cx - rw / 2,
      cy - rh / 2,
      rw,
      rh,
      0,
      0,
      crop.canvas.width,
      crop.canvas.height,
    );
    return { ...r, bitmap: raster(crop) };
  });
  return imageProject(
    { width, height, outline: raster(back[0]), texture: raster(back[1]) },
    parts,
    showBody,
  );
}
