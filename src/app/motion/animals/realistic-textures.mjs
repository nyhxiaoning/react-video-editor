import { realisticArt } from "../../../../motion/realistic-art.mjs";

export const TEXTURE_PRESETS = [
  { id: "none", name: "原生写实肌理", desc: "保留物种自带的毛发/羽片/鳞片绘制" },
  { id: "snow-leopard", name: "雪豹玫瑰斑", desc: "银灰长毛与空心炭黑玫瑰斑" },
  { id: "tiger-stripes", name: "孟加拉虎斑", desc: "琥珀棕绒毛与尖尾黑纹" },
  { id: "red-fox", name: "赤狐丝绒毛", desc: "赤橙渐层与银白毛尖" },
  { id: "timber-wolf", name: "灰狼针毛", desc: "冷灰与赭石交织杂色长毛" },
  { id: "raptor-feather", name: "猛禽叠羽", desc: "羽轴高光与深棕横斑羽片" },
  { id: "koi-scales", name: "锦鲤珠鳞", desc: "半透弧形鱼鳞与金属光泽" },
  { id: "sika-deer", name: "梅花鹿星斑", desc: "栗棕短绒与奶油白点斑" },
  { id: "horse-coat", name: "骏马缎光毛", desc: "深栗棕丝滑短毛与肌肉光感" },
  { id: "crane-plumage", name: "丹顶鹤羽", desc: "素雪长羽与墨色飞羽层叠" },
  { id: "ink-wash", name: "水墨宣纸纹", desc: "纤维纸纹与矿物晕染肌理" },
];

export const BACKDROPS = [
  { id: "snow-night", name: "月夜雪原", color: "#0f1926", skyTop: "#070e18", skyBottom: "#1d3147", ground: "#223447", glow: "#9ec8ff" },
  { id: "mist-peaks", name: "晨雾高崖", color: "#1c2630", skyTop: "#131c24", skyBottom: "#3a4d5c", ground: "#27313a", glow: "#ffd6a0" },
  { id: "autumn-woods", name: "金秋林间", color: "#1e1915", skyTop: "#181310", skyBottom: "#3b2c20", ground: "#2b2017", glow: "#f5a756" },
  { id: "deep-pond", name: "幽潭荷影", color: "#0b1b22", skyTop: "#071319", skyBottom: "#13303a", ground: "#092129", glow: "#6fe3d0" },
  { id: "studio-dark", name: "影棚暗调", color: "#16181c", skyTop: "#111316", skyBottom: "#252930", ground: "#181a1f", glow: "#d8dee9" },
  { id: "warm-paper", name: "暖调画室", color: "#f2eadf", skyTop: "#f5efe6", skyBottom: "#e6dac8", ground: "#d6c6b0", glow: "#ffffff", light: true },
];

export const ATMOSPHERE_TYPES = [
  { id: "none", name: "无粒子" },
  { id: "snow", name: "雪花飘落" },
  { id: "firefly", name: "林间萤火" },
  { id: "caustics", name: "水波浮光" },
  { id: "dust", name: "光尘微粒" },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tileCache = new Map();
const thumbCache = new Map();
const imageCache = new Map();

export function loadSvgImage(dataUri) {
  if (!dataUri) return Promise.resolve(null);
  if (imageCache.has(dataUri)) return imageCache.get(dataUri);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("贴图资源解码失败"));
    img.src = dataUri;
  });
  imageCache.set(dataUri, p);
  return p;
}

export function createTextureTile(presetId, size = 256) {
  if (!presetId || presetId === "none") return null;
  const key = presetId + ":" + size;
  if (tileCache.has(key)) return tileCache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const rand = mulberry32(
    presetId.split("").reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17),
  );

  const strand = (count, colors, lenMin, lenMax, width, baseAngle = -0.18, spread = 0.35) => {
    ctx.lineCap = "round";
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const a = baseAngle + (rand() - 0.5) * spread;
      const len = lenMin + rand() * (lenMax - lenMin);
      ctx.strokeStyle = colors[Math.floor(rand() * colors.length)];
      ctx.lineWidth = width * (0.65 + rand() * 0.7);
      ctx.globalAlpha = 0.28 + rand() * 0.48;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (x + ox < -len || x + ox > size + len || y + oy < -len || y + oy > size + len) continue;
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy);
          ctx.quadraticCurveTo(
            x + ox + Math.cos(a) * len * 0.5,
            y + oy + Math.sin(a) * len * 0.5 - 1.5,
            x + ox + Math.cos(a) * len,
            y + oy + Math.sin(a) * len,
          );
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  if (presetId === "snow-leopard") {
    ctx.fillStyle = "#c9ced4";
    ctx.fillRect(0, 0, size, size);
    strand(900, ["#e7eaee", "#b2b8c0", "#7d858e", "#f7f8fa"], 8, 18, 1.4);
    for (let i = 0; i < 20; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 10 + rand() * 12;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (x + ox < -30 || x + ox > size + 30 || y + oy < -30 || y + oy > size + 30) continue;
          ctx.save();
          ctx.translate(x + ox, y + oy);
          ctx.rotate(rand() * Math.PI);
          ctx.strokeStyle = "rgba(38,42,49,0.72)";
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, r, r * 0.72, 0, 0.3, Math.PI * 1.85);
          ctx.stroke();
          ctx.fillStyle = "rgba(130,136,145,0.45)";
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.48, r * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  } else if (presetId === "tiger-stripes") {
    ctx.fillStyle = "#d97b2c";
    ctx.fillRect(0, 0, size, size);
    strand(850, ["#f4a558", "#be5b18", "#ffe0b2", "#8e3e0c"], 9, 19, 1.5, 0.12, 0.25);
    for (let i = 0; i < 12; i++) {
      const x = (i / 12) * size + (rand() - 0.5) * 16;
      ctx.fillStyle = "rgba(26, 18, 16, 0.85)";
      ctx.beginPath();
      ctx.moveTo(x - 5, 0);
      ctx.quadraticCurveTo(x + 14, size * 0.45, x - 4, size);
      ctx.quadraticCurveTo(x - 16, size * 0.5, x - 5, 0);
      ctx.fill();
    }
  } else if (presetId === "red-fox") {
    ctx.fillStyle = "#d45d27";
    ctx.fillRect(0, 0, size, size);
    strand(1200, ["#f2954e", "#aa3c15", "#ffcb96", "#6c230c", "#fff5eb"], 10, 22, 1.5, -0.22, 0.28);
  } else if (presetId === "timber-wolf") {
    ctx.fillStyle = "#6f747b";
    ctx.fillRect(0, 0, size, size);
    strand(1300, ["#a6aab0", "#3a3e44", "#dbd8cf", "#8e7d68", "#202327"], 11, 24, 1.6, -0.14, 0.36);
  } else if (presetId === "raptor-feather") {
    ctx.fillStyle = "#412d20";
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const cols = 6;
    const w = size / cols;
    const h = size / rows;
    for (let r = -1; r <= rows; r++) {
      for (let col = -1; col <= cols; col++) {
        const fx = (col + (r % 2) * 0.5) * w;
        const fy = r * h;
        const g = ctx.createLinearGradient(fx, fy, fx, fy + h * 1.4);
        g.addColorStop(0, "#6d4d37");
        g.addColorStop(0.65, "#3a261a");
        g.addColorStop(1, "#c79f68");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(fx, fy + h * 0.6, w * 0.52, h * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(25,16,11,0.55)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.strokeStyle = "rgba(232,202,158,0.4)";
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy + h * 1.25);
        ctx.stroke();
      }
    }
  } else if (presetId === "koi-scales") {
    ctx.fillStyle = "#f2ede6";
    ctx.fillRect(0, 0, size, size);
    const r = 18;
    for (let row = -1; row < size / (r * 0.72) + 2; row++) {
      for (let col = -1; col < size / (r * 1.1) + 2; col++) {
        const cx = col * r * 1.1 + (row % 2) * (r * 0.55);
        const cy = row * r * 0.72;
        const g = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, r);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.6, "#e6dfd6");
        g.addColorStop(1, "#b4aa9e");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(110,98,86,0.28)";
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
  } else if (presetId === "sika-deer") {
    ctx.fillStyle = "#a35529";
    ctx.fillRect(0, 0, size, size);
    strand(900, ["#c97743", "#733717", "#dfa06e", "#562710"], 6, 14, 1.3, -0.1, 0.3);
    for (let i = 0; i < 26; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 5 + rand() * 5;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (x + ox < -15 || x + ox > size + 15 || y + oy < -15 || y + oy > size + 15) continue;
          ctx.fillStyle = "rgba(249, 238, 222, 0.8)";
          ctx.beginPath();
          ctx.ellipse(x + ox, y + oy, rx, rx * 0.74, rand() * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (presetId === "ink-wash") {
    ctx.fillStyle = "#e8e2d5";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 24; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 20 + rand() * 55;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, `rgba(38,42,48,${0.08 + rand() * 0.18})`);
      g.addColorStop(1, "rgba(38,42,48,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    strand(600, ["#cfc6b6", "#f7f3eb", "#9a9284"], 10, 32, 0.8, 0.4, 2.5);
  } else if (presetId === "horse-coat") {
    ctx.fillStyle = "#91411d";
    ctx.fillRect(0, 0, size, size);
    strand(1400, ["#b96234", "#6b2b10", "#de8c58", "#471a08"], 6, 14, 1.1, -0.06, 0.18);
  } else if (presetId === "crane-plumage") {
    ctx.fillStyle = "#f4f6fa";
    ctx.fillRect(0, 0, size, size);
    strand(1100, ["#ffffff", "#d5dce6", "#b9c2d0", "#252930"], 12, 26, 1.3, 0.08, 0.22);
  }

  tileCache.set(key, c);
  return c;
}

export function getTextureThumbUrl(presetId) {
  if (!presetId || presetId === "none") return "";
  if (thumbCache.has(presetId)) return thumbCache.get(presetId);
  const tile = createTextureTile(presetId, 128);
  if (!tile) return "";
  const url = tile.toDataURL("image/png");
  thumbCache.set(presetId, url);
  return url;
}

function partFlowAngle(speciesId, partKey) {
  if (partKey === "tail") return -0.35;
  if (partKey === "frontLeg" || partKey === "hindLeg") return Math.PI / 2 - 0.08;
  if (partKey === "earL" || partKey === "earR") return -Math.PI / 2 + 0.15;
  if (partKey === "wingFar" || partKey === "wingNear") return 0.14;
  if (speciesId === "koi") return Math.PI;
  return -0.14;
}

export async function synthesizePartCanvas(species, partSpec) {
  const c = document.createElement("canvas");
  c.width = Math.max(64, Math.round(partSpec.w));
  c.height = Math.max(64, Math.round(partSpec.h));
  const ctx = c.getContext("2d", { willReadFrequently: true });

  const svgUri = realisticArt(`${species.id}-${partSpec.key}`);
  if (svgUri) {
    const img = await loadSvgImage(svgUri);
    if (img) ctx.drawImage(img, 0, 0, c.width, c.height);
  }

  if (partSpec.isEyelid) return c;

  const w = c.width;
  const h = c.height;
  const snap = ctx.getImageData(0, 0, w, h);
  const px = snap.data;
  const rand = mulberry32(
    (species.id + ":" + partSpec.key)
      .split("")
      .reduce((acc, ch) => acc * 33 + ch.charCodeAt(0), 91),
  );

  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.lineCap = "round";

  if (species.archetype === "aquatic") {
    const count = partSpec.key === "body" ? 420 : 120;
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const idx = (y * w + x) * 4;
      if (px[idx + 3] < 90) continue;
      const shade = rand() > 0.4 ? 26 : -24;
      ctx.strokeStyle = `rgba(${Math.min(255, Math.max(0, px[idx] + shade))},${Math.min(255, Math.max(0, px[idx + 1] + shade))},${Math.min(255, Math.max(0, px[idx + 2] + shade))},0.35)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, 6 + rand() * 5, -0.9, 0.9);
      ctx.stroke();
    }
  } else if (species.archetype === "bird") {
    const flow = partFlowAngle(species.id, partSpec.key);
    const count = partSpec.key.startsWith("wing") ? 1100 : 720;
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const idx = (y * w + x) * 4;
      if (px[idx + 3] < 100) continue;
      const delta = (rand() - 0.45) * 44;
      ctx.strokeStyle = `rgba(${Math.min(255, Math.max(0, px[idx] + delta))},${Math.min(255, Math.max(0, px[idx + 1] + delta))},${Math.min(255, Math.max(0, px[idx + 2] + delta * 0.85))},0.48)`;
      ctx.lineWidth = 0.9 + rand() * 1.1;
      const len = 10 + rand() * 18;
      const a = flow + (rand() - 0.5) * 0.35;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
  } else {
    const flow = partFlowAngle(species.id, partSpec.key);
    const count = partSpec.key === "body" ? 1800 : partSpec.key === "head" ? 1050 : 760;
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const idx = (y * w + x) * 4;
      if (px[idx + 3] < 110) continue;
      if (partSpec.key === "head" && px[idx] < 38 && px[idx + 1] < 38 && px[idx + 2] < 42) continue;
      const delta = (rand() - 0.42) * 46;
      const r = Math.min(255, Math.max(0, px[idx] + delta));
      const g = Math.min(255, Math.max(0, px[idx + 1] + delta));
      const b = Math.min(255, Math.max(0, px[idx + 2] + delta));
      ctx.strokeStyle = `rgba(${r},${g},${b},${0.32 + rand() * 0.42})`;
      ctx.lineWidth = 0.8 + rand() * 1.15;
      const len = 6 + rand() * 12;
      const a = flow + (rand() - 0.5) * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(a) * len * 0.55,
        y + Math.sin(a) * len * 0.55 - 0.8,
        x + Math.cos(a) * len,
        y + Math.sin(a) * len,
      );
      ctx.stroke();
    }
  }

  // Volumetric 3D sheen + core shadow clipped strictly to part silhouette
  const vol = ctx.createLinearGradient(0, 0, 0, h);
  vol.addColorStop(0, "rgba(255, 250, 240, 0.16)");
  vol.addColorStop(0.32, "rgba(255, 255, 255, 0)");
  vol.addColorStop(0.75, "rgba(10, 12, 16, 0)");
  vol.addColorStop(1, "rgba(10, 12, 16, 0.22)");
  ctx.fillStyle = vol;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
  return c;
}

export function compositePartCanvas(
  target,
  baseCanvas,
  paintCanvas,
  texture = {},
  customTexImg = null,
  grading = {},
  flipH = false,
  alphaLock = false,
) {
  const w = target.width;
  const h = target.height;
  const ctx = target.getContext("2d");
  ctx.clearRect(0, 0, w, h);

  // Build ungraded raw composite on an intermediate canvas so filter/flip/rim applies cleanly
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const wctx = work.getContext("2d");

  if (baseCanvas) wctx.drawImage(baseCanvas, 0, 0, w, h);
  if (paintCanvas) {
    if (alphaLock && baseCanvas) {
      wctx.save();
      wctx.globalCompositeOperation = "source-atop";
      wctx.drawImage(paintCanvas, 0, 0, w, h);
      wctx.restore();
    } else {
      wctx.drawImage(paintCanvas, 0, 0, w, h);
    }
  }

  const preset = texture.preset && texture.preset !== "none" ? createTextureTile(texture.preset) : null;
  const texSource = customTexImg || preset;

  if (texSource) {
    const texAlpha = texture.opacity ?? 0.65;
    if (texAlpha > 0.01) {
      const mask = document.createElement("canvas");
      mask.width = w;
      mask.height = h;
      const mctx = mask.getContext("2d");
      if ((texture.edgeFeather ?? 0) > 0) mctx.filter = `blur(${texture.edgeFeather}px)`;
      mctx.drawImage(work, 0, 0);
      mctx.filter = "none";

      const buf = document.createElement("canvas");
      buf.width = w;
      buf.height = h;
      const bctx = buf.getContext("2d");
      bctx.save();
      bctx.translate(w / 2 + (texture.offsetX ?? 0), h / 2 + (texture.offsetY ?? 0));
      bctx.rotate(((texture.rotation ?? 0) * Math.PI) / 180);
      const s = Math.max(0.15, texture.scale ?? 1);
      bctx.scale(s * (texture.flipX ? -1 : 1), s * (texture.flipY ? -1 : 1));
      if (customTexImg && texture.fitMode !== "repeat") {
        const ratio = Math.max(w / customTexImg.width, h / customTexImg.height);
        const dw = customTexImg.width * ratio;
        const dh = customTexImg.height * ratio;
        bctx.drawImage(customTexImg, -dw / 2, -dh / 2, dw, dh);
      } else {
        const pat = bctx.createPattern(texSource, "repeat");
        if (pat) {
          bctx.fillStyle = pat;
          bctx.fillRect(-w * 2, -h * 2, w * 4, h * 4);
        }
      }
      bctx.restore();

      bctx.globalCompositeOperation = "destination-in";
      bctx.drawImage(mask, 0, 0);

      wctx.save();
      wctx.globalAlpha = texAlpha;
      wctx.globalCompositeOperation = texture.blendMode || "overlay";
      wctx.drawImage(buf, 0, 0);
      wctx.restore();

      if (texture.preserveShading !== false && baseCanvas) {
        wctx.save();
        wctx.globalAlpha = 0.28;
        wctx.globalCompositeOperation = "soft-light";
        wctx.drawImage(baseCanvas, 0, 0, w, h);
        wctx.restore();
      }
    }
  }

  // Rim light pass clipped strictly to silhouette
  const rimAmt = grading?.rimLight ?? 0;
  if (rimAmt > 0.01) {
    const rimMask = document.createElement("canvas");
    rimMask.width = w;
    rimMask.height = h;
    const rctx = rimMask.getContext("2d");
    rctx.drawImage(work, 0, 0);
    rctx.globalCompositeOperation = "destination-out";
    rctx.drawImage(work, -6, 6);

    wctx.save();
    wctx.globalCompositeOperation = "source-atop";
    wctx.globalAlpha = Math.min(1, rimAmt / 100);
    const tint = document.createElement("canvas");
    tint.width = w;
    tint.height = h;
    const tctx = tint.getContext("2d");
    tctx.fillStyle = grading.rimColor || "#a8d4ff";
    tctx.fillRect(0, 0, w, h);
    tctx.globalCompositeOperation = "destination-in";
    tctx.drawImage(rimMask, 0, 0);
    wctx.drawImage(tint, 0, 0);
    wctx.restore();
  }

  // Final draw to target with color grading & optional horizontal flip
  ctx.save();
  const br = grading?.brightness ?? 100;
  const ct = grading?.contrast ?? 100;
  const sat = grading?.saturation ?? 100;
  const hue = grading?.hue ?? 0;
  if (br !== 100 || ct !== 100 || sat !== 100 || hue !== 0) {
    ctx.filter = `brightness(${br}%) contrast(${ct}%) saturate(${sat}%) hue-rotate(${hue}deg)`;
  }
  if (flipH) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(work, 0, 0);
  ctx.restore();

  return target;
}

export function drawBackdrop(
  ctx,
  backdropId,
  customBg,
  width,
  height,
  time = 0,
  duration = 3600,
  atmosphere = "none",
  customBackdropImg = null,
) {
  const b = BACKDROPS.find((item) => item.id === backdropId) || BACKDROPS[0];

  if (backdropId === "custom-image" && customBackdropImg) {
    const scale = Math.max(width / customBackdropImg.width, height / customBackdropImg.height);
    const dw = customBackdropImg.width * scale;
    const dh = customBackdropImg.height * scale;
    ctx.drawImage(customBackdropImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
  } else if (backdropId === "custom" && customBg) {
    ctx.fillStyle = customBg;
    ctx.fillRect(0, 0, width, height);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, b.skyTop);
    g.addColorStop(0.7, b.skyBottom);
    g.addColorStop(1, b.ground);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);

    if (backdropId === "snow-night") {
      // Moon glow + alpine ridge silhouette
      const mg = ctx.createRadialGradient(width * 0.78, height * 0.2, 6, width * 0.78, height * 0.2, 130);
      mg.addColorStop(0, "rgba(232,243,255,0.45)");
      mg.addColorStop(1, "rgba(158,200,255,0)");
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "rgba(244,249,255,0.88)";
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.2, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(17,29,44,0.72)";
      ctx.beginPath();
      ctx.moveTo(0, height * 0.74);
      ctx.lineTo(width * 0.18, height * 0.56);
      ctx.lineTo(width * 0.36, height * 0.68);
      ctx.lineTo(width * 0.6, height * 0.49);
      ctx.lineTo(width * 0.82, height * 0.66);
      ctx.lineTo(width, height * 0.55);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
    } else if (backdropId === "autumn-woods") {
      // Warm diagonal sunbeams
      ctx.save();
      const beam = ctx.createLinearGradient(width * 0.1, 0, width * 0.7, height * 0.9);
      beam.addColorStop(0, "rgba(255,196,112,0.16)");
      beam.addColorStop(1, "rgba(255,196,112,0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(width * 0.12, 0);
      ctx.lineTo(width * 0.36, 0);
      ctx.lineTo(width * 0.86, height);
      ctx.lineTo(width * 0.45, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (backdropId === "deep-pond") {
      // Subtle lotus silhouettes & concentric water ripples
      ctx.save();
      ctx.strokeStyle = "rgba(111,227,208,0.12)";
      ctx.lineWidth = 1.6;
      for (const [rx, ry, rr] of [
        [width * 0.25, height * 0.26, 95],
        [width * 0.72, height * 0.7, 130],
      ]) {
        ctx.beginPath();
        ctx.ellipse(rx, ry, rr, rr * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (backdropId === "mist-peaks") {
      ctx.fillStyle = "rgba(255,222,175,0.08)";
      ctx.beginPath();
      ctx.ellipse(width * 0.5, height * 0.65, width * 0.65, 85, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const rg = ctx.createRadialGradient(width * 0.54, height * 0.44, 20, width * 0.54, height * 0.44, width * 0.48);
    rg.addColorStop(0, b.glow + "26");
    rg.addColorStop(1, b.glow + "00");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, width, height);
  }

  // Ground contact shadow
  ctx.save();
  const sg = ctx.createRadialGradient(width * 0.48, height * 0.85, 10, width * 0.48, height * 0.85, width * 0.34);
  sg.addColorStop(0, "rgba(0,0,0,0.44)");
  sg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sg;
  ctx.scale(1, 0.28);
  ctx.beginPath();
  ctx.arc(width * 0.48, (height * 0.85) / 0.28, width * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (atmosphere && atmosphere !== "none") {
    const progress = (time % Math.max(1, duration)) / Math.max(1, duration);
    const rand = mulberry32(4242);
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const bx = rand() * width;
      const by = rand() * height;
      const size = 2 + rand() * 4.5;
      const phase = rand();
      const t = (progress + phase) % 1;
      if (atmosphere === "snow") {
        const x = (bx + Math.sin(t * Math.PI * 2 + i) * 24 + width) % width;
        const y = (by + t * height) % height;
        ctx.fillStyle = `rgba(240,248,255,${0.25 + rand() * 0.55})`;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (atmosphere === "firefly") {
        const x = bx + Math.sin(t * Math.PI * 2 + i) * 32;
        const y = by + Math.cos(t * Math.PI * 2 + i * 1.7) * 24;
        const pulse = 0.2 + 0.8 * Math.abs(Math.sin(t * Math.PI * 2));
        ctx.fillStyle = `rgba(255,224,118,${pulse * 0.72})`;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (atmosphere === "caustics") {
        const x = (bx + t * 90) % width;
        const y = by * 0.9 + Math.sin(t * Math.PI * 2 + i) * 14;
        ctx.strokeStyle = `rgba(145,238,225,${0.12 + 0.14 * Math.sin(t * Math.PI * 2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, y, size * 6, size * 1.8, 0.2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (atmosphere === "dust") {
        const x = (bx + t * 50) % width;
        const y = (by - t * 40 + height) % height;
        ctx.fillStyle = `rgba(255,236,195,${0.15 + rand() * 0.35})`;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
