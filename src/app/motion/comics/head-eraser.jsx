import { useEffect, useRef, useState } from "react";
import { cropSource, headFrame, maskHead, validMask } from "../head-comic.mjs";
import { skinImage } from "./puppet-art.mjs";

const empty = { softness: 1, strokes: [] };
export function HeadEraser({ head, change }) {
  const [image, load] = useState(null),
    [error, fail] = useState("");
  const [size, resize] = useState(32),
    [mode, select] = useState("擦除"),
    [ghost, show] = useState(false),
    [zoom, magnify] = useState(1);
  const viewport = useRef(null),
    canvas = useRef(null),
    cursor = useRef(null),
    active = useRef(null);
  const [redo, setRedo] = useState([]);
  const mask = head.mask ?? empty;
  const frame = image && headFrame(image, head);
  useEffect(() => {
    let live = true;
    skinImage(head.photo)
      .then((img) => {
        if (live) load(img);
      })
      .catch(() => {
        if (live) fail("无法读取头像，请重新上传");
      });
    return () => {
      live = false;
    };
  }, [head.photo]);
  function draw(current) {
    const g = canvas.current.getContext("2d");
    g.clearRect(0, 0, 400, 400);
    cropSource(g, image, head);
    maskHead(g, current, frame);
    if (ghost) {
      g.save();
      g.globalAlpha = 0.25;
      g.globalCompositeOperation = "destination-over";
      cropSource(g, image, head);
      g.restore();
    }
  }
  useEffect(() => {
    if (image) draw(mask);
  }, [head, image, ghost]);
  function apply(next, history = []) {
    setRedo(history);
    fail("");
    change({ ...head, mask: next.strokes.length || next.softness !== 1 ? next : undefined });
  }
  function move(e) {
    const box = canvas.current.getBoundingClientRect();
    const x = ((e.clientX - box.left) * 400) / box.width,
      y = ((e.clientY - box.top) * 400) / box.height;
    const ring = cursor.current;
    ring.style.display = mode === "平移" ? "none" : "block";
    ring.style.left = x / 4 + "%";
    ring.style.top = y / 4 + "%";
    const d = active.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.pan) {
      const view = viewport.current;
      view.scrollLeft = d.left + d.x - e.clientX;
      view.scrollTop = d.top + d.y - e.clientY;
      return;
    }
    if (d.full) return;
    const points = d.stroke.points;
    const px = Math.round((Math.max(0, Math.min(400, x)) - frame.x) / frame.unit);
    const py = Math.round((Math.max(0, Math.min(400, y)) - frame.y) / frame.unit);
    if (points.length && Math.hypot(px - points.at(-2), py - points.at(-1)) * frame.unit < 1)
      return;
    points.push(px, py);
    if (!validMask(d.next)) {
      points.length -= 2;
      d.full = true;
      fail("笔画已达上限，请撤销或重置后继续。");
      return;
    }
    draw(d.next);
  }
  function start(e) {
    if (!image || !e.isPrimary || e.button !== 0) return;
    const view = viewport.current;
    const stroke = {
      restore: mode === "补回",
      size: Math.max(1, Math.round(size / frame.unit)),
      points: [],
    };
    active.current = {
      id: e.pointerId,
      pan: mode === "平移",
      left: view.scrollLeft,
      top: view.scrollTop,
      x: e.clientX,
      y: e.clientY,
      stroke,
      next: { ...mask, strokes: [...mask.strokes, stroke] },
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    move(e);
  }
  function finish(e) {
    const d = active.current;
    if (d?.id !== e.pointerId) return;
    active.current = null;
    if (d.pan) return;
    if (e.type === "pointercancel" || d.full) {
      draw(mask);
      return;
    }
    apply(d.next);
  }
  const n = mask.strokes.length;
  return (
    <div className="head-eraser">
      <div className="puppet-tools">
        {["擦除", "补回", "平移"].map((v) => (
          <button
            key={v}
            disabled={v === "平移" && zoom === 1}
            aria-pressed={mode === v}
            onClick={() => select(v)}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="head-mask-view" ref={viewport}>
        <div style={{ width: zoom * 100 + "%", position: "relative" }}>
          <canvas
            width="400"
            height="400"
            ref={canvas}
            aria-label="头像擦除画布"
            style={{ cursor: mode === "平移" ? "grab" : "crosshair" }}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
            onPointerLeave={() => (cursor.current.style.display = "none")}
          />
          <i
            ref={cursor}
            style={{ width: size / 4 + "%", borderColor: mode === "补回" ? "#aafa86" : "#fff" }}
          />
        </div>
      </div>
      <div className="puppet-tools">
        {[1, 2, 3].map((v) => (
          <button
            key={v}
            aria-pressed={v === zoom}
            onClick={() => {
              const view = viewport.current;
              const ratio = v / zoom;
              const x = (view.scrollLeft + view.clientWidth / 2) * ratio,
                y = (view.scrollTop + view.clientHeight / 2) * ratio;
              magnify(v);
              if (v === 1 && mode === "平移") select("擦除");
              requestAnimationFrame(() =>
                view.scrollTo(x - view.clientWidth / 2, y - view.clientHeight / 2),
              );
            }}
          >
            {v}×
          </button>
        ))}
        <button aria-pressed={ghost} onClick={() => show(!ghost)}>
          参考
        </button>
      </div>
      <label className="puppet-range">
        笔刷
        <input
          aria-label="头像笔刷大小"
          type="range"
          min="2"
          max="120"
          value={size}
          onChange={(e) => resize(+e.target.value)}
        />
        {size}
      </label>
      <label className="puppet-range">
        柔边
        <input
          aria-label="头像擦除柔边"
          type="range"
          min="0"
          max="10"
          step=".5"
          value={mask.softness}
          onChange={(e) => apply({ ...mask, softness: +e.target.value }, redo)}
        />
        {mask.softness}
      </label>
      <div className="puppet-tools">
        <button
          disabled={!n}
          onClick={() => apply({ ...mask, strokes: mask.strokes.slice(0, -1) }, [mask, ...redo])}
        >
          撤销
        </button>
        <button
          disabled={!redo.length}
          onClick={() => apply({ ...redo[0], softness: mask.softness }, redo.slice(1))}
        >
          重做
        </button>
        <button disabled={!n} onClick={() => apply({ ...mask, strokes: [] }, [mask])}>
          重置
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <p>在上图涂抹，松手看角色效果。补回仅恢复擦掉的区域，裁切外的部分请切换「原图」。</p>
    </div>
  );
}
