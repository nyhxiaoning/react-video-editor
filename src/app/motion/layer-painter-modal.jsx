"use client";
import { useEffect, useRef, useState } from "react";
import {
  RiArrowGoBackLine,
  RiBrushLine,
  RiCloseLine,
  RiImageAddLine,
  RiRestartLine,
} from "@remixicon/react";
import { partImage } from "../../../motion/part-art.mjs";
import { BRUSH_TYPES, drawBrushSegment, sampleCanvasColor } from "./animals/brush-engine.mjs";
import { TEXTURE_PRESETS, compositePartCanvas } from "./animals/realistic-textures.mjs";

export default function LayerPainterModal({ layer, onClose, onApply }) {
  const canvasRef = useRef(null);
  const baseRef = useRef(null);
  const paintRef = useRef(null);
  const texImgRef = useRef(null);
  const texFileRef = useRef(null);
  const undoRef = useRef([]);
  const dragRef = useRef(null);

  const w = Math.max(64, Math.min(800, Math.round(layer.width || 320)));
  const h = Math.max(64, Math.min(800, Math.round(layer.height || 320)));

  const [mode, setMode] = useState("paint"); // "paint" | "pivot"
  const [mirrorX, setMirrorX] = useState(false);
  const [pivot, setPivot] = useState({
    x: layer.pivotX ?? w / 2,
    y: layer.pivotY ?? h / 2,
  });
  const [brush, setBrush] = useState({
    type: "fur",
    size: 20,
    opacity: 0.8,
    softness: 0.7,
    furLength: 1.15,
    color: layer.fill && /^#[0-9a-f]{6}$/i.test(layer.fill) ? layer.fill : "#d9b98c",
  });
  const [texture, setTexture] = useState({
    preset: "none",
    opacity: 0.65,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    blendMode: "overlay",
    preserveShading: true,
  });
  const [grading, setGrading] = useState({
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hue: 0,
    rimLight: 0,
    rimColor: "#a8d4ff",
  });
  const [flipH, setFlipH] = useState(false);
  const [undoCount, setUndoCount] = useState(0);

  function renderView() {
    const view = canvasRef.current;
    if (!view || !baseRef.current || !paintRef.current) return;
    compositePartCanvas(view, baseRef.current, paintRef.current, texture, texImgRef.current, grading, flipH);
    const ctx = view.getContext("2d");
    // Draw pivot marker
    ctx.save();
    ctx.strokeStyle = "#c5ed94";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 7, 0, Math.PI * 2);
    ctx.moveTo(pivot.x - 13, pivot.y);
    ctx.lineTo(pivot.x + 13, pivot.y);
    ctx.moveTo(pivot.x, pivot.y - 13);
    ctx.lineTo(pivot.x, pivot.y + 13);
    ctx.stroke();
    ctx.restore();
  }

  useEffect(() => {
    const base = document.createElement("canvas");
    base.width = w;
    base.height = h;
    const paint = document.createElement("canvas");
    paint.width = w;
    paint.height = h;
    baseRef.current = base;
    paintRef.current = paint;

    const existingUrl = partImage(layer);
    if (existingUrl) {
      const img = new Image();
      img.onload = () => {
        base.getContext("2d").drawImage(img, 0, 0, w, h);
        renderView();
      };
      img.src = existingUrl;
    } else if (layer.part !== "trace" && layer.fill) {
      const bctx = base.getContext("2d");
      bctx.fillStyle = layer.fill;
      if (layer.type === "circle") {
        bctx.beginPath();
        bctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        bctx.fill();
      } else if (layer.type === "rect" && layer.id && !layer.id.startsWith("绘制图层")) {
        bctx.fillRect(0, 0, w, h);
      }
      renderView();
    } else {
      renderView();
    }

    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    renderView();
  }, [texture, pivot, grading, flipH]);

  function toPt(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * w,
      y: ((e.clientY - rect.top) / rect.height) * h,
    };
  }

  function onDown(e) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toPt(e);
    if (mode === "pivot") {
      setPivot({ x: Math.round(pt.x), y: Math.round(pt.y) });
      dragRef.current = { kind: "pivot" };
      return;
    }
    if (brush.type === "eyedropper") {
      const picked = sampleCanvasColor(canvasRef.current, pt.x, pt.y);
      if (picked) setBrush((b) => ({ ...b, color: picked, type: "fur" }));
      return;
    }
    const snap = paintRef.current.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h);
    undoRef.current = [...undoRef.current.slice(-19), snap];
    setUndoCount(undoRef.current.length);
    drawBrushSegment(paintRef.current, pt, pt, brush, mirrorX, canvasRef.current);
    renderView();
    dragRef.current = { kind: "paint", last: pt };
  }

  function onMove(e) {
    if (!dragRef.current) return;
    const pt = toPt(e);
    if (dragRef.current.kind === "pivot") {
      setPivot({ x: Math.round(pt.x), y: Math.round(pt.y) });
      return;
    }
    drawBrushSegment(paintRef.current, dragRef.current.last, pt, brush, mirrorX, canvasRef.current);
    dragRef.current.last = pt;
    renderView();
  }

  function onUp() {
    dragRef.current = null;
  }

  function undo() {
    if (!undoRef.current.length) return;
    const prev = undoRef.current.pop();
    setUndoCount(undoRef.current.length);
    paintRef.current.getContext("2d", { willReadFrequently: true }).putImageData(prev, 0, 0);
    renderView();
  }

  async function uploadTexture(file) {
    if (!file) return;
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) return;
    const c = document.createElement("canvas");
    const scale = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
    c.width = Math.max(32, Math.round(bmp.width * scale));
    c.height = Math.max(32, Math.round(bmp.height * scale));
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    texImgRef.current = c;
    setTexture((t) => ({ ...t, preset: "none", opacity: 0.78 }));
  }

  function save() {
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    compositePartCanvas(out, baseRef.current, paintRef.current, texture, texImgRef.current, grading, flipH);
    let bitmap = out.toDataURL("image/webp", 0.92);
    if (!bitmap.startsWith("data:image/webp")) bitmap = out.toDataURL("image/png");
    const px = Math.round((pivot.x / w) * (layer.width || w) * 10) / 10;
    const py = Math.round((pivot.y / h) * (layer.height || h) * 10) / 10;
    onApply({ part: "trace", bitmap, pivotX: px, pivotY: py });
  }

  return (
    <div
      className="ms-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="图层绘制与贴图编辑器"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ms-modal ms-image" style={{ maxWidth: 960 }}>
        <header className="ms-modal-head">
          <div className="ms-modal-title">
            <RiBrushLine />
            <div>
              <strong>图层绘制与贴图工坊 · {layer.id}</strong>
              <small>写实毛发/羽毛笔刷 · 纹理贴图映射 · 关节旋转轴心设置</small>
            </div>
          </div>
          <div className="ms-actions">
            <button data-active={mode === "paint"} onClick={() => setMode("paint")}>
              画笔绘制
            </button>
            <button data-active={mode === "pivot"} onClick={() => setMode("pivot")}>
              设置旋转轴心
            </button>
            <button onClick={undo} disabled={!undoCount}>
              <RiArrowGoBackLine />
              撤销
            </button>
          </div>
          <button className="ms-icon" aria-label="关闭" onClick={onClose}>
            <RiCloseLine />
          </button>
        </header>

        <div className="ms-modal-body" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.35fr) 300px", gap: 16 }}>
          <div
            style={{
              background: "#121518",
              border: "1px solid #32373b",
              borderRadius: 10,
              display: "grid",
              placeItems: "center",
              padding: 12,
              minHeight: 360,
            }}
          >
            <canvas
              ref={canvasRef}
              width={w}
              height={h}
              style={{
                maxWidth: "100%",
                maxHeight: 440,
                cursor: mode === "pivot" ? "move" : "crosshair",
                touchAction: "none",
                backgroundImage:
                  "linear-gradient(45deg, #1b1f24 25%, transparent 25%), linear-gradient(-45deg, #1b1f24 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1f24 75%), linear-gradient(-45deg, transparent 75%, #1b1f24 75%)",
                backgroundSize: "18px 18px",
                backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0",
                borderRadius: 6,
              }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            />
          </div>

          <div style={{ display: "grid", gap: 12, alignContent: "start", maxHeight: 460, overflow: "auto" }}>
            <div className="ms-group">
              <h3>写实笔刷</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 5 }}>
                {BRUSH_TYPES.map((b) => (
                  <button
                    key={b.id}
                    className="ms-ai-fetch-btn"
                    style={
                      brush.type === b.id
                        ? { borderColor: "#c5ed94", background: "#35402e", color: "#c5ed94" }
                        : undefined
                    }
                    onClick={() => {
                      setBrush((p) => ({ ...p, type: b.id }));
                      setMode("paint");
                    }}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
                <input
                  type="color"
                  value={brush.color}
                  onChange={(e) => setBrush((b) => ({ ...b, color: e.target.value }))}
                />
                <label style={{ flex: 1, fontSize: 12 }}>
                  大小 {brush.size}px
                  <input
                    type="range"
                    min="2"
                    max="80"
                    value={brush.size}
                    onChange={(e) => setBrush((b) => ({ ...b, size: Number(e.target.value) }))}
                    style={{ width: "100%" }}
                  />
                </label>
              </div>
              <label style={{ fontSize: 12, display: "block", marginTop: 6 }}>
                不透明度 {Math.round(brush.opacity * 100)}%
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={brush.opacity}
                  onChange={(e) => setBrush((b) => ({ ...b, opacity: Number(e.target.value) }))}
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, marginTop: 6 }}>
                <input type="checkbox" checked={mirrorX} onChange={(e) => setMirrorX(e.target.checked)} />
                镜像对称绘制
              </label>
            </div>

            <div className="ms-group">
              <h3>贴图与照片材质</h3>
              <select
                value={texture.preset}
                onChange={(e) => {
                  texImgRef.current = null;
                  setTexture((t) => ({ ...t, preset: e.target.value }));
                }}
                style={{ width: "100%", padding: 6, background: "#17191c", color: "#fff", border: "1px solid #3c4146", borderRadius: 6 }}
              >
                {TEXTURE_PRESETS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <input
                ref={texFileRef}
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  uploadTexture(e.target.files[0]);
                  e.target.value = "";
                }}
              />
              <div className="ms-actions" style={{ marginTop: 6 }}>
                <button onClick={() => texFileRef.current.click()}>
                  <RiImageAddLine />
                  上传图片贴图
                </button>
                <button
                  onClick={() => {
                    paintRef.current.getContext("2d").clearRect(0, 0, w, h);
                    renderView();
                  }}
                >
                  <RiRestartLine />
                  清手绘
                </button>
              </div>
              <label style={{ fontSize: 12, display: "block", marginTop: 6 }}>
                贴图强度 {Math.round(texture.opacity * 100)}%
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={texture.opacity}
                  onChange={(e) => setTexture((t) => ({ ...t, opacity: Number(e.target.value) }))}
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                缩放 {texture.scale.toFixed(2)}x
                <input
                  type="range"
                  min="0.2"
                  max="3"
                  step="0.05"
                  value={texture.scale}
                  onChange={(e) => setTexture((t) => ({ ...t, scale: Number(e.target.value) }))}
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                逆光边缘辉光 {grading.rimLight}%
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={grading.rimLight}
                  onChange={(e) => setGrading((g) => ({ ...g, rimLight: Number(e.target.value) }))}
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, marginTop: 6 }}>
                <input type="checkbox" checked={flipH} onChange={(e) => setFlipH(e.target.checked)} />
                水平镜像翻转图层
              </label>
            </div>
          </div>
        </div>

        <footer className="ms-modal-head ms-actions">
          <small>当前旋转轴心：({Math.round(pivot.x)}, {Math.round(pivot.y)}) · 保存后可直接用时间轴关键帧驱动</small>
          <button className="ms-ai-btn" onClick={save}>
            应用到当前图层
          </button>
        </footer>
      </div>
    </div>
  );
}
