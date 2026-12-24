"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiDownloadLine,
  RiFileUploadLine,
  RiAddLine,
  RiPlayFill,
  RiPauseFill,
  RiSkipBackFill,
  RiStackLine,
  RiTimeLine,
  RiContrast2Fill,
  RiArrowDownSLine,
  RiSlideshow3Line,
  RiLayoutGridLine,
  RiSparkling2Line,
} from "@remixicon/react";
import demo from "../../../motion/demo.json";
import { getTemplateById, MOTION_TEMPLATES } from "../../../motion/templates/index.mjs";
import { normalize, toRemotionTSX } from "../../../motion/core.mjs";
import SourcePanel from "./source-panel";
import TemplateModal from "./template-modal";
import AIGenerateModal from "./ai-generate-modal";
import { AnimationFields, LayerFields, names, marks } from "./fields";
import { createPreview } from "./preview.mjs";
import "./studio.css";

function unique(items, prefix) {
  const ids = new Set(items.map((item) => item.id));
  let n = 1;
  while (ids.has(prefix + " " + n)) n++;
  return prefix + " " + n;
}

function download(file, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function pointerDrag(event, move, end) {
  if (event.button !== 0) return;
  event.preventDefault();
  const el = event.currentTarget;
  const { clientX, clientY, pointerId } = event;
  el.setPointerCapture(pointerId);
  const handleMove = (e) => {
    if (e.pointerId === pointerId) move(e.clientX - clientX, e.clientY - clientY);
  };
  const finish = (e) => {
    if (e.pointerId !== pointerId) return;
    el.removeEventListener("pointermove", handleMove);
    el.removeEventListener("lostpointercapture", finish);
    end();
  };
  el.addEventListener("pointermove", handleMove);
  el.addEventListener("lostpointercapture", finish);
}

const accents = ["#c5ed94", "#d1b7ed", "#ffb795", "#9ed9df"];

export default function Workspace({ runtimeSource }) {
  const [sourceOpen, setSourceOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const sliderGesture = useRef(null);
  const keepPlaying = useRef(false);
  const [doc, setDoc] = useState(demo);
  const [selection, select] = useState({ type: "layer", id: "Title" });
  const [error, setError] = useState("");
  const [ms, setMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [scale, setScale] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [filename, setFilename] = useState("Orbital studies");
  const project = useRef(doc);
  const history = useRef({ past: [], future: [] });
  const [, refreshHistory] = useState(0);
  const scene = useMemo(() => normalize(doc), [doc]);
  const { canvas, duration } = scene;
  const stageBox = useRef(null);
  const stageNodes = useRef(new Map());
  const player = useRef(null);
  const position = useRef(0);
  const upload = useRef(null);
  const layer = selection.type === "layer" && doc.layers.find((l) => l.id === selection.id);
  const animation =
    selection.type === "animation" && doc.animations.find((a) => a.id === selection.id);

  useLayoutEffect(() => {
    const box = stageBox.current;
    const measure = () =>
      setScale(Math.min(box.clientWidth / canvas.width, box.clientHeight / canvas.height));
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, [canvas.width, canvas.height]);

  useLayoutEffect(() => {
    const time = Math.min(position.current, scene.duration);
    const preview = createPreview(
      scene,
      stageNodes.current,
      (time) => {
        position.current = time;
        setMs(time);
      },
      () => {
        keepPlaying.current = false;
        setPlaying(false);
      },
    );
    player.current = preview;
    preview.seek(time);
    if (keepPlaying.current && time < scene.duration) preview.play();
    else {
      keepPlaying.current = false;
      setPlaying(false);
    }
    return () => {
      preview.dispose();
      player.current = null;
    };
  }, [scene]);

  function replace(next) {
    project.current = next;
    setDoc(next);
    setError("");
  }
  function record(before) {
    const h = history.current;
    h.past = [...h.past.slice(-79), { doc: before, filename, selection }];
    h.future = [];
    refreshHistory((n) => n + 1);
  }
  function change(recipe, base = project.current, remember = true) {
    try {
      const next = structuredClone(base);
      recipe(next);
      normalize(next);
      if (remember) record(base);
      replace(next);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }
  function travel(redo) {
    const { past, future } = history.current;
    const source = redo ? future : past;
    if (!source.length) return;
    (redo ? past : future).push({ doc: project.current, filename, selection });
    const snapshot = source.pop();
    setFilename(snapshot.filename);
    select(snapshot.selection);
    replace(snapshot.doc);
  }
  function pause() {
    keepPlaying.current = false;
    player.current?.pause();
    setPlaying(false);
  }
  function seek(t) {
    pause();
    player.current?.seek(Math.max(0, Math.min(duration, t)));
  }
  function togglePlay() {
    if (playing) pause();
    else if (duration > 0) {
      if (position.current >= duration) seek(0);
      keepPlaying.current = true;
      player.current.play();
      setPlaying(true);
    }
  }
  function updateLayer(values) {
    return change((d) =>
      Object.assign(
        d.layers.find((l) => l.id === layer.id),
        values,
      ),
    );
  }
  function updateAnimation(values) {
    const before = project.current;
    const ok = change(
      (d) =>
        Object.assign(
          d.animations.find((a) => a.id === animation.id),
          values,
        ),
      before,
      !sliderGesture.current,
    );
    if (ok && sliderGesture.current && !sliderGesture.current.recorded) {
      record(before);
      sliderGesture.current.recorded = true;
    }
    return ok;
  }
  const sliderEvents = {
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      sliderGesture.current = { recorded: false };
    },
    onLostPointerCapture: () => {
      sliderGesture.current = null;
    },
    onBlur: () => {
      sliderGesture.current = null;
    },
  };
  function seekKeyframe(at) {
    const target = scene.layers.find((l) => l.id === animation.targets[0]);
    const segments = Object.values(target.tracks)
      .flat()
      .filter((s) => s.id === animation.id);
    seek(Math.min(...segments.map((s) => s.start)) + (animation.duration * at) / 100);
  }
  useEffect(() => {
    function keys(e) {
      if (e.target.closest?.("input,textarea,select,[contenteditable=true]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        travel(e.shiftKey);
        return;
      }
      if (e.code === "Space" && !e.target.closest?.("button,summary,a")) {
        e.preventDefault();
        togglePlay();
        return;
      }
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[
        e.key
      ];
      if (dir && layer) {
        e.preventDefault();
        updateLayer({ x: layer.x + dir[0], y: layer.y + dir[1] });
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  function beginEdit(e, apply) {
    if (e.button !== 0) return;
    pause();
    const base = project.current;
    setDragging(true);
    pointerDrag(
      e,
      (dx, dy) => change((d) => apply(d, dx, dy), base, false),
      () => {
        setDragging(false);
        if (project.current !== base) record(base);
      },
    );
  }
  function addLayer(type) {
    const id = unique(doc.layers, names[type]);
    const size = Math.max(1, Math.round(Math.min(canvas.width, canvas.height) / 5));
    const w = type === "text" ? size * 3 : size;
    const item = {
      id,
      type,
      x: Math.round((canvas.width - w) / 2),
      y: Math.round((canvas.height - size) / 2),
      width: w,
      height: size,
      ...(type === "text"
        ? { text: "文字", fontSize: Math.max(1, Math.round(size / 2)), color: "#ffffff" }
        : { fill: "#c5ed94" }),
    };
    if (change((d) => d.layers.push(item))) select({ type: "layer", id });
  }
  function removeLayer() {
    if (
      change((d) => {
        d.layers = d.layers.filter((l) => l.id !== layer.id);
        for (const a of d.animations) a.targets = a.targets.filter((id) => id !== layer.id);
        d.animations = d.animations.filter((a) => a.targets.length);
      })
    )
      select({ type: "layer", id: project.current.layers.at(-1)?.id });
  }
  function renameLayer(id) {
    const ok = change((d) => {
      d.layers.find((l) => l.id === layer.id).id = id;
      for (const a of d.animations) a.targets = a.targets.map((t) => (t === layer.id ? id : t));
    });
    if (ok) select({ type: "layer", id });
    return ok;
  }
  function addAnimation(copy = false) {
    const id = unique(doc.animations, copy ? animation.id : "动效");
    const target = layer || doc.layers.at(-1);
    if (!target) {
      setError("请先添加目标图层");
      return;
    }
    const a = copy
      ? { ...structuredClone(animation), id }
      : {
          id,
          targets: [target.id],
          start: Math.round(ms),
          duration: 600,
          ease: "outCubic",
          props: { opacity: { from: 0, to: 1 } },
          stagger: { step: 0, from: "first" },
        };
    const ends = scene.layers
      .filter((l) => a.targets.includes(l.id))
      .flatMap((l) => Object.keys(a.props).flatMap((k) => (l.tracks[k] ?? []).map((s) => s.end)));
    a.start = Math.max(a.start, ...ends);
    if (change((d) => d.animations.push(a))) select({ type: "animation", id });
  }
  function loadDocument(nextDoc, nextName, defaultLayerId) {
    const cloned = structuredClone(nextDoc);
    normalize(cloned);
    record(project.current);
    pause();
    position.current = 0;
    replace(cloned);
    const targetId =
      defaultLayerId && cloned.layers.some((l) => l.id === defaultLayerId)
        ? defaultLayerId
        : cloned.layers.at(-1)?.id;
    select({ type: "layer", id: targetId });
    setFilename(nextName);
  }
  function loadTemplate(tpl) {
    loadDocument(tpl.doc, tpl.name, tpl.defaultLayer);
  }
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("template");
    if (!id) return;
    const tpl = getTemplateById(id);
    if (tpl) loadTemplate(tpl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function importFile(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      loadDocument(data, file.name.replace(/\.json$/i, ""));
    } catch (err) {
      setError(err.message);
    }
  }
  async function exportFile(format) {
    try {
      setError("");
      if (format === "mp4") {
        setRendering(true);
        const res = await fetch("/api/motion/render", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(doc),
        });
        if (!res.ok) throw new Error((await res.text()).slice(0, 400));
        download("motion.mp4", await res.blob());
      } else if (format === "tsx")
        download("Video.tsx", new Blob([toRemotionTSX(doc)], { type: "text/plain" }));
      else
        download(
          "motion.json",
          new Blob([JSON.stringify(doc, null, 2) + "\n"], { type: "application/json" }),
        );
    } catch (err) {
      setError(err.message);
    } finally {
      setRendering(false);
    }
  }

  return (
    <main className="ms">
      <header className="ms-top">
        <div className="ms-brand">
          <i>
            <RiContrast2Fill />
          </i>
          Motion Studio
        </div>
        <span className="ms-separator" />
        <span className="ms-document">{filename}</span>
        <div className="ms-tools">
          <button
            className="ms-icon"
            title="撤销"
            aria-label="撤销"
            disabled={!history.current.past.length}
            onClick={() => travel(false)}
          >
            <RiArrowGoBackLine />
          </button>
          <button
            className="ms-icon"
            title="重做"
            aria-label="重做"
            disabled={!history.current.future.length}
            onClick={() => travel(true)}
          >
            <RiArrowGoForwardLine />
          </button>
          <input
            hidden
            type="file"
            accept=".json,application/json"
            ref={upload}
            onChange={importFile}
          />
          <button className="ms-ai-btn" onClick={() => setAiOpen(true)}>
            <RiSparkling2Line />
            AI 生成制造图
          </button>
          <button onClick={() => setTemplateOpen(true)}>
            <RiLayoutGridLine />
            模版库
          </button>
          <button onClick={() => upload.current.click()}>
            <RiFileUploadLine />
            导入
          </button>
          <details className="ms-menu">
            <summary>
              <RiDownloadLine />
              {rendering ? "渲染中…" : "导出"}
              <RiArrowDownSLine />
            </summary>
            <div>
              {[
                ["json", "项目 JSON"],
                ["tsx", "Remotion TSX"],
                ["mp4", "视频 MP4"],
              ].map(([fmt, title]) => (
                <button
                  key={fmt}
                  disabled={rendering}
                  onClick={(e) => {
                    e.currentTarget.closest("details").open = false;
                    exportFile(fmt);
                  }}
                >
                  {title}
                </button>
              ))}
            </div>
          </details>
        </div>
      </header>
      {error && (
        <div role="alert" className="ms-error">
          {error}
          <button aria-label="关闭提示" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}
      <div className="ms-body">
        <aside className="ms-library">
          <div className="ms-paneltitle">
            <RiStackLine />
            图层 <small>{doc.layers.length}</small>
          </div>
          <div className="ms-add">
            {Object.keys(names).map((type) => (
              <button key={type} onClick={() => addLayer(type)}>
                <b>{marks[type]}</b>
                {names[type]}
              </button>
            ))}
          </div>
          <div className="ms-list">
            {[...doc.layers].reverse().map((l) => (
              <button
                data-selected={layer?.id === l.id}
                key={l.id}
                onClick={() => select({ type: "layer", id: l.id })}
              >
                <span className="ms-symbol">{marks[l.type]}</span>
                <span>{l.id}</span>
                <i style={{ backgroundColor: l.fill || l.color }} />
              </button>
            ))}
          </div>
          <div className="ms-libraryfoot">
            <button className="ms-library-tpl" onClick={() => setAiOpen(true)}>
              <RiSparkling2Line />
              AI 生成机械制造图
            </button>
            <button className="ms-library-tpl" onClick={() => setTemplateOpen(true)}>
              <RiLayoutGridLine />
              复杂制造图模版 ({MOTION_TEMPLATES.length})
            </button>
            <a href="/">← 视频剪辑器</a>
          </div>
        </aside>
        <section className="ms-view">
          <div className="ms-viewhead">
            <span>
              <RiSlideshow3Line />
              舞台
            </span>
            <div className="ms-view-actions">
              <button
                aria-expanded={sourceOpen}
                aria-controls="ms-source-panel"
                onClick={() => setSourceOpen((v) => !v)}
              >
                <span aria-hidden="true">&lt;/&gt;</span> 实时源码
              </button>
              <code>
                {canvas.width} × {canvas.height}
              </code>
            </div>
          </div>
          <div className="ms-desk">
            <div className="ms-fit" ref={stageBox}>
              <div
                className="ms-frame"
                style={{ width: canvas.width * scale, height: canvas.height * scale }}
              >
                <div
                  className="ms-stage"
                  style={{
                    width: canvas.width,
                    height: canvas.height,
                    backgroundColor: canvas.background,
                    transform: `scale(${scale})`,
                  }}
                >
                  {doc.layers.map((l) => (
                    <div
                      key={l.id}
                      data-layer={l.id}
                      data-selected={layer?.id === l.id}
                      ref={(node) => {
                        if (node) stageNodes.current.set(l.id, node);
                        else stageNodes.current.delete(l.id);
                      }}
                      className="ms-object"
                      onPointerDown={(e) => {
                        select({ type: "layer", id: l.id });
                        beginEdit(e, (d, dx, dy) =>
                          Object.assign(
                            d.layers.find((i) => i.id === l.id),
                            { x: Math.round(l.x + dx / scale), y: Math.round(l.y + dy / scale) },
                          ),
                        );
                      }}
                      style={{
                        left: l.x,
                        top: l.y,
                        width: l.width,
                        height: l.height,
                        color: l.color,
                        backgroundColor: l.type === "text" ? undefined : l.fill,
                        borderRadius: l.type === "circle" ? "50%" : 0,
                        fontSize: l.type === "text" ? l.fontSize : 16,
                      }}
                    >
                      {l.type === "text" && l.text}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="ms-viewfoot">
            <code>{dragging && layer ? `X ${layer.x}   Y ${layer.y}` : canvas.fps + " FPS"}</code>
            <span>适应窗口 · {Math.round(scale * 100)}%</span>
          </div>
          {sourceOpen && (
            <SourcePanel
              doc={doc}
              apply={(data, selectedId, remember, wholeProject) => {
                if (wholeProject) {
                  if (remember) record(project.current);
                  replace(data);
                  const items = selection.type === "animation" ? data.animations : data.layers;
                  if (!items.some((item) => item.id === selection.id))
                    select({ type: selection.type, id: items[0]?.id });
                  return true;
                }
                const ok = change(
                  (d) => {
                    if (selectedId === undefined) d.animations = data;
                    else d.animations[d.animations.findIndex((a) => a.id === selectedId)] = data;
                  },
                  project.current,
                  remember,
                );
                if (ok && selectedId !== undefined) select({ type: "animation", id: data.id });
                else if (ok && animation && !data.some((a) => a.id === animation.id))
                  select({ type: "animation", id: data[0]?.id });
                return ok;
              }}
              runtime={runtimeSource}
              animationId={animation?.id}
              download={download}
              onError={setError}
            />
          )}
        </section>
        <aside className="ms-inspector">
          <div className="ms-paneltitle">属性检查器</div>
          <div className="ms-inspectscroll">
            <div className="ms-inspectname">
              <b>{layer ? marks[layer.type] : "◈"}</b>
              <div>
                <small>{layer ? names[layer.type] + "图层" : "动效"}</small>
                <strong>{layer?.id || animation?.id || "未选择"}</strong>
              </div>
            </div>
            {layer && (
              <LayerFields
                key={layer.id}
                layer={layer}
                update={updateLayer}
                rename={renameLayer}
                remove={removeLayer}
              />
            )}
            {animation && (
              <AnimationFields
                key={animation.id}
                animation={animation}
                layers={doc.layers}
                update={updateAnimation}
                jump={seekKeyframe}
                gesture={sliderEvents}
                duplicate={() => addAnimation(true)}
                remove={() => {
                  change((d) => {
                    d.animations = d.animations.filter((a) => a.id !== animation.id);
                  });
                  select({ type: "layer", id: doc.layers.at(-1)?.id });
                }}
              />
            )}
          </div>
        </aside>
        <section className="ms-timeline">
          <div className="ms-transport">
            <h2>
              <RiTimeLine />
              时间轴
            </h2>
            <button className="ms-icon" aria-label="回到开头" onClick={() => seek(0)}>
              <RiSkipBackFill />
            </button>
            <button className="ms-play" aria-label={playing ? "暂停" : "播放"} onClick={togglePlay}>
              {playing ? <RiPauseFill /> : <RiPlayFill />}
            </button>
            <code>
              {Math.round(ms)} <em>/ {Math.round(duration)} ms</em>
            </code>
            <button className="ms-newtrack" onClick={() => addAnimation()}>
              <RiAddLine />
              新建动效
            </button>
          </div>
          <div className="ms-lanes">
            <div className="ms-rulerrow">
              <span>动效轨道</span>
              <div className="ms-ruler">
                {Array.from({ length: 6 }, (_, i) => (
                  <code key={i}>{((duration * i) / 5000).toFixed(2)}s</code>
                ))}
                <input
                  aria-label="播放头"
                  type="range"
                  min="0"
                  max={duration || 1}
                  step="any"
                  value={Math.min(ms, duration)}
                  onChange={(e) => seek(Number(e.target.value))}
                />
              </div>
            </div>
            {doc.animations.map((a, i) => (
              <div className="ms-lanerow" key={a.id}>
                <button
                  className="ms-lanename"
                  data-selected={animation?.id === a.id}
                  onClick={() => select({ type: "animation", id: a.id })}
                >
                  <i style={{ background: accents[i % 4] }} />
                  {a.id}
                </button>
                <div className="ms-lane">
                  <div
                    className="ms-bar"
                    data-selected={animation?.id === a.id}
                    style={{
                      background: accents[i % 4],
                      left: (a.start / duration) * 100 + "%",
                      width: (a.duration / duration) * 100 + "%",
                    }}
                    onPointerDown={(e) => {
                      select({ type: "animation", id: a.id });
                      const perPixel = duration / e.currentTarget.parentElement.clientWidth;
                      const resize = !!e.target.closest(".ms-edge");
                      beginEdit(e, (d, dx) => {
                        const item = d.animations.find((v) => v.id === a.id);
                        if (resize)
                          item.duration = Math.max(1, Math.round(a.duration + dx * perPixel));
                        else item.start = Math.max(0, Math.round(a.start + dx * perPixel));
                      });
                    }}
                  >
                    <span>{a.id}</span>
                    <i className="ms-edge" title="拖动调整时长" />
                  </div>
                </div>
              </div>
            ))}
            <div className="ms-headrail">
              <i
                title="拖动播放头"
                style={{ left: (duration ? (ms / duration) * 100 : 0) + "%" }}
                onPointerDown={(e) => {
                  const start = position.current;
                  const rate = duration / e.currentTarget.parentElement.clientWidth;
                  pause();
                  pointerDrag(
                    e,
                    (dx) => seek(start + dx * rate),
                    () => {},
                  );
                }}
              />
            </div>
          </div>
        </section>
      </div>
      <TemplateModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onSelectTemplate={loadTemplate}
        onImportJson={(data, name) => loadDocument(data, name)}
        onPickFile={() => {
          setTemplateOpen(false);
          upload.current?.click();
        }}
        onDownloadTemplate={(tpl) =>
          download(
            `${tpl.id}.json`,
            new Blob([JSON.stringify(tpl.doc, null, 2) + "\n"], { type: "application/json" }),
          )
        }
        currentDoc={doc}
      />
      <AIGenerateModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onApplyDoc={(nextDoc, nextName) => loadDocument(nextDoc, nextName)}
      />
    </main>
  );
}
