export const expressions = ["原表情", "微笑", "大笑", "惊讶", "委屈", "眨眼", "生气", "无语"];
export const defaultsFace = {
  eyes: 0,
  nose: 0,
  mouth: 0,
  brows: 0,
  expression: 0,
  strength: 75,
  neck: 0,
  shift: 0,
  offsets: {},
  anchors: {},
};
function surface(width, height) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c.getContext("2d", { willReadFrequently: true });
}
// Keep the connected silhouette containing the nose, not the other people in the frame.
export function silhouette(alpha, width, height, points) {
  const seen = new Uint8Array(alpha.length),
    queue = new Int32Array(alpha.length);
  const { x, y } = points[1];
  let left = width,
    right = 0,
    top = height,
    bottom = 0,
    end = 0;
  function push(i) {
    if (!seen[i] && alpha[i] > 10) {
      seen[i] = 1;
      queue[end++] = i;
    }
  }
  push(Math.floor(y * height) * width + Math.floor(x * width));
  for (let k = 0; k < end; k++) {
    const i = queue[k],
      x = i % width,
      y = Math.floor(i / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    if (x > 0) push(i - 1);
    if (x + 1 < width) push(i + 1);
    push(i - width);
    push(i + width);
  }
  if (end < 200 || bottom < points[13].y * height) return null;
  for (let i = 0; i < alpha.length; i++) if (!seen[i]) alpha[i] = 0;
  return { left, top, w: right - left + 1, h: bottom - top + 1 };
}
export function prepareFace(image, { alpha, width, height, points }) {
  const bounds = silhouette(alpha, width, height, points);
  if (!bounds) return null;
  const pad = Math.ceil(Math.max(bounds.w, bounds.h) * 0.18);
  const left = Math.max(0, bounds.left - pad),
    top = Math.max(0, bounds.top - pad);
  const w = Math.min(width, bounds.left + bounds.w + pad) - left;
  const h = Math.min(height, bounds.top + bounds.h + pad) - top;
  const scale = Math.min(1, 640 / Math.max(bounds.w, bounds.h));
  const original = surface(Math.ceil(w * scale), Math.ceil(h * scale));
  original.drawImage(image, left, top, w, h, 0, 0, original.canvas.width, original.canvas.height);
  const mask = surface(width, height);
  const m = mask.createImageData(width, height);
  for (let i = 0; i < alpha.length; i++) m.data[i * 4 + 3] = alpha[i];
  mask.putImageData(m, 0, 0);
  const cropped = surface(original.canvas.width, original.canvas.height);
  cropped.drawImage(
    mask.canvas,
    left,
    top,
    w,
    h,
    0,
    0,
    cropped.canvas.width,
    cropped.canvas.height,
  );
  const pts = points.map((p) => ({
    x: (p.x * width - left) * scale,
    y: (p.y * height - top) * scale,
  }));
  return applyMask(
    {
      original: original.canvas,
      baseMask: cropped.canvas,
      pts,
      frame: {
        left: (bounds.left - left) * scale,
        top: (bounds.top - top) * scale,
        w: bounds.w * scale,
        h: bounds.h * scale,
      },
    },
    cropped.canvas,
    0.8,
  );
}

export function applyMask(face, mask, softness) {
  const { width, height } = mask;
  const g = surface(width, height);
  g.drawImage(face.original, 0, 0);
  g.globalCompositeOperation = "destination-in";
  if (softness) g.filter = "blur(" + softness + "px)";
  g.drawImage(mask, 0, 0);
  return { ...face, mask, softness, raw: g.getImageData(0, 0, width, height) };
}

// Seed an editable oval and approximate landmarks from the user's current framing.
export function manualFace(image, o) {
  const original = surface(720, 740),
    mask = surface(720, 740);
  const w = 582,
    h = 600,
    left = 69,
    top = 70;
  const scale = Math.max(w / image.width, h / image.height) * o.zoom;
  const iw = image.width * scale,
    ih = image.height * scale;
  original.drawImage(image, left + (w - iw) * o.x, top + (h - ih) * o.y, iw, ih);
  mask.beginPath();
  mask.ellipse(360, 370, w / 2, h / 2, 0, 0, Math.PI * 2);
  mask.fill();
  const eye = top + h * (0.51 + o.eyeY / 100),
    gap = h * (0.215 + o.spacing / 100);
  const lip = top + h * (0.73 + o.lipY / 100);
  const pts = Array.from({ length: 478 }, () => ({ x: 360, y: (eye + lip) / 2 }));
  for (const [sign, a, b, c, d] of [
    [-1, 33, 133, 70, 107],
    [1, 263, 362, 300, 336],
  ]) {
    const x = 360 + sign * gap;
    pts[a] = { x: x + sign * 56, y: eye };
    pts[b] = { x: x - sign * 56, y: eye };
    pts[c] = { x: x + sign * 64, y: eye - 67 };
    pts[d] = { x: x - sign * 64, y: eye - 67 };
  }
  pts[13] = pts[14] = { x: 360, y: lip };
  pts[61] = { x: 273, y: lip };
  pts[291] = { x: 447, y: lip };
  pts[152] = { x: 360, y: 670 };
  return applyMask(
    {
      original: original.canvas,
      baseMask: mask.canvas,
      pts,
      manual: true,
      frame: { left, top, w, h },
    },
    mask.canvas,
    0.8,
  );
}

export const handles = [
  [33, 133, "左眼"],
  [362, 263, "右眼"],
  [70, 107, "左眉"],
  [336, 300, "右眉"],
  [13, 14, "嘴巴"],
];
function eyeSpan(pts) {
  return Math.hypot(pts[263].x - pts[33].x, pts[263].y - pts[33].y);
}
export function featurePoints(face, o) {
  const { project, scale } = headTransform(face, o);
  const span = eyeSpan(face.pts);
  const points = {};
  for (const [a, b] of handles) {
    const [dx, dy] = o.offsets?.[a] ?? [0, 0];
    const [ax, ay] = o.anchors?.[a] ?? [0, 0];
    const p = face.pts[a],
      q = face.pts[b];
    points[a] = project({
      x: (p.x + q.x) / 2 + span * (dx + ax),
      y: (p.y + q.y) / 2 + span * (dy + ay),
    });
  }
  return { points, unit: scale * span };
}
// Inverse sampling in each feature's local frame avoids hard seams and follows tilted faces.
export function distort({ raw, pts }, o) {
  const { width: w, height: h, data } = raw;
  const target = new Uint8ClampedArray(data);
  const angle = Math.atan2(pts[263].y - pts[33].y, pts[263].x - pts[33].x);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const span = eyeSpan(pts);
  if (span < 10) return target;
  const t = o.strength / 100;
  const [smile, open, squint, brow] = [
    [0, 0, 0, 0],
    [1, 0, 0.12, 0],
    [1.25, 1, 0.35, 0.15],
    [0, 1.35, -0.27, 1],
    [-1, 0, 0, 0.45],
    [0.5, 0, 0, 0],
    [-0.55, 0, 0.17, -0.75],
    [-0.18, 0, 0.55, -0.08],
  ][o.expression].map((v) => v * t);
  function patch(a, b, rx, ry, sx, sy, lift = 0, curve = 0) {
    const [mx, my] = o.offsets?.[a] ?? [0, 0];
    if (!sx && !sy && !lift && !curve && !mx && !my) return;
    const [ax, ay] = o.anchors?.[a] ?? [0, 0];
    const cx = (pts[a].x + pts[b].x) / 2 + (mx + ax) * span,
      cy = (pts[a].y + pts[b].y) / 2 + (my + ay) * span;
    rx *= span;
    ry *= span;
    const radius = Math.ceil(Math.max(rx, ry));
    for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(h, cy + radius); y++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(w, cx + radius); x++) {
        const u = (x - cx) * cos + (y - cy) * sin,
          v = (y - cy) * cos - (x - cx) * sin;
        const d = (u / rx) ** 2 + (v / ry) ** 2;
        if (d >= 1) continue;
        const f = (1 - d) ** 2;
        const dx = -u * sx * f,
          dy = (-v * sy + span * lift + curve * span * 0.34 * (u / rx) ** 2) * f;
        const px = Math.min(w - 1.001, Math.max(0, x + dx * cos - dy * sin - mx * span * f)),
          py = Math.min(h - 1.001, Math.max(0, y + dx * sin + dy * cos - my * span * f));
        const i = (Math.floor(py) * w + Math.floor(px)) * 4,
          tx = px % 1,
          ty = py % 1;
        for (let k = 0; k < 3; k++) {
          const j = i + k;
          target[(y * w + x) * 4 + k] =
            (1 - ty) * (data[j] * (1 - tx) + data[j + 4] * tx) +
            ty * (data[j + 4 * w] * (1 - tx) + data[j + 4 * w + 4] * tx);
        }
      }
    }
  }
  for (const [a, b, c, d] of [
    [33, 133, 70, 107],
    [362, 263, 336, 300],
  ]) {
    patch(c, d, 0.32, 0.15, 0, 0, o.brows * 0.00074 + brow * 0.061);
    patch(
      a,
      b,
      0.31,
      0.19,
      o.eyes * 0.004,
      o.eyes * 0.005 - squint - (o.expression === 5 && a === 33 ? 1.8 * t : 0),
    );
  }
  patch(1, 1, 0.23, 0.21, o.nose * 0.005, o.nose * 0.004);
  patch(
    13,
    14,
    0.46,
    0.27,
    o.mouth * 0.005 + smile * 0.12,
    o.mouth * 0.004 + open * 0.43,
    0,
    smile,
  );
  return target;
}
export function headTransform(face, o) {
  const {
    raw: { width, height },
    pts,
  } = face;
  const chin = pts[152],
    y = 36 + (440 * o.head) / 100 + o.neck,
    x = 256 + o.shift;
  const frame = face.frame ?? { left: 0, top: 0, w: width, h: height };
  const scale = Math.min(
    (y - (face.manual ? 36 : 20)) / Math.max(chin.y - frame.top, 1),
    (492 - y) / Math.max(1, frame.top + frame.h - chin.y),
    (235 - Math.abs(o.shift)) / Math.max(chin.x - frame.left, frame.left + frame.w - chin.x, 1),
  );
  return {
    x,
    y,
    scale,
    project: ({ x: px, y: py }) => [x + (px - chin.x) * scale, y + (py - chin.y) * scale],
  };
}
export function faceLayer(face, o, process) {
  const { raw, pts } = face;
  const { width, height } = raw;
  const g = surface(width, height);
  g.putImageData(new ImageData(distort(face, o), width, height), 0, 0);
  process(g);
  const chin = pts[152],
    { x, y, scale } = headTransform(face, o);
  const rect = [x - chin.x * scale, y - chin.y * scale, width * scale, height * scale];
  const layer = surface(768, 768);
  layer.scale(1.5, 1.5);
  layer.drawImage(g.canvas, ...rect);
  layer.globalCompositeOperation = "source-in";
  layer.fillStyle = "#302338";
  layer.fillRect(0, 0, 512, 512);
  const outline = surface(768, 768);
  function ring(image, r) {
    for (let i = 0; i < 24; i++)
      outline.drawImage(image, Math.cos((i * Math.PI) / 12) * r, Math.sin((i * Math.PI) / 12) * r);
  }
  if (o.border) {
    ring(layer.canvas, 1.5 * (o.border + 2));
    outline.globalCompositeOperation = "source-in";
    outline.fillStyle = "white";
    outline.fillRect(0, 0, 768, 768);
    outline.globalCompositeOperation = "source-over";
  }
  ring(layer.canvas, 2 + o.ink * 0.025);
  outline.scale(1.5, 1.5);
  // The expanded sticker outline must not fill holes cut by the eraser.
  if (face.mask !== face.baseMask) {
    const erased = surface(width, height);
    erased.drawImage(face.baseMask, 0, 0);
    erased.globalCompositeOperation = "destination-out";
    if (face.softness) erased.filter = "blur(" + face.softness + "px)";
    erased.drawImage(face.mask, 0, 0);
    outline.globalCompositeOperation = "destination-out";
    outline.drawImage(erased.canvas, ...rect);
    outline.globalCompositeOperation = "source-over";
  }
  outline.drawImage(g.canvas, ...rect);
  return (ctx, front) => {
    ctx.save();
    ctx.beginPath();
    // Long hair falls behind the shoulders; keep chin and cheeks above the collar.
    ctx.rect(0, 0, 512, y + 7);
    if (front) ctx.clip();
    else {
      ctx.rect(0, 0, 512, 512);
      ctx.clip("evenodd");
    }
    ctx.drawImage(outline.canvas, 0, 0, 512, 512);
    ctx.restore();
  };
}
