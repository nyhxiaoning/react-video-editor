"use client";
import { useMemo, useState } from "react";
import JSON5 from "json5";
import {
  RiCloseLine,
  RiDownloadLine,
  RiFileCodeLine,
  RiFileUploadLine,
  RiLayoutGridLine,
  RiPlayCircleLine,
} from "@remixicon/react";
import { MOTION_TEMPLATES } from "../../../motion/templates/index.mjs";
import { PartPreview } from "./module-library";
import { normalize } from "../../../motion/schema.mjs";

function BlueprintPreview({ doc }) {
  const { canvas, layers, animations = [] } = doc;
  const w = canvas.width;
  const h = canvas.height;
  const staticRotations = useMemo(() => {
    const map = new Map();
    for (const a of animations) {
      const rot = a.props?.rotate;
      if (!rot) continue;
      const to = rot.to ?? 0;
      const from = rot.from ?? 0;
      for (const t of a.targets) map.set(t, from);
      if (Math.abs(to - from) <= 60 && to !== 0) {
        for (const t of a.targets) map.set(t, to);
      }
    }
    return map;
  }, [animations]);

  return (
    <div
      className="ms-tpl-preview"
      style={{ backgroundColor: canvas.background }}
      aria-hidden="true"
    >
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet">
        {layers.map((l) => {
          if (l.part?.startsWith("tabby-") && animations.some(a=>a.props.opacity?.from===0 && a.targets.includes(l.id)))return null;
          const cx = l.x + l.width / 2;
          const cy = l.y + l.height / 2;
          const deg = staticRotations.get(l.id);
          const transform = deg ? `rotate(${deg} ${cx} ${cy})` : undefined;
          if (l.part || l.phase || l.pivotX!==undefined) return <PartPreview key={l.id} layer={l} rotation={deg} />;
          if (l.type === "circle") {
            return (
              <ellipse
                key={l.id}
                cx={cx}
                cy={cy}
                rx={l.width / 2}
                ry={l.height / 2}
                fill={l.fill}
                transform={transform}
              />
            );
          }
          if (l.type === "text") {
            return (
              <text
                key={l.id}
                x={l.x}
                y={l.y + l.fontSize}
                fill={l.color}
                fontSize={l.fontSize}
                fontWeight="700"
                transform={transform}
              >
                {l.text.split("\n")[0]}
              </text>
            );
          }
          return (
            <rect
              key={l.id}
              x={l.x}
              y={l.y}
              width={l.width}
              height={l.height}
              fill={l.fill}
              transform={transform}
            />
          );
        })}
      </svg>
    </div>
  );
}

export default function TemplateModal({
  open,
  onClose,
  onSelectTemplate,
  onImportJson,
  onPickFile,
  onDownloadTemplate,
  currentDoc,
}) {
  const [tab, setTab] = useState("gallery");
  const [category, setCategory] = useState("全部");
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState("");

  const categories = useMemo(
    () => ["全部", ...new Set(MOTION_TEMPLATES.map((t) => t.category))],
    [],
  );

  const filtered = useMemo(
    () =>
      category === "全部"
        ? MOTION_TEMPLATES
        : MOTION_TEMPLATES.filter((t) => t.category === category),
    [category],
  );

  if (!open) return null;

  function handlePasteImport() {
    try {
      setPasteError("");
      const parsed = JSON5.parse(pasteText);
      normalize(parsed);
      onImportJson(parsed, "自定义粘贴项目");
      setPasteText("");
      onClose();
    } catch (err) {
      setPasteError(err.message || "JSON 格式或参数校验失败");
    }
  }

  return (
    <div
      className="ms-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="复杂模版与案例导入中心"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ms-modal">
        <header className="ms-modal-head">
          <div className="ms-modal-title">
            <RiLayoutGridLine />
            <div>
              <strong>动效模板与案例导入中心</strong>
              <small>基于 Anime.js v4 模块化时间轴 · 支持一键载入、JSON 粘贴与本地文件导入</small>
            </div>
          </div>
          <div className="ms-modal-tabs">
            <button
              data-active={tab === "gallery"}
              onClick={() => setTab("gallery")}
            >
              <RiLayoutGridLine />
              动效模板库 ({MOTION_TEMPLATES.length})
            </button>
            <button
              data-active={tab === "paste"}
              onClick={() => setTab("paste")}
            >
              <RiFileCodeLine />
              粘贴 JSON 导入
            </button>
            <button onClick={onPickFile}>
              <RiFileUploadLine />
              本地文件导入
            </button>
          </div>
          <button className="ms-icon" aria-label="关闭弹窗" onClick={onClose}>
            <RiCloseLine />
          </button>
        </header>

        {tab === "gallery" ? (
          <div className="ms-modal-body">
            <div className="ms-tpl-filters">
              {categories.map((cat) => (
                <button
                  key={cat}
                  data-active={category === cat}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="ms-tpl-grid">
              {filtered.map((tpl) => (
                <article className="ms-tpl-card" key={tpl.id}>
                  <BlueprintPreview doc={tpl.doc} />
                  <div className="ms-tpl-info">
                    <div className="ms-tpl-meta">
                      <span
                        className="ms-tpl-cat"
                        style={{ color: tpl.accent, borderColor: tpl.accent + "55" }}
                      >
                        {tpl.category}
                      </span>
                      <code>
                        {tpl.doc.layers.length} 图层 · {tpl.doc.animations.length} 轨道 ·{" "}
                        {(tpl.doc.duration / 1000).toFixed(1)}s
                      </code>
                    </div>
                    <h3>{tpl.name}</h3>
                    <p>{tpl.description}</p>
                    <div className="ms-tpl-tags">
                      {tpl.modules.map((m) => (
                        <span key={m}>{m}</span>
                      ))}
                    </div>
                    <div className="ms-tpl-actions">
                      <button
                        className="ms-tpl-load"
                        onClick={() => {
                          onSelectTemplate(tpl);
                          onClose();
                        }}
                      >
                        <RiPlayCircleLine />
                        载入工作台
                      </button>
                      <button
                        title="下载该模版 JSON"
                        onClick={() => onDownloadTemplate(tpl)}
                      >
                        <RiDownloadLine />
                        JSON
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="ms-modal-body ms-paste-body">
            <div className="ms-paste-tools">
              <span>支持标准 JSON 或 JSON5（需包含 canvas、layers、animations）</span>
              <button
                onClick={() => {
                  setPasteText(JSON.stringify(currentDoc, null, 2));
                  setPasteError("");
                }}
              >
                填入当前项目 JSON
              </button>
            </div>
            <textarea
              className="ms-paste-input"
              spellCheck={false}
              placeholder='粘贴 Motion JSON / JSON5，例如 { "canvas": { ... }, "layers": [...], "animations": [...] }'
              value={pasteText}
              onChange={(e) => {
                setPasteText(e.target.value);
                if (pasteError) setPasteError("");
              }}
            />
            {pasteError && (
              <div className="ms-source-problem" role="status">
                <span>校验失败 · {pasteError}</span>
              </div>
            )}
            <div className="ms-paste-foot">
              <button onClick={onClose}>取消</button>
              <button
                className="ms-tpl-load"
                disabled={!pasteText.trim()}
                onClick={handlePasteImport}
              >
                验证并导入工作台
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
