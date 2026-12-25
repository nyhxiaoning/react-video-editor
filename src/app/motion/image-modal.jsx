"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RiCloseLine, RiImageLine } from "@remixicon/react";
import { imageParts, cleanRegions } from "../../../motion/image-model.mjs";
import { partStyle } from "../../../motion/part-art.mjs";
import { normalize } from "../../../motion/schema.mjs";
import { Field } from "./field";
import { createPreview } from "./preview.mjs";
import { readReference, buildModel } from "./image-processing.mjs";

function Preview({ doc }) {
  const viewport = useRef(null);
  const player = useRef(null);
  const [playing, setPlaying] = useState(true);
  useLayoutEffect(() => {
    const box = viewport.current;
    const resize = () => {
      box.firstChild.style.transform = "scale(" + box.clientWidth / 1280 + ")";
    };
    const observer = new ResizeObserver(resize);
    observer.observe(box);
    resize();
    const nodes = new Map([...box.querySelectorAll("[data-part]")].map((n) => [n.dataset.part, n]));
    let frame;
    const timeline = createPreview(normalize(doc), nodes, undefined, () => {
      frame = requestAnimationFrame(() => {
        timeline.seek(0);
        timeline.play();
      });
    });
    player.current = timeline;
    if (playing) timeline.play();
    else timeline.seek(2400);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      timeline.dispose();
    };
  }, [doc]);
  return (
    <div>
      <div className="ms-image-view" ref={viewport}>
        <div
          className="ms-stage"
          style={{ width: 1280, height: 720, background: doc.canvas.background }}
        >
          {doc.layers.map((l) => (
            <div
              key={l.id}
              className="ms-object"
              data-part={l.id}
              style={{
                left: l.x,
                top: l.y,
                width: l.width,
                height: l.height,
                borderRadius: l.type === "circle" ? "50%" : 0,
                fontSize: l.fontSize,
                backgroundColor:l.fill,
                color: l.color,
                ...partStyle(l),
              }}
            >
              {l.text}
            </div>
          ))}
        </div>
      </div>
      <div className="ms-actions">
        <button
          onClick={() => {
            if (playing) player.current.pause();
            else player.current.play();
            setPlaying(!playing);
          }}
        >
          {playing ? "暂停预览" : "播放预览"}
        </button>
        <small>
          {doc.layers.length} 个图层 · {doc.animations.length} 条动效
        </small>
      </div>
    </div>
  );
}

function Markup({ refImage, regions, onAdd, active, onSelect }) {
  const [draft, setDraft] = useState(null);
  const start = useRef(null);
  function point(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const axis = (f) => Math.min(1000, Math.max(0, Math.round(f * 1000)));
    return {
      x: axis((e.clientX - rect.left) / rect.width),
      y: axis((e.clientY - rect.top) / rect.height),
    };
  }
  function box(e) {
    const a = start.current,
      b = point(e);
    return {
      type: "Rotor",
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.abs(a.x - b.x),
      h: Math.abs(a.y - b.y),
    };
  }
  return (
    <div className="ms-image-reference">
      <div
        className="ms-markup"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          start.current = point(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (start.current) setDraft(box(e));
        }}
        onPointerCancel={() => {
          start.current = null;
          setDraft(null);
        }}
        onPointerUp={(e) => {
          if (!start.current) return;
          const region = cleanRegions([box(e)])[0];
          if (region) onAdd(region);
          else {
            const p = point(e);
            const index = regions.findIndex(
              (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
            );
            if (index >= 0) onSelect(index);
          }
          start.current = null;
          setDraft(null);
        }}
      >
        <img draggable={false} src={refImage.original} alt="参考图，拖动框选运动区域" />
        {(draft ? [...regions, draft] : regions).map((r, i) => (
          <span
            key={i}
            data-active={i === active || r === draft}
            style={{
              left: r.x / 10 + "%",
              top: r.y / 10 + "%",
              width: r.w / 10 + "%",
              height: r.h / 10 + "%",
            }}
          >
            <b>{i + 1}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function ImageModal({ file, onClose, onApply, onConfig, configOpen }) {
  const input = useRef(null);
  const [photo, setPhoto] = useState(null),
    [regions, setRegions] = useState([]),
    [active, setActive] = useState(0);
  const [showBody, setShowBody] = useState(true),
    [doc, setDoc] = useState(null);
  const [models, setModels] = useState([]),
    [model, setModel] = useState(0),
    [hint, setHint] = useState("");
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const request = useRef(null);
  const serial = useRef(0);
  async function openImage(f) {
    if (!f) return;
    const token = ++serial.current;
    request.current?.abort();
    request.current = null;
    setError("");
    setBusy("正在提取轮廓…");
    try {
      const ref = await readReference(f);
      if (token !== serial.current) return;
      setPhoto(ref);
      setRegions(ref.regions);
      setActive(0);
      setShowBody(true);
    } catch (e) {
      if (token === serial.current) setError(e.message);
    } finally {
      if (token === serial.current) setBusy("");
    }
  }
  useEffect(() => {
    if (configOpen) return;
    fetch("/api/ai-configs?serviceType=text")
      .then((r) => r.json())
      .then((data) => {
        setModel(0);
        setModels(
          (data.configs || [])
            .filter((c) => c.isActive)
            .flatMap((c) =>
              c.models.map((m) => ({ configId: c.id, model: m, name: c.name + " · " + m })),
            ),
        );
      })
      .catch(() => {});
  }, [configOpen]);
  useEffect(() => {
    if (file) openImage(file);
    const key = (e) => {
      if (e.key === "Escape" && document.querySelectorAll(".ms-modal-backdrop").length === 1)
        onClose();
    };
    window.addEventListener("keydown", key);
    return () => {
      serial.current++;
      request.current?.abort();
      window.removeEventListener("keydown", key);
    };
  }, [file]);
  useLayoutEffect(() => {
    setDoc(null);
    if (!photo) return;
    const timer = setTimeout(() => {
      try {
        setDoc(buildModel(photo, regions, showBody));
      } catch (e) {
        setError(e.message);
      }
    }, 90);
    return () => clearTimeout(timer);
  }, [photo, regions, showBody]);

  async function recognize() {
    const controller = new AbortController();
    const token = ++serial.current;
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 180000);
    setError("");
    setBusy("正在识别部件…");
    try {
      const res = await fetch("/api/motion/recognize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ ...models[model], image: photo.original, hint }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (token !== serial.current) return;
      setRegions(data.regions);
      setActive(0);
    } catch (e) {
      if (token === serial.current)
        setError(controller.signal.aborted ? "识图已取消或超时" : e.message);
    } finally {
      clearTimeout(timer);
      if (token === serial.current) {
        request.current = null;
        setBusy("");
      }
    }
  }
  const item = regions[active];
  function patch(values) {
    setRegions(regions.map((r, i) => (i === active ? { ...r, ...values } : r)));
  }
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="图片转模型"
      className="ms-modal-backdrop"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        openImage(e.dataTransfer.files[0]);
      }}
    >
      <section className="ms-modal ms-image">
        <header className="ms-modal-head">
          <div className="ms-modal-title">
            <RiImageLine />
            <div>
              <strong>图片转模型</strong>
              <small>本地提取轮廓 · 分离运动部件 · 生成可编辑动画</small>
            </div>
          </div>
          <input
            hidden
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              openImage(e.target.files[0]);
              e.target.value = "";
            }}
          />
          {photo && (
            <div className="ms-actions">
              <button onClick={() => input.current.click()}>更换图片</button>
            </div>
          )}
          <button className="ms-icon" aria-label="关闭图片转模型" onClick={onClose}>
            <RiCloseLine />
          </button>
        </header>
        <div
          className="ms-modal-body"
          style={photo ? { minHeight: "min(548px, 55vh)", alignContent: "start" } : undefined}
        >
          {!photo ? (
            <button className="ms-drop" onClick={() => input.current.click()}>
              <RiImageLine />
              <strong>点击选择图片，或拖放到这里</strong>
              <small>JPG、PNG、WebP · 最大 16 MB</small>
              <span>建议使用背景简洁、零件清楚的正视图或侧视图</span>
            </button>
          ) : (
            <>
              <div className="ms-image-pair">
                <div>
                  <h3>原图 · 拖动框选可动部件</h3>
                  <Markup
                    refImage={photo}
                    regions={regions}
                    active={active}
                    onSelect={setActive}
                    onAdd={(r) => {
                      if (regions.length >= 16) {
                        setError("最多支持 16 个选区");
                        return;
                      }
                      setError("");
                      setActive(regions.length);
                      setRegions([...regions, r]);
                    }}
                  />
                </div>
                <div>
                  <h3>动图预览 · {photo.title}</h3>
                  {doc ? (
                    <Preview doc={doc} />
                  ) : (
                    <div className="ms-image-view" style={{ marginBottom: 40 }} />
                  )}
                </div>
              </div>
              <div className="ms-image-row ms-actions">
                {regions.map((r, i) => (
                  <button key={i} data-active={i === active} onClick={() => setActive(i)}>
                    {i + 1} · {imageParts.find((p) => p.type === r.type).name}
                  </button>
                ))}
                {!regions.length && (
                  <span>已提取主体轮廓。请在原图框选一个区域，或使用 AI 识别运动部件。</span>
                )}
                {regions.length > 0 && (
                  <button
                    onClick={() => {
                      setRegions([]);
                      setActive(0);
                      setError("");
                    }}
                  >
                    清空选区
                  </button>
                )}
                <button
                  onClick={() => {
                    setRegions(photo.regions);
                    setActive(0);
                    setError("");
                  }}
                >
                  恢复本地检测
                </button>
              </div>
              {item && (
                <div className="ms-image-row ms-actions">
                  <label className="ms-field">
                    运动方式或替换模组
                    <select
                      value={item.type}
                      onChange={(e) => patch({ type: e.target.value, angle: 0, reverse: false })}
                    >
                      {imageParts.map((m) => (
                        <option key={m.type} value={m.type}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="ms-field">
                    安装方向
                    <select
                      value={item.angle}
                      onChange={(e) => patch({ angle: Number(e.target.value) })}
                    >
                      {[...new Set([0, 90, 180, 270, item.angle])].map((a) => (
                        <option key={a} value={a}>
                          {a}°
                        </option>
                      ))}
                    </select>
                  </label>
                  {[
                    "Rotor",
                    "Slide",
                    "Lift",
                    "RoadWheel",
                    "MotorWheel",
                    "GearModule",
                    "DualGearMeshModule",
                    "TurbineModule",
                  ].includes(item.type) && (
                    <label>
                      <input
                        type="checkbox"
                        checked={item.reverse}
                        onChange={(e) => patch({ reverse: e.target.checked })}
                      />{" "}
                      反向
                    </label>
                  )}
                  <button
                    onClick={() => {
                      setRegions(regions.filter((_, i) => i !== active));
                      setActive(Math.max(0, active - 1));
                    }}
                  >
                    移除选区
                  </button>
                </div>
              )}
              {item && (
                <details className="ms-recognize">
                  <summary>微调选区 · 像素</summary>
                  <div className="ms-region-fields">
                    {Object.entries({ x: "左边距", y: "上边距", w: "宽度", h: "高度" }).map(
                      ([key, label]) => {
                        const full = key === "x" || key === "w" ? photo.width : photo.height;
                        return (
                          <Field
                            key={key}
                            label={label}
                            value={+((item[key] * full) / 1000).toFixed(1)}
                            type="number"
                            onCommit={(v) => {
                              const next = { ...item, [key]: (v * 1000) / full };
                              if (
                                !Number.isFinite(v) ||
                                next.x < 0 ||
                                next.y < 0 ||
                                next.w < 1 ||
                                next.h < 1 ||
                                next.x + next.w > 1000 ||
                                next.y + next.h > 1000
                              )
                                return false;
                              patch(next);
                              return true;
                            }}
                          />
                        );
                      },
                    )}
                  </div>
                </details>
              )}
              <details className="ms-recognize">
                <summary>AI 识别部件 · 可选</summary>
                <small>
                  点击识别会把压缩后的参考图发给所选模型，并用识别结果替换当前选区。请选用支持图片输入的模型。
                </small>
                <div className="ms-actions ms-image-row">
                  {models.length ? (
                    <>
                      <label className="ms-field">
                        模型
                        <select value={model} onChange={(e) => setModel(+e.target.value)}>
                          {models.map((m, i) => (
                            <option key={i} value={i}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="ms-field">
                        补充说明
                        <input
                          maxLength={400}
                          value={hint}
                          onChange={(e) => setHint(e.target.value)}
                          placeholder="例如，识别左右两个齿轮"
                        />
                      </label>
                      <button disabled={!!busy} onClick={recognize}>
                        AI 识别
                      </button>
                    </>
                  ) : (
                    <button onClick={onConfig}>打开 AI 配置</button>
                  )}
                </div>
              </details>
            </>
          )}
          {busy && (
            <div className="ms-actions" role="status">
              {busy}
              {request.current && <button onClick={() => request.current.abort()}>取消</button>}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        {photo && (
          <footer className="ms-modal-head ms-actions">
            <label>
              <input
                disabled={!regions.length}
                type="checkbox"
                checked={showBody || !regions.length}
                onChange={(e) => setShowBody(e.target.checked)}
              />{" "}
              保留主体轮廓和材质
            </label>
            <small>单图仅模拟可见结构，载入后可继续调整轴心与关键帧。</small>
            <button
              className="ms-ai-btn"
              disabled={!doc || !!busy}
              onClick={() => onApply(doc, photo.title)}
            >
              载入工作台
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
