import { useEffect, useRef, useState } from "react";
import { applyMask, featurePoints, handles } from "./portrait-face.mjs";

export function FaceHandles({ face, options, change, calibrating }) {
  const drag = useRef(null);
  const { points, unit } = featurePoints(face, options);
  const field = calibrating ? "anchors" : "offsets";
  const limit = calibrating ? 0.28 : 0.09;
  const clamp = (v) => Math.max(-limit, Math.min(limit, v));
  function move(e, key) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;

    const offset = [
      clamp(d.dx + (e.clientX - d.x) * d.factor),
      clamp(d.dy + (e.clientY - d.y) * d.factor),
    ];
    change(field, { ...options[field], [key]: offset });
  }
  return handles.map(([key, , label]) => {
    const [x, y] = points[key];
    const [dx, dy] = options[field][key] ?? [0, 0];
    return (
      <button
        key={key}
        className={calibrating ? "portrait-handle calibrate" : "portrait-handle"}
        title={label}
        aria-label={"拖动" + label}
        style={{ left: x / 5.12 + "%", top: y / 5.12 + "%" }}
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            dx,
            dy,
            factor: 512 / e.currentTarget.parentElement.clientWidth / unit,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => move(e, key)}
        onLostPointerCapture={() => (drag.current = null)}
        onKeyDown={(e) => {
          const dir = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }[e.key];
          if (!dir) return;
          e.preventDefault();
          change(field, {
            ...options[field],
            [key]: dir.map((v, i) => clamp([dx, dy][i] + v * 0.005)),
          });
        }}
      />
    );
  });
}

export function MaskEditor({ face, update }) {
  const [size, resize] = useState(32),
    [mode, tool] = useState("橡皮擦除"),
    [ghost, show] = useState(false),
    [zoom, magnify] = useState(1);
  const preview = useRef(null),
    viewport = useRef(null),
    cursor = useRef(null),
    stroke = useRef(null);
  const { width, height } = face.original;
  const undo = face.undo ?? [],
    redo = face.redo ?? [];
  const pan = mode === "平移";
  function paint(mask) {
    const g = preview.current.getContext("2d");
    g.clearRect(0, 0, width, height);
    g.drawImage(face.original, 0, 0);
    g.save();
    g.globalCompositeOperation = "destination-in";
    if (face.softness) g.filter = "blur(" + face.softness + "px)";
    g.drawImage(mask, 0, 0);
    g.restore();
    if (ghost) {
      g.save();
      g.globalCompositeOperation = "destination-over";
      g.globalAlpha = 0.25;
      g.drawImage(face.original, 0, 0);
      g.restore();
    }
  }
  useEffect(() => {
    paint(face.mask);
  }, [face, ghost]);
  function commit(mask, past = [...undo.slice(-11), face.mask], future = []) {
    update({ ...applyMask(face, mask, face.softness), undo: past, redo: future });
  }
  function move(e) {
    const d = stroke.current;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) * width) / r.width,
      y = ((e.clientY - r.top) * height) / r.height;
    const ring = cursor.current;
    ring.style.display = pan ? "none" : "block";
    ring.style.left = (100 * x) / width + "%";
    ring.style.top = (100 * y) / height + "%";
    if (!d || d.id !== e.pointerId) return;
    if (!d.g) {
      viewport.current.scrollTo(d.left + d.x - e.clientX, d.top + d.y - e.clientY);
      return;
    }
    const g = d.g;
    g.beginPath();
    g.moveTo(d.x ?? x, d.y ?? y);
    g.lineTo(x, y);
    g.stroke();
    g.beginPath();
    g.arc(x, y, size / 2, 0, Math.PI * 2);
    g.fill();
    d.x = x;
    d.y = y;
    paint(g.canvas);
  }
  function start(e) {
    if (!e.isPrimary || e.button !== 0) return;
    const view = viewport.current;
    if (pan) {
      stroke.current = {
        id: e.pointerId,
        left: view.scrollLeft,
        top: view.scrollTop,
        x: e.clientX,
        y: e.clientY,
      };
    } else {
      const draft = document.createElement("canvas");
      draft.width = width;
      draft.height = height;
      const g = draft.getContext("2d");
      g.drawImage(face.mask, 0, 0);
      g.globalCompositeOperation = mode === "橡皮擦除" ? "destination-out" : "source-over";
      g.lineWidth = size;
      g.lineCap = "round";
      stroke.current = { id: e.pointerId, g };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    move(e);
  }
  function finish(e) {
    const d = stroke.current;
    if (d?.id !== e.pointerId) return;
    stroke.current = null;
    if (!d.g) return;
    if (e.type === "pointercancel") paint(face.mask);
    else commit(d.g.canvas);
  }
  function scale(value) {
    const view = viewport.current;
    const left = ((view.scrollLeft + view.clientWidth / 2) * value) / zoom;
    const top = ((view.scrollTop + view.clientHeight / 2) * value) / zoom;
    magnify(value);
    if (value === 1 && pan) tool("橡皮擦除");
    requestAnimationFrame(() =>
      view.scrollTo(left - view.clientWidth / 2, top - view.clientHeight / 2),
    );
  }
  return (
    <>
      <div className="portrait-row">
        {["橡皮擦除", "画笔补回", "平移"].map((label) => (
          <button
            key={label}
            aria-pressed={mode === label}
            disabled={label === "平移" && zoom === 1}
            onClick={() => tool(label)}
          >
            {label}
          </button>
        ))}
        <button aria-pressed={ghost} onClick={() => show(!ghost)}>
          原图参考
        </button>
      </div>
      <div
        ref={viewport}
        className="portrait-mask-view"
        style={{
          width: "min(100%, " + (34 * width) / height + "dvh)",
          aspectRatio: width + "/" + height,
        }}
      >
        <div style={{ width: zoom * 100 + "%", position: "relative" }}>
          <canvas
            ref={preview}
            width={width}
            height={height}
            aria-label="头部修边画布"
            className="portrait-mask"
            style={{ cursor: pan ? "grab" : "crosshair" }}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
            onPointerLeave={() => (cursor.current.style.display = "none")}
          />
          <i
            ref={cursor}
            style={{
              width: (100 * size) / width + "%",
              borderColor: mode === "画笔补回" ? "#aafa86" : "white",
            }}
          />
        </div>
      </div>
      <div className="portrait-row">
        {[1, 2, 3].map((v) => (
          <button key={v} aria-pressed={zoom === v} onClick={() => scale(v)}>
            {v}×
          </button>
        ))}
        <button
          disabled={!undo.length}
          onClick={() => commit(undo.at(-1), undo.slice(0, -1), [face.mask, ...redo])}
        >
          撤销笔画
        </button>
        <button
          disabled={!redo.length}
          onClick={() => commit(redo[0], [...undo, face.mask], redo.slice(1))}
        >
          重做笔画
        </button>
      </div>
      <p>涂抹头发、衣领或多余背景，松手查看合成。放大后可平移，拖动小人头部微调衔接。</p>
      <label className="portrait-slider">
        笔刷直径
        <input
          type="range"
          min="2"
          max="140"
          aria-label="笔刷直径"
          value={size}
          onChange={(e) => resize(+e.target.value)}
        />
        <b>{size}px</b>
      </label>
      <label className="portrait-slider">
        边缘柔化
        <input
          type="range"
          min="0"
          max="8"
          step=".2"
          aria-label="边缘柔化"
          value={face.softness}
          onChange={(e) => update(applyMask(face, face.mask, +e.target.value))}
        />
        <b>{face.softness}px</b>
      </label>
      <button disabled={face.mask === face.baseMask} onClick={() => commit(face.baseMask)}>
        恢复原轮廓
      </button>
    </>
  );
}
