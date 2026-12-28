import { useEffect, useState } from "react";
import { drawPortrait } from "./portrait.mjs";
import { features } from "./portrait-parts.mjs";

const moods = [
  ["开心", 2, 2],
  ["无语", 7, 0],
  ["震惊", 3, 2],
  ["委屈", 4, 0],
  ["生气", 6, 2],
  ["眨眼", 5, 1],
];

function sticker(image, options, face, [label, expression, pose]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const o = { ...options, pose, expression, strength: 95 };
  drawPortrait(canvas, image, o, false, face);
  const g = canvas.getContext("2d");
  const { eyes, mouth, width, angle } = features(o, face);
  const gap = Math.hypot(eyes[0][0] - eyes[1][0], eyes[0][1] - eyes[1][1]);
  g.scale(1.5, 1.5);
  g.lineCap = g.lineJoin = "round";
  function path(d, color, stroke = "#392638") {
    const p = new Path2D(d);
    if (color) {
      g.fillStyle = color;
      g.fill(p);
    }
    g.strokeStyle = stroke;
    g.lineWidth = 0.043;
    g.stroke(p);
  }
  function oval(x, y, w, h, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Cover the photographed feature with nearby skin before drawing a new expression.
  function soften(x, y, rx, ry) {
    const values = [];
    for (const dx of [-0.82, -0.64, 0.64, 0.82]) {
      for (const dy of [-0.7, 0.7]) {
        const pixel = g.getImageData(
          Math.round((x + dx * rx) * 1.5),
          Math.round((y + dy * ry) * 1.5),
          1,
          1,
        ).data;
        if (pixel[3] > 200) values.push(pixel);
      }
    }
    if (!values.length) return;
    const rgb = [0, 1, 2].map(
      (k) => values.map((p) => p[k]).sort((a, b) => a - b)[Math.floor(values.length / 2)],
    );
    g.save();
    g.globalCompositeOperation = "source-atop";
    g.translate(x, y);
    g.rotate(angle);
    g.scale(rx, ry);
    const gradient = g.createRadialGradient(0, 0, 0.65, 0, 0, 1);
    gradient.addColorStop(0, "rgb(" + rgb.join(",") + ")");
    gradient.addColorStop(1, "rgba(" + rgb.join(",") + ",0)");
    g.fillStyle = gradient;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  soften(...mouth, width * 0.78, width * 0.42);
  eyes.forEach(([x, y], i) => {
    if ([2, 7, 3].includes(expression) || (expression === 5 && !i))
      soften(x, y, gap * 0.36, gap * 0.2);
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(i ? gap : -gap, gap);
    if (expression === 2 || expression === 5) {
      oval(0.1, 0.22, 0.19, 0.08, "#ff708ba8");
      if (expression === 2 || !i) path("M-.22 .05 Q0 -.18 .22 .05", null);
      if (expression === 5 && i)
        path("M.44 -.12 C.23 -.31 .42 -.4 .44 -.29 C.48 -.41 .65 -.3 .44 -.12Z", "#ff7096");
    } else if (expression === 7) {
      path("M-.21 0 H.21");
      if (i) for (let j = 0; j < 3; j++) oval(0.26 + j * 0.14, -0.33, 0.044, 0.044, "#31263f");
    } else if (expression === 3) {
      path("M-.22 -.2 Q0 -.42 .2 -.21");
      oval(0, 0, 0.145, 0.155, "white");
      oval(0, 0, 0.078, 0.09, "#32223c");
      oval(-0.03, -0.04, 0.032, 0.032, "white");
      path("M.34 -.12 L.49 -.28 M.4 .01 L.59 -.03", null, "#ef8634");
    } else if (expression === 4) {
      path("M.11 .075 Q.33 .44 .11 .44 Q-.11 .44 .11 .075Z", "#69cafe");
      oval(0.075, 0.31, 0.029, 0.053, "white");
      path("M-.21 -.29 Q-.19 -.17 .2 -.14");
    } else {
      path("M-.21 -.09 L.23 -.29", null, "#512638");
      oval(0.11, 0.23, 0.21, 0.08, "#ff55558c");
      if (i)
        path(
          "M.3 -.41 Q.42 -.41 .42 -.55 M.5 -.55 Q.5 -.41 .62 -.41 M.62 -.33 Q.5 -.33 .5 -.21 M.42 -.21 Q.42 -.33 .3 -.33",
          null,
          "#eb3d41",
        );
    }
    g.restore();
  });
  g.translate(...mouth);
  g.rotate(angle);
  g.scale(width, width);
  if (expression === 2) {
    path("M-.49 -.08 Q0 .05 .49 -.08 Q.36 .46 0 .46 Q-.36 .46 -.49 -.08Z", "#52243a");
    oval(0, 0.31, 0.23, 0.095, "#ff8894");
  } else if (expression === 3) {
    oval(0, 0.03, 0.29, 0.33, "#452338");
    oval(0, 0.22, 0.175, 0.09, "#ff8095");
  } else if (expression === 7) path("M-.4 0 L.4 .02");
  else if (expression === 4) path("M-.38 .12 Q0 -.18 .38 .12");
  else if (expression === 6) path("M-.42 .09 L-.24 -.08 L-.06 .04 L.12 -.08 L.4 .1");
  else path("M-.38 -.04 Q0 .27 .38 -.04");
  return { label, url: canvas.toDataURL() };
}

export default function StickerPack({ image, options, face, name }) {
  const [items, set] = useState([]),
    [busy, wait] = useState(false),
    [error, tell] = useState("");
  useEffect(() => {
    set([]);
    tell("");
    if (!image) return;
    let timer;
    function render(i) {
      try {
        const next = sticker(image, options, face, moods[i]);
        set((a) => [...a, next]);
        if (i + 1 < moods.length) timer = setTimeout(() => render(i + 1), 20);
      } catch {
        tell("表情绘制失败，请更换照片重试。");
      }
    }
    timer = setTimeout(() => render(0), 50);
    return () => clearTimeout(timer);
  }, [image, options, face]);
  async function download() {
    wait(true);
    tell("");
    try {
      const { zipSync } = await import("fflate");
      const files = {};
      for (const { label, url } of items) {
        const binary = atob(url.split(",")[1]);
        files[label + ".png"] = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
      );
      link.download = (name.trim() || "漫画小人") + "-表情包.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    } catch {
      tell("打包失败，可点击表情单独保存。");
    } finally {
      wait(false);
    }
  }
  if (!image) return <p>先上传一张照片，自动生成六款表情。</p>;
  return (
    <>
      <strong>
        表情包 · {items.length} / {moods.length}
      </strong>
      <p>沿用当前取景、体型和服装。点击单张保存透明 PNG，或一次下载整套。</p>
      <div className="portrait-pack">
        {items.map(({ url, label }) => (
          <a href={url} download={(name.trim() || "漫画小人") + "-" + label + ".png"} key={label}>
            <img alt={label} src={url} />
            {label} ↓
          </a>
        ))}
      </div>
      <button
        className="primary"
        disabled={items.length !== moods.length || busy}
        onClick={download}
      >
        {busy ? "打包中…" : "下载整套 ZIP"}
      </button>
      {error && <p role="status">{error}</p>}
    </>
  );
}
