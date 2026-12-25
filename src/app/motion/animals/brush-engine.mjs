export const BRUSH_TYPES = [
  { id: "fur", name: "写实毛发", desc: "沿笔触方向生成多层渐变绒毛与针毛" },
  { id: "feather", name: "羽毛笔刷", desc: "沿笔触绘制羽轴与交错羽枝" },
  { id: "whisker", name: "渐变须毛", desc: "绘制带尖端渐隐的胡须与长绒毛" },
  { id: "smudge", name: "毛发揉抹", desc: "沿笔触拉丝涂抹现有像素，融合贴图边缘" },
  { id: "airbrush", name: "柔光喷枪", desc: "柔和体积光影、暗部遮蔽与高光" },
  { id: "dodge", name: "高光提亮", desc: "局部减淡提亮毛尖光泽与眼眸反光" },
  { id: "burn", name: "阴影加深", desc: "局部加深肢体交叠暗部与轮廓纵深" },
  { id: "pattern", name: "斑纹印章", desc: "绘制豹纹玫瑰斑、点斑与条纹肌理" },
  { id: "pen", name: "精细勾线", desc: "适合眼眸高光、爪尖与轮廓精修" },
  { id: "eraser", name: "柔边橡皮", desc: "柔和擦除手绘区域或边缘过渡" },
  { id: "eyedropper", name: "吸管取色", desc: "从当前画布直接吸取真实色彩（或按住 Alt 点击）" },
];

function parseHex(hex) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "d8c8b4";
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function jitterColor([r, g, b], amount = 22) {
  const d = (Math.random() - 0.5) * 2 * amount;
  return `rgb(${clampByte(r + d)},${clampByte(g + d * 0.96)},${clampByte(b + d * 0.9)})`;
}

function stampDab(ctx, x, y, angle, brush, sourceCanvas) {
  const { type, size, opacity, softness = 0.7, color, furLength = 1.15 } = brush;
  const rgb = parseHex(color);

  ctx.save();
  if (type === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    const r = Math.max(2, size / 2);
    const g = ctx.createRadialGradient(x, y, r * Math.max(0, 1 - softness), x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${opacity})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (type === "airbrush" || type === "dodge" || type === "burn") {
    const r = Math.max(3, size / 2);
    if (type === "dodge") ctx.globalCompositeOperation = "lighter";
    if (type === "burn") ctx.globalCompositeOperation = "multiply";
    const tint =
      type === "dodge"
        ? [255, 248, 232]
        : type === "burn"
          ? [38, 32, 34]
          : rgb;
    const strength = type === "dodge" ? opacity * 0.16 : type === "burn" ? opacity * 0.28 : opacity * 0.35;
    const g = ctx.createRadialGradient(x, y, r * Math.max(0.05, 1 - softness) * 0.4, x, y, r);
    g.addColorStop(0, `rgba(${tint[0]},${tint[1]},${tint[2]},${strength})`);
    g.addColorStop(1, `rgba(${tint[0]},${tint[1]},${tint[2]},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (type === "smudge") {
    const sample = sourceCanvas || ctx.canvas;
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    const px = Math.max(0, Math.min(sample.width - 1, Math.round(x - Math.cos(angle) * 4)));
    const py = Math.max(0, Math.min(sample.height - 1, Math.round(y - Math.sin(angle) * 4)));
    const [sr, sg, sb, sa] = sctx.getImageData(px, py, 1, 1).data;
    if (sa > 12) {
      const count = Math.max(4, Math.round(size * 0.42));
      const spread = Math.max(3, size * 0.44);
      const lenBase = Math.max(8, size * 0.72 * furLength);
      ctx.lineCap = "round";
      for (let i = 0; i < count; i++) {
        const ox = (Math.random() - 0.5) * spread * 1.8;
        const oy = (Math.random() - 0.5) * spread * 1.8;
        const a = angle + (Math.random() - 0.5) * 0.32;
        const len = lenBase * (0.55 + Math.random() * 0.65);
        ctx.globalAlpha = opacity * (sa / 255) * (0.28 + Math.random() * 0.4);
        ctx.strokeStyle = jitterColor([sr, sg, sb], 16);
        ctx.lineWidth = Math.max(0.8, (size / 20) * (0.65 + Math.random() * 0.8));
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (type === "pen") {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.8, size / 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (type === "whisker") {
    const len = Math.max(12, size * 1.45 * furLength);
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    const g = ctx.createLinearGradient(x, y, ex, ey);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${opacity})`);
    g.addColorStop(0.7, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${opacity * 0.55})`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.strokeStyle = g;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(0.8, size * 0.09);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle - 0.14) * len * 0.55,
      y + Math.sin(angle - 0.14) * len * 0.55,
      ex,
      ey,
    );
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (type === "fur") {
    const count = Math.max(4, Math.round(size * 0.48));
    const spread = Math.max(3, size * 0.46);
    const lenBase = Math.max(6, size * 0.68 * furLength);
    ctx.lineCap = "round";
    for (let i = 0; i < count; i++) {
      const ox = (Math.random() - 0.5) * spread * 2;
      const oy = (Math.random() - 0.5) * spread * 2;
      const a = angle + (Math.random() - 0.5) * 0.42;
      const len = lenBase * (0.55 + Math.random() * 0.75);
      ctx.globalAlpha = opacity * (0.32 + Math.random() * 0.52);
      ctx.strokeStyle = jitterColor(rgb, 28);
      ctx.lineWidth = Math.max(0.7, (size / 22) * (0.6 + Math.random() * 0.8));
      const sx = x + ox;
      const sy = y + oy;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + Math.cos(a) * len * 0.55,
        sy + Math.sin(a) * len * 0.55 - 1.2,
        sx + Math.cos(a) * len,
        sy + Math.sin(a) * len,
      );
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (type === "feather") {
    const len = Math.max(10, size * 0.9);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineCap = "round";
    ctx.globalAlpha = opacity * 0.68;
    ctx.strokeStyle = jitterColor(rgb, 18);
    ctx.lineWidth = Math.max(1, size * 0.08);
    ctx.beginPath();
    ctx.moveTo(-len * 0.4, 0);
    ctx.lineTo(len * 0.5, 0);
    ctx.stroke();

    const barbs = Math.max(5, Math.round(size * 0.32));
    for (let i = 0; i < barbs; i++) {
      const t = i / Math.max(1, barbs - 1) - 0.45;
      const bx = t * len * 0.85;
      const bl = size * 0.42 * (1 - Math.abs(t) * 0.7);
      ctx.globalAlpha = opacity * (0.28 + Math.random() * 0.4);
      ctx.strokeStyle = jitterColor(rgb, 24);
      ctx.lineWidth = 1.1;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + bl * 0.55, s * bl * 0.72);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (type === "pattern") {
    ctx.translate(x, y);
    ctx.rotate(angle + (Math.random() - 0.5) * 0.6);
    const rx = Math.max(4, size * 0.42);
    const ry = rx * (0.68 + Math.random() * 0.28);
    ctx.globalAlpha = opacity * 0.74;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.8, size * 0.14);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0.25, Math.PI * 1.82);
    ctx.stroke();
    ctx.globalAlpha = opacity * 0.25;
    ctx.fillStyle = jitterColor(rgb, 34);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.48, ry * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawBrushSegment(canvas, fromPt, toPt, brush, mirrorX = false, sourceCanvas = null) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dx = toPt.x - fromPt.x;
  const dy = toPt.y - fromPt.y;
  const dist = Math.hypot(dx, dy);
  const angle =
    brush.lockAngle && Number.isFinite(brush.fixedAngle)
      ? brush.fixedAngle
      : dist > 0.5
        ? Math.atan2(dy, dx)
        : (brush.angle ?? -0.2);
  const step =
    brush.type === "pen"
      ? Math.max(1, brush.size * 0.18)
      : brush.type === "whisker"
        ? Math.max(8, brush.size * 0.85)
        : brush.type === "pattern"
          ? Math.max(8, brush.size * 0.95)
          : Math.max(2.5, brush.size * 0.28);
  const steps = Math.max(1, Math.ceil(dist / step));

  for (let i = 0; i <= steps; i++) {
    const t = dist === 0 ? 1 : i / steps;
    const x = fromPt.x + dx * t;
    const y = fromPt.y + dy * t;
    stampDab(ctx, x, y, angle, brush, sourceCanvas);
    if (mirrorX) {
      stampDab(ctx, canvas.width - x, y, Math.PI - angle, brush, sourceCanvas);
    }
  }
}

export function sampleCanvasColor(canvas, x, y) {
  if (!canvas) return null;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const px = Math.max(0, Math.min(canvas.width - 1, Math.round(x)));
  const py = Math.max(0, Math.min(canvas.height - 1, Math.round(y)));
  const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data;
  if (a < 8) return null;
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}
