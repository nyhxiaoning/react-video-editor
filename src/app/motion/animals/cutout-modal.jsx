"use client";
import { useEffect, useRef, useState } from "react";
import { RiCloseLine, RiImageAddLine, RiMagicLine, RiScissorsCutLine } from "@remixicon/react";

export default function CutoutModal({ open, currentPartName, onClose, onApplyPart }) {
  const fileRef = useRef(null);
  const photoCanvasRef = useRef(null);
  const maskCanvasRef = useRef(null);
  const previewCanvasRef = useRef(null);

  const [imgObj, setImgObj] = useState(null);
  const [mode, setMode] = useState("brush"); // "brush" | "lasso" | "magic" | "ellipse" | "rect"
  const [brushSize, setBrushSize] = useState(34);
  const [tolerance, setTolerance] = useState(32);
  const [eraseMode, setEraseMode] = useState(false);
  const [feather, setFeather] = useState(8);
  const [partName, setPartName] = useState("照片部位");
  const [pivotRatio, setPivotRatio] = useState({ x: 0.5, y: 0.5 });
  const [hasMask, setHasMask] = useState(false);
  const [error, setError] = useState("");
  const dragState = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function handleFile(f) {
    if (!f) return;
    setError("");
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(f.type) || f.size > 16 * 1024 * 1024) {
        throw new Error("请选择 16 MB 以内的 JPG、PNG 或 WebP 图片");
      }
      const bmp = await createImageBitmap(f);
      const scale = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
      const w = Math.max(48, Math.round(bmp.width * scale));
      const h = Math.max(48, Math.round(bmp.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
      bmp.close();

      const mask = document.createElement("canvas");
      mask.width = w;
      mask.height = h;
      maskCanvasRef.current = mask;

      setImgObj({ canvas, w, h, title: f.name.replace(/\.[^.]+$/, "").slice(0, 14) });
      setPartName(f.name.replace(/\.[^.]+$/, "").slice(0, 10) || "照片部位");
      setPivotRatio({ x: 0.5, y: 0.5 });
      setHasMask(false);
    } catch (err) {
      setError(err.message || "无法读取图片");
    }
  }

  function redrawSource() {
    const view = photoCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!view || !imgObj || !mask) return;
    view.width = imgObj.w;
    view.height = imgObj.h;
    const ctx = view.getContext("2d");
    ctx.clearRect(0, 0, imgObj.w, imgObj.h);
    ctx.drawImage(imgObj.canvas, 0, 0);

    const overlay = document.createElement("canvas");
    overlay.width = imgObj.w;
    overlay.height = imgObj.h;
    const octx = overlay.getContext("2d");
    octx.fillStyle = "rgba(8, 12, 18, 0.62)";
    octx.fillRect(0, 0, imgObj.w, imgObj.h);
    octx.globalCompositeOperation = "destination-out";
    octx.drawImage(mask, 0, 0);
    ctx.drawImage(overlay, 0, 0);

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.drawImage(mask, 0, 0);
    ctx.restore();
  }

  function computeExtractedCanvas() {
    const mask = maskCanvasRef.current;
    if (!imgObj || !mask) return null;
    const { w, h } = imgObj;
    const mctx = mask.getContext("2d", { willReadFrequently: true });
    const data = mctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 16) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return null;

    const pad = Math.ceil(feather) + 4;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const octx = out.getContext("2d");

    const softMask = document.createElement("canvas");
    softMask.width = sw;
    softMask.height = sh;
    const smctx = softMask.getContext("2d");
    if (feather > 0) smctx.filter = `blur(${feather}px)`;
    smctx.drawImage(mask, sx, sy, sw, sh, 0, 0, sw, sh);
    smctx.filter = "none";

    octx.drawImage(imgObj.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    octx.globalCompositeOperation = "destination-in";
    octx.drawImage(softMask, 0, 0);
    return out;
  }

  function refreshPreview() {
    redrawSource();
    const pv = previewCanvasRef.current;
    if (!pv) return;
    const extracted = computeExtractedCanvas();
    const pctx = pv.getContext("2d");
    pctx.clearRect(0, 0, pv.width, pv.height);
    if (!extracted) {
      setHasMask(false);
      return;
    }
    setHasMask(true);
    const scale = Math.min((pv.width - 24) / extracted.width, (pv.height - 24) / extracted.height);
    const dw = extracted.width * scale;
    const dh = extracted.height * scale;
    const dx = (pv.width - dw) / 2;
    const dy = (pv.height - dh) / 2;
    pctx.drawImage(extracted, dx, dy, dw, dh);

    const px = dx + dw * pivotRatio.x;
    const py = dy + dh * pivotRatio.y;
    pctx.save();
    pctx.strokeStyle = "#c5ed94";
    pctx.lineWidth = 2;
    pctx.beginPath();
    pctx.arc(px, py, 8, 0, Math.PI * 2);
    pctx.moveTo(px - 14, py);
    pctx.lineTo(px + 14, py);
    pctx.moveTo(px, py - 14);
    pctx.lineTo(px, py + 14);
    pctx.stroke();
    pctx.restore();
  }

  useEffect(() => {
    refreshPreview();
  }, [imgObj, feather, pivotRatio]);

  function toCanvasPoint(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * imgObj.w,
      y: ((e.clientY - rect.top) / rect.height) * imgObj.h,
    };
  }

  function paintMaskDot(pt) {
    const mctx = maskCanvasRef.current.getContext("2d");
    mctx.save();
    mctx.globalCompositeOperation = eraseMode ? "destination-out" : "source-over";
    mctx.fillStyle = "#8fe6ff";
    mctx.beginPath();
    mctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
    mctx.fill();
    mctx.restore();
  }

  function magicFlood(pt) {
    const { w, h, canvas } = imgObj;
    const sx = Math.max(0, Math.min(w - 1, Math.round(pt.x)));
    const sy = Math.max(0, Math.min(h - 1, Math.round(pt.y)));
    const src = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const mctx = maskCanvasRef.current.getContext("2d", { willReadFrequently: true });
    const maskImg = mctx.getImageData(0, 0, w, h);
    const md = maskImg.data;
    const baseIdx = (sy * w + sx) * 4;
    const r0 = src[baseIdx];
    const g0 = src[baseIdx + 1];
    const b0 = src[baseIdx + 2];
    const tolSq = tolerance * tolerance * 3;
    const visited = new Uint8Array(w * h);
    const stack = [sx + sy * w];
    visited[sx + sy * w] = 1;

    while (stack.length > 0) {
      const idx = stack.pop();
      const px = idx * 4;
      const dr = src[px] - r0;
      const dg = src[px + 1] - g0;
      const db = src[px + 2] - b0;
      if (dr * dr + dg * dg + db * db > tolSq) continue;

      if (eraseMode) {
        md[px + 3] = 0;
      } else {
        md[px] = 143;
        md[px + 1] = 230;
        md[px + 2] = 255;
        md[px + 3] = 255;
      }
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0 && !visited[idx - 1]) { visited[idx - 1] = 1; stack.push(idx - 1); }
      if (x + 1 < w && !visited[idx + 1]) { visited[idx + 1] = 1; stack.push(idx + 1); }
      if (y > 0 && !visited[idx - w]) { visited[idx - w] = 1; stack.push(idx - w); }
      if (y + 1 < h && !visited[idx + w]) { visited[idx + w] = 1; stack.push(idx + w); }
    }
    mctx.putImageData(maskImg, 0, 0);
    refreshPreview();
  }

  function invertMask() {
    if (!imgObj || !maskCanvasRef.current) return;
    const { w, h } = imgObj;
    const mctx = maskCanvasRef.current.getContext("2d", { willReadFrequently: true });
    const img = mctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const on = d[i + 3] < 128;
      d[i] = 143;
      d[i + 1] = 230;
      d[i + 2] = 255;
      d[i + 3] = on ? 255 : 0;
    }
    mctx.putImageData(img, 0, 0);
    refreshPreview();
  }

  function onPointerDown(e) {
    if (!imgObj || e.button !== 0) return;
    const pt = toCanvasPoint(e);
    if (mode === "magic") {
      magicFlood(pt);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (mode === "brush") {
      dragState.current = { pt };
      paintMaskDot(pt);
      refreshPreview();
    } else if (mode === "lasso") {
      const snap = maskCanvasRef.current.getContext("2d").getImageData(0, 0, imgObj.w, imgObj.h);
      dragState.current = { points: [pt], snap };
    } else {
      const snap = maskCanvasRef.current.getContext("2d").getImageData(0, 0, imgObj.w, imgObj.h);
      dragState.current = { start: pt, snap };
    }
  }

  function onPointerMove(e) {
    if (!dragState.current || !imgObj) return;
    const pt = toCanvasPoint(e);
    if (mode === "brush") {
      const prev = dragState.current.pt;
      const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
      const steps = Math.max(1, Math.ceil(dist / Math.max(2, brushSize * 0.25)));
      for (let i = 1; i <= steps; i++) {
        paintMaskDot({
          x: prev.x + ((pt.x - prev.x) * i) / steps,
          y: prev.y + ((pt.y - prev.y) * i) / steps,
        });
      }
      dragState.current.pt = pt;
      refreshPreview();
    } else if (mode === "lasso") {
      dragState.current.points.push(pt);
      const { points, snap } = dragState.current;
      const mctx = maskCanvasRef.current.getContext("2d");
      mctx.putImageData(snap, 0, 0);
      mctx.save();
      mctx.globalCompositeOperation = eraseMode ? "destination-out" : "source-over";
      mctx.fillStyle = "#8fe6ff";
      mctx.beginPath();
      points.forEach((p, idx) => (idx === 0 ? mctx.moveTo(p.x, p.y) : mctx.lineTo(p.x, p.y)));
      mctx.closePath();
      mctx.fill();
      mctx.restore();
      refreshPreview();
    } else {
      const { start, snap } = dragState.current;
      const mctx = maskCanvasRef.current.getContext("2d");
      mctx.putImageData(snap, 0, 0);
      mctx.save();
      mctx.globalCompositeOperation = eraseMode ? "destination-out" : "source-over";
      mctx.fillStyle = "#8fe6ff";
      const x = Math.min(start.x, pt.x);
      const y = Math.min(start.y, pt.y);
      const w = Math.abs(pt.x - start.x);
      const h = Math.abs(pt.y - start.y);
      mctx.beginPath();
      if (mode === "ellipse") mctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      else mctx.rect(x, y, w, h);
      mctx.fill();
      mctx.restore();
      refreshPreview();
    }
  }

  function onPointerUp() {
    dragState.current = null;
  }

  function commit(action) {
    const extracted = computeExtractedCanvas();
    if (!extracted) return;
    onApplyPart({
      action,
      name: partName.trim() || "照片部位",
      canvas: extracted,
      pivotRatio,
    });
    onClose();
  }

  if (!open) return null;

  return (
    <div
      className="ms-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="真实照片抠图与部位贴图"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ms-modal ms-image" style={{ maxWidth: 1020 }}>
        <header className="ms-modal-head">
          <div className="ms-modal-title">
            <RiScissorsCutLine />
            <div>
              <strong>真实照片智能抠图与部位拆解</strong>
              <small>支持魔棒去背、自由套索、画笔涂抹与框选 · 自动边缘羽化与轴心定位</small>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            hidden
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              handleFile(e.target.files[0]);
              e.target.value = "";
            }}
          />
          {imgObj && (
            <div className="ms-actions">
              <button onClick={() => fileRef.current.click()}>更换照片</button>
            </div>
          )}
          <button className="ms-icon" aria-label="关闭" onClick={onClose}>
            <RiCloseLine />
          </button>
        </header>

        <div className="ms-modal-body" style={{ display: "grid", gap: 14 }}>
          {!imgObj ? (
            <button className="ms-drop" onClick={() => fileRef.current.click()}>
              <RiImageAddLine />
              <strong>点击上传真实动物照片或皮毛素材</strong>
              <small>支持 JPG / PNG / WebP · 上传后可使用魔棒、套索或画笔精准抠图</small>
            </button>
          ) : (
            <>
              <div className="ms-actions" style={{ flexWrap: "wrap", gap: 8 }}>
                {[
                  ["brush", "画笔涂抹"],
                  ["lasso", "自由套索"],
                  ["magic", "魔棒选区"],
                  ["ellipse", "椭圆框选"],
                  ["rect", "矩形框选"],
                ].map(([k, label]) => (
                  <button
                    key={k}
                    data-active={mode === k}
                    onClick={() => setMode(k)}
                  >
                    {k === "magic" && <RiMagicLine />}
                    {label}
                  </button>
                ))}
                <button data-active={eraseMode} onClick={() => setEraseMode((v) => !v)}>
                  {eraseMode ? "模式：擦除/去背" : "模式：保留选区"}
                </button>
                {mode === "brush" && (
                  <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                    笔刷 {brushSize}px
                    <input
                      type="range"
                      min="8"
                      max="90"
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                    />
                  </label>
                )}
                {mode === "magic" && (
                  <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                    容差 {tolerance}
                    <input
                      type="range"
                      min="6"
                      max="90"
                      value={tolerance}
                      onChange={(e) => setTolerance(Number(e.target.value))}
                    />
                  </label>
                )}
                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                  羽化 {feather}px
                  <input
                    type="range"
                    min="0"
                    max="24"
                    value={feather}
                    onChange={(e) => setFeather(Number(e.target.value))}
                  />
                </label>
                <button onClick={invertMask}>反选区域</button>
                <button
                  onClick={() => {
                    const mctx = maskCanvasRef.current.getContext("2d");
                    mctx.fillStyle = "#8fe6ff";
                    mctx.fillRect(0, 0, imgObj.w, imgObj.h);
                    refreshPreview();
                  }}
                >
                  全选
                </button>
                <button
                  onClick={() => {
                    maskCanvasRef.current.getContext("2d").clearRect(0, 0, imgObj.w, imgObj.h);
                    refreshPreview();
                  }}
                >
                  清空
                </button>
              </div>

              <div className="ra-cutout-grid">
                <div>
                  <h3>1. 涂抹、套索或魔棒点击选取部位（可点纯色背景后点「反选区域」）</h3>
                  <div className="ra-cutout-box">
                    <canvas
                      ref={photoCanvasRef}
                      onPointerDown={onPointerDown}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      onPointerCancel={onPointerUp}
                    />
                  </div>
                </div>
                <div>
                  <h3>2. 抠图结果 · 点击画面设置关节轴心（绿十字）</h3>
                  <div className="ra-cutout-box ra-checker">
                    <canvas
                      ref={previewCanvasRef}
                      width={360}
                      height={300}
                      onClick={(e) => {
                        const extracted = computeExtractedCanvas();
                        if (!extracted) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const cx = ((e.clientX - rect.left) / rect.width) * 360;
                        const cy = ((e.clientY - rect.top) / rect.height) * 300;
                        const scale = Math.min(336 / extracted.width, 276 / extracted.height);
                        const dw = extracted.width * scale;
                        const dh = extracted.height * scale;
                        const dx = (360 - dw) / 2;
                        const dy = (300 - dh) / 2;
                        setPivotRatio({
                          x: Math.max(0, Math.min(1, (cx - dx) / dw)),
                          y: Math.max(0, Math.min(1, (cy - dy) / dh)),
                        });
                      }}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>

        {imgObj && (
          <footer className="ms-modal-head ms-actions" style={{ flexWrap: "wrap", gap: 8 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
              部位名称
              <input
                type="text"
                maxLength={16}
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                style={{
                  background: "#16191b",
                  border: "1px solid #3d4346",
                  color: "#fff",
                  padding: "5px 8px",
                  borderRadius: 5,
                }}
              />
            </label>
            <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button disabled={!hasMask} onClick={() => commit("texture")}>
                设为「{currentPartName || "当前部位"}」贴图
              </button>
              <button disabled={!hasMask} onClick={() => commit("replace")}>
                替换「{currentPartName || "当前部位"}」像素
              </button>
              <button className="ms-ai-btn" disabled={!hasMask} onClick={() => commit("add")}>
                ＋ 作为新可动部位插入
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
