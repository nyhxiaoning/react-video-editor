import { drawPortrait } from "./portrait.mjs";
import { featurePoints, headTransform } from "./portrait-face.mjs";
import { normalize, samplePose } from "../../../motion/core.mjs";

export function features(options, face) {
  const h = (440 * options.head) / 100;
  if (!face) {
    const y = 36 + h * (0.51 + options.eyeY / 100),
      spacing = h * (0.215 + options.spacing / 100);
    return {
      eyes: [
        [256 - spacing, y],
        [256 + spacing, y],
      ],
      mouth: [256, 36 + h * (0.73 + options.lipY / 100)],
      width: h * 0.29,
      angle: 0,
    };
  }
  const { project } = headTransform(face, options);
  const pt = (i) => project(face.pts[i]);
  const { points } = featurePoints(face, options);
  const eyes = [points[33], points[362]];
  const angle = Math.atan2(eyes[1][1] - eyes[0][1], eyes[1][0] - eyes[0][0]);
  const mouth = points[13];
  const width = Math.hypot(...pt(61).map((v, i) => v - pt(291)[i])) * (1 + options.mouth * 0.002);
  return { eyes, mouth, width, angle };
}

export function portraitParts(image, options, face) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const g = canvas.getContext("2d", { willReadFrequently: true }),
    layers = [];
  const neck = 36 + (440 * options.head) / 100;
  function capture(id, px = 256, py = neck) {
    const data = g.getImageData(0, 0, 768, 768);
    let l = 768,
      t = 768,
      r = -1,
      b = -1;
    for (let j = 3; j < data.data.length; j += 4)
      if (data.data[j]) {
        const i = j >> 2,
          x = i % 768,
          y = Math.floor(i / 768);
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
    if (r < 0) return;
    const bitmap = document.createElement("canvas");
    bitmap.width = r - l + 1;
    bitmap.height = b - t + 1;
    bitmap.getContext("2d").putImageData(data, -l, -t);
    const x = l / 1.5,
      y = t / 1.5;
    layers.push({
      id,
      type: "rect",
      fill: "#fff",
      x,
      y,
      width: bitmap.width / 1.5,
      height: bitmap.height / 1.5,
      pivotX: px - x,
      pivotY: py - y,
      bitmap,
    });
    g.save();
    g.resetTransform();
    g.clearRect(0, 0, 768, 768);
    g.restore();
  }
  drawPortrait(canvas, image, options, false, face, capture);
  const { eyes, mouth, width, angle } = features(options, face);
  function color([x, y]) {
    const [r, gc, b] = g.getImageData(Math.round(x * 1.5), Math.round(y * 1.5), 1, 1).data;
    return "rgb(" + [r, gc, b].join(",") + ")";
  }
  const gap = Math.hypot(eyes[0][0] - eyes[1][0], eyes[0][1] - eyes[1][1]);
  const skin = eyes.map(([x, y], i) => color([x + (i ? -1 : 1) * gap * 0.18, y + gap * 0.15]));
  capture("头部");
  g.scale(1.5, 1.5);
  g.lineJoin = g.lineCap = "round";
  function draw(at, size, fn) {
    g.save();
    g.translate(...at);
    g.rotate(angle);
    g.scale(size, size);
    g.strokeStyle = "#382335";
    g.lineWidth = 0.06;
    fn();
    g.restore();
  }
  function path(d, c) {
    const p = new Path2D(d);
    if (c) {
      g.fillStyle = c;
      g.fill(p);
    }
    g.stroke(p);
  }
  function oval(x, y, w, h, c) {
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  }
  eyes.forEach((eye, i) =>
    draw(eye, gap * (0.63 + options.eyes * 0.0015), () => {
      oval(0, 0, 0.53, 0.31, skin[i]);
      path("M-.39 -.015 Q0 .2 .39 -.015");
    }),
  );
  capture("眨眼");
  for (const [id, rx, ry] of [
    ["开口", 0.5, 0.33],
    ["圆口", 0.26, 0.31],
    ["扁口", 0.55, 0.15],
  ]) {
    draw(mouth, width, () => {
      oval(0, 0, rx, ry, "#552238");
      g.stroke();
      g.clip();
      oval(0, ry, rx * 0.8, ry * 0.65, "#ff8794");
      if (id !== "圆口") oval(0, -ry, rx * 0.85, ry * 0.39, "#fff9ee");
    });
    capture(id);
  }
  for (const id of ["开心", "惊讶", "委屈", "生气"]) {
    eyes.forEach((eye, i) =>
      draw(eye, gap, () => {
        g.scale(i ? 1 : -1, 1);
        if (id === "开心") {
          g.globalAlpha = 0.65;
          oval(0.14, 0.24, 0.18, 0.082, "#ff7c83");
        } else if (id === "委屈") {
          path("M.15 .12 Q.32 .38 .15 .38 Q-.02 .38 .15 .12Z", "#70d6fa");
        } else if (id === "生气") {
          path("M-.22 -.16 L.19 -.31");
        } else {
          path("M-.21 -.27 Q0 -.49 .22 -.25");
          oval(0, 0.01, 0.064, 0.064, "#fff");
        }
      }),
    );
    capture(id);
  }
  return layers;
}

export function serializeParts(parts) {
  return parts.map((l) => ({ ...l, part: "trace", bitmap: l.bitmap.toDataURL() }));
}
function drawFrame(g, scene, time) {
  const side = g.canvas.width;
  g.clearRect(0, 0, side, side);
  for (const layer of scene.layers) {
    const pose = samplePose(layer.tracks, time);
    if (!pose.opacity) continue;
    const { x, y, pivotX: px, pivotY: py, width, height, bitmap } = layer;
    g.save();
    g.scale(side / 512, side / 512);
    g.globalAlpha = pose.opacity;
    g.translate(x + px + pose.x, y + py + pose.y);
    g.rotate((pose.rotate * Math.PI) / 180);
    g.scale(pose.scale, pose.scale);
    g.drawImage(bitmap, -px, -py, width, height);
    g.restore();
  }
}
export function portraitPlayer(canvas, doc, onTime) {
  const scene = normalize(doc),
    g = canvas.getContext("2d");
  let frame,
    time = 0;
  function seek(ms) {
    time = Math.max(0, Math.min(doc.duration, ms));
    drawFrame(g, scene, time);
    onTime(time);
  }
  function pause() {
    cancelAnimationFrame(frame);
  }
  function play() {
    pause();
    const origin = performance.now() - time;
    function tick(now) {
      seek(Math.max(0, now - origin) % doc.duration);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  return { seek, play, pause };
}

const gifFrameMs = 50;
export function adjacentGifFrame(ms, direction, duration) {
  const index = direction < 0 ? Math.ceil(ms / gifFrameMs) - 1 : Math.floor(ms / gifFrameMs) + 1;
  return Math.max(0, Math.min(index, Math.ceil(duration / gifFrameMs) - 1)) * gifFrameMs;
}

export async function portraitGif(doc, progress) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const scene = normalize(doc),
    encoder = GIFEncoder();
  for (let time = 0; time < doc.duration; time += gifFrameMs) {
    drawFrame(g, scene, time);
    g.save();
    g.globalCompositeOperation = "destination-over";
    g.fillStyle = "#fff5df";
    g.fillRect(0, 0, 384, 384);
    g.restore();
    const pixels = g.getImageData(0, 0, 384, 384).data;
    const palette = quantize(pixels, 192);
    encoder.writeFrame(applyPalette(pixels, palette), 384, 384, {
      palette,
      delay: gifFrameMs,
      repeat: 0,
    });
    if (time % 150 === 0) {
      progress(Math.round((time / doc.duration) * 100));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  encoder.finish();
  return new Blob([encoder.bytes()], { type: "image/gif" });
}
