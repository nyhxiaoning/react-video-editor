"use client";
import { useEffect, useRef, useState } from "react";
import {
  RiArrowLeftLine,
  RiArrowRightLine,
  RiDownloadLine,
  RiHeart3Line,
  RiHeart3Fill,
  RiAddLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiRestartLine,
  RiImageLine,
} from "@remixicon/react";
import { animals, moods, backgrounds, defaults } from "./stickers.mjs";
import { gif, prepare } from "./animation.mjs";
import { tabbyTemplates } from "../../../../motion/templates/tabby.mjs";
import { partImage } from "../../../../motion/part-art.mjs";

import { Face, Player, storage } from "./preview";
import RealisticStudio from "./realistic-studio";

const PHOTO_MODES = [
  {
    id: "replace",
    title: "直接替换整个头像",
    short: "直接替换",
    desc: "隐藏原动物头耳与卡通五官，完整替换为上传的头像参与动画",
  },
  {
    id: "frame",
    title: "保留萌耳 · 隐藏五官",
    short: "留耳去五官",
    desc: "保留所选动物的耳朵与身体轮廓，头像清晰展示不被五官遮挡",
  },
  {
    id: "fill",
    title: "保留五官 · 叠加贴图",
    short: "叠加贴图",
    desc: "保留原动物全部结构、耳朵与眨眼五官，仅将图片覆盖脸部底纹",
  },
];

function ModeThumb({ settings, mode }) {
  const ref = useRef(null);
  useEffect(() => {
    let cancelled = false;
    prepare({ ...settings, photoMode: mode, caption: "" }).then(({ draw }) => {
      if (!cancelled && ref.current) draw(ref.current, settings.duration * 0.15);
    });
    return () => {
      cancelled = true;
    };
  }, [settings, mode]);
  return <canvas ref={ref} width={160} height={160} />;
}

function AvatarModeModal({ pending, baseSettings, onCancel, onConfirm }) {
  const [draft, setDraft] = useState(() => ({
    ...baseSettings,
    photo: pending.photo,
    name: pending.name,
    photoMode: baseSettings.photoMode || "replace",
    photoZoom: baseSettings.photoZoom ?? 1,
    photoX: baseSettings.photoX ?? 0,
    photoY: baseSettings.photoY ?? 0,
    photoShape: baseSettings.photoShape || "circle",
    photoBorder: baseSettings.photoBorder ?? true,
    photoBody: baseSettings.photoBody ?? false,
    photoFade: baseSettings.photoFade ?? 1,
  }));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const patch = (next) => setDraft((prev) => ({ ...prev, ...next }));

  return (
    <div
      className="aw-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="选择头像贴图方式"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="aw-modal">
        <header className="aw-modal-head">
          <div>
            <strong>选择头像贴图应用方式</strong>
            <small>可选择直接替换原动物整个头像，或保留原结构进行贴图覆盖</small>
          </div>
          <button type="button" className="aw-modal-close" aria-label="关闭" onClick={onCancel}>
            <RiCloseLine />
          </button>
        </header>

        <div className="aw-mode-cards">
          {PHOTO_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className="aw-mode-card"
              aria-pressed={draft.photoMode === m.id}
              onClick={() => patch({ photoMode: m.id })}
            >
              <ModeThumb settings={draft} mode={m.id} />
              <b>{m.title}</b>
              <span>{m.desc}</span>
            </button>
          ))}
        </div>

        <div className="aw-mode-tune">
          <div className="aw-tune-sliders">
            <label>
              头像缩放 <output>{Math.round((draft.photoZoom ?? 1) * 100)}%</output>
              <input
                type="range"
                min="0.6"
                max="2.4"
                step="0.05"
                value={draft.photoZoom ?? 1}
                onChange={(e) => patch({ photoZoom: +e.target.value })}
              />
            </label>
            <label>
              左右微调 <output>{draft.photoX ?? 0}px</output>
              <input
                type="range"
                min="-120"
                max="120"
                step="2"
                value={draft.photoX ?? 0}
                onChange={(e) => patch({ photoX: +e.target.value })}
              />
            </label>
            <label>
              上下微调 <output>{draft.photoY ?? 0}px</output>
              <input
                type="range"
                min="-120"
                max="120"
                step="2"
                value={draft.photoY ?? 0}
                onChange={(e) => patch({ photoY: +e.target.value })}
              />
            </label>
            {draft.photoMode === "fill" && (
              <label>
                贴图覆盖浓度 <output>{Math.round((draft.photoFade ?? 1) * 100)}%</output>
                <input
                  type="range"
                  min="0.2"
                  max="1"
                  step="0.05"
                  value={draft.photoFade ?? 1}
                  onChange={(e) => patch({ photoFade: +e.target.value })}
                />
              </label>
            )}
          </div>

          {draft.photoMode === "replace" && (
            <div className="aw-replace-opts">
              <div className="aw-shape-pills">
                <span>裁剪形状：</span>
                {[
                  ["circle", "圆形"],
                  ["rounded", "圆角"], ["original", "原图"],
                  ["face", "萌脸轮廓"],
                ].map(([id, text]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={(draft.photoShape || "circle") === id}
                    onClick={() => patch({ photoShape: id })}
                  >
                    {text}
                  </button>
                ))}
              </div>
              <label className="aw-inline-check">
                <input
                  type="checkbox"
                  disabled={draft.photoShape === "original"} checked={draft.photoShape !== "original" && (draft.photoBorder ?? true)}
                  onChange={(e) => patch({ photoBorder: e.target.checked })}
                />
                添加贴纸白边与轮廓线
              </label>
              <label className="aw-inline-check">
                <input
                  type="checkbox"
                  checked={draft.photoBody ?? false}
                  onChange={(e) => patch({ photoBody: e.target.checked })}
                />
                搭配下方萌宠小身体
              </label>
            </div>
          )}
        </div>

        <footer className="aw-modal-foot">
          <button type="button" onClick={onCancel}>
            取消
          </button>
          <button type="button" className="aw-main" onClick={() => onConfirm(draft)}>
            <RiCheckLine />
            确认应用到表情
          </button>
        </footer>
      </div>
    </div>
  );
}

function Tabby({ template }) {
  const { doc } = template;
  return (
    <a href={"/motion?template=" + template.id} target="_blank" rel="noreferrer">
      <div>
        {doc.layers.map((l) => {
          if (doc.animations.some((a) => a.targets.includes(l.id) && a.props.opacity?.from === 0))
            return null;
          const angle =
            doc.animations.find((a) => a.targets.includes(l.id) && a.props.rotate)?.props.rotate
              .from || 0;
          return (
            <img
              alt=""
              key={l.id}
              src={partImage(l)}
              style={{
                left: l.x / 8 + "%",
                top: l.y / 8 + "%",
                width: l.width / 8 + "%",
                height: l.height / 8 + "%",
                transformOrigin:
                  (l.pivotX / l.width) * 100 + "% " + (l.pivotY / l.height) * 100 + "%",
                transform: "rotate(" + angle + "deg)",
              }}
            />
          );
        })}
      </div>
      <b>{template.name}</b>
      <span>{template.description}</span>
    </a>
  );
}
export default function Workshop() {
  const [studioMode, setStudioMode] = useState("realistic");
  const [settings, set] = useState(defaults),
    [tab, nav] = useState(0),
    [saved, list] = useState([]),
    [error, warn] = useState(""),
    [busy, progress] = useState(null);
  const [species, bySpecies] = useState("");
  const [filter, filterBy] = useState(-1),
    [pendingPhoto, setPendingPhoto] = useState(null),
    file = useRef();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "cartoon") setStudioMode("cartoon");
    try {
      list(JSON.parse(localStorage.getItem(storage) || "[]"));
    } catch {
      warn("无法读取浏览器里的表情册");
    }
  }, []);
  if (studioMode === "realistic") {
    return <RealisticStudio onSwitchCartoon={() => setStudioMode("cartoon")} />;
  }
  const { animal, mood, caption, duration, bg, power, photo } = settings;
  const name = (s) => (s.name || animals[s.animal][1]) + " · " + moods[s.mood][0];
  const update = (props) => {
    warn("");
    set({ ...settings, ...props });
  };
  const active = saved.findIndex((x) => JSON.stringify(x) === JSON.stringify(settings));
  function store(next) {
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      list(next);
      warn("");
    } catch {
      warn("本地存储空间不足，请先导出作品或整理表情册");
    }
  }
  async function upload(f) {
    if (!f) return;
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(f.type) || f.size > 16 * 1024 * 1024)
        throw Error();
      const img = await createImageBitmap(f);
      const scale = Math.min(1, 512 / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      img.close();
      setPendingPhoto({
        photo: c.toDataURL("image/webp", 0.9),
        name: f.name.replace(/\.[^.]+$/, "").slice(0, 15),
      });
    } catch {
      warn("请选择 16 MB 以内的 JPG、PNG 或 WebP 图片");
    }
  }
  async function edit() {
    try {
      const model = await prepare(settings);
      sessionStorage.setItem(
        "motion-sticker",
        JSON.stringify({ name: name(settings), doc: model.documentData() }),
      );
      location.href = "/motion?sticker=1";
    } catch {
      warn("未能载入工作台，请检查浏览器是否允许本地存储");
    }
  }
  async function download() {
    progress(0);
    warn("");
    try {
      const url = URL.createObjectURL(await gif(settings, progress));
      const a = document.createElement("a");
      a.href = url;
      a.download = name(settings) + ".gif";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    } catch {
      warn("动图导出失败，请重试");
    } finally {
      progress(null);
    }
  }
  const speciesName = (s) => s.name || animals[s.animal][1];
  const visible = saved.filter(
    (s) => (filter === -1 || s.mood === filter) && (!species || species === speciesName(s)),
  );
  async function sheet() {
    try {
      const image = document.createElement("canvas");
      image.width = 2148;
      image.height = 1084;
      const ctx = image.getContext("2d");
      ctx.fillStyle = "#fffaf2";
      ctx.fillRect(0, 0, image.width, image.height);
      const tile = document.createElement("canvas");
      tile.width = tile.height = 512;
      for (const [i, [label]] of moods.entries()) {
        const model = await prepare({
          ...settings,
          mood: i,
          caption: label,
          bg: backgrounds[i % backgrounds.length],
        });
        model.draw(tile, settings.duration * 0.4);
        ctx.drawImage(tile, 20 + (i % 4) * 532, 20 + Math.floor(i / 4) * 532);
      }
      const a = document.createElement("a");
      a.href = image.toDataURL();
      a.download = speciesName(settings) + "-表情对照.png";
      a.click();
    } catch {
      warn("对照图生成失败，请重试");
    }
  }
  return (
    <main className="aw">
      <header>
        <div className="aw-wrap aw-head">
          <h1>
            <svg viewBox="0 0 44 44" fill="currentColor" aria-hidden="true">
              <circle cx="22" cy="22" r="22" fill="#6554e7" />
              <g fill="white" transform="rotate(-12 22 22)">
                <ellipse cx="10" cy="19" rx="3" ry="4" />
                <ellipse cx="18" cy="13" rx="3" ry="5" />
                <ellipse cx="27" cy="13" rx="3" ry="5" />
                <ellipse cx="34" cy="19" rx="3" ry="4" />
                <path d="M12 29Q22 10 32 29Q35 37 22 33Q9 37 12 29" />
              </g>
            </svg>
            动物表情工坊
          </h1>
          <nav>
            {["制作表情", "我的表情册", "动作参考"].map((s, i) => (
              <button
                key={s}
                aria-pressed={tab === i}
                onClick={() => {
                  nav(i);
                  filterBy(-1);
                  bySpecies("");
                }}
              >
                {s}
                {i === 1 && <em>{saved.length}</em>}
              </button>
            ))}
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              type="button"
              style={{
                padding: "7px 12px",
                borderRadius: 10,
                background: "#f0edff",
                color: "#6554df",
                fontWeight: 700,
                fontSize: 13,
              }}
              onClick={() => setStudioMode("realistic")}
            >
              切换写实绘制与贴图工坊
            </button>
            <a href="/motion">
              <RiArrowLeftLine />
              动效工作台
            </a>
          </div>
        </div>
      </header>
      <div className="aw-wrap">
        {error && <p role="alert">{error}</p>}
        {tab === 0 ? (
          <section className="aw-studio">
            <aside>
              <h2>
                选择动物 <small>{animals.length} 个角色</small>
              </h2>
              <div className="aw-animals">
                {animals.map(([id, label], i) => (
                  <button
                    key={id}
                    aria-pressed={animal === i}
                    onClick={() => update({ animal: i })}
                  >
                    <Face animal={i} />
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="file"
                hidden
                ref={file}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  upload(e.target.files[0]);
                  e.target.value = "";
                }}
              />
              <button className="aw-upload" onClick={() => file.current.click()}>
                <RiImageLine />
                {photo ? "更换头像贴图" : "上传头像贴图"}
              </button>
              {photo ? (
                <div className="aw-photo-panel">
                  <div className="aw-custom">
                    <input
                      aria-label="自定义动物名"
                      maxLength={15}
                      value={settings.name || ""}
                      onChange={(e) => update({ name: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          photo: undefined,
                          name: undefined,
                          photoMode: undefined,
                          photoZoom: undefined,
                          photoX: undefined,
                          photoY: undefined,
                          photoShape: undefined,
                          photoBorder: undefined,
                          photoBody: undefined,
                          photoFade: undefined,
                        })
                      }
                    >
                      移除
                    </button>
                  </div>

                  <div className="aw-photo-modes" role="group" aria-label="头像替换方式">
                    {PHOTO_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={(settings.photoMode || "fill") === m.id}
                        title={m.desc}
                        onClick={() => update({ photoMode: m.id })}
                      >
                        {m.short}
                      </button>
                    ))}
                  </div>

                  <div className="aw-photo-sliders">
                    <label>
                      缩放 <output>{Math.round((settings.photoZoom ?? 1) * 100)}%</output>
                      <input
                        type="range"
                        min="0.6"
                        max="2.4"
                        step="0.05"
                        value={settings.photoZoom ?? 1}
                        onChange={(e) => update({ photoZoom: +e.target.value })}
                      />
                    </label>
                    <label>
                      位置微调
                      <div className="aw-xy-pair">
                        <input
                          type="range"
                          aria-label="左右位置"
                          min="-120"
                          max="120"
                          step="2"
                          value={settings.photoX ?? 0}
                          onChange={(e) => update({ photoX: +e.target.value })}
                        />
                        <input
                          type="range"
                          aria-label="上下位置"
                          min="-120"
                          max="120"
                          step="2"
                          value={settings.photoY ?? 0}
                          onChange={(e) => update({ photoY: +e.target.value })}
                        />
                      </div>
                    </label>
                    {(settings.photoMode || "fill") === "replace" && (
                      <>
                        <div className="aw-shape-pills">
                          {[
                            ["circle", "圆形"],
                            ["rounded", "圆角"], ["original", "原图"],
                            ["face", "萌脸"],
                          ].map(([id, text]) => (
                            <button
                              key={id}
                              type="button"
                              aria-pressed={(settings.photoShape || "circle") === id}
                              onClick={() => update({ photoShape: id })}
                            >
                              {text}
                            </button>
                          ))}
                        </div>
                        <label className="aw-inline-check">
                          <input
                            type="checkbox"
                            disabled={settings.photoShape === "original"} checked={settings.photoShape !== "original" && (settings.photoBorder ?? true)}
                            onChange={(e) => update({ photoBorder: e.target.checked })}
                          />
                          贴纸白边描边
                        </label>
                        <label className="aw-inline-check">
                          <input
                            type="checkbox"
                            checked={settings.photoBody ?? false}
                            onChange={(e) => update({ photoBody: e.target.checked })}
                          />
                          搭配下方萌宠身体
                        </label>
                      </>
                    )}
                    {(settings.photoMode || "fill") === "fill" && (
                      <label>
                        贴图覆盖浓度 <output>{Math.round((settings.photoFade ?? 1) * 100)}%</output>
                        <input
                          type="range"
                          min="0.2"
                          max="1"
                          step="0.05"
                          value={settings.photoFade ?? 1}
                          onChange={(e) => update({ photoFade: +e.target.value })}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      className="aw-reopen-mode"
                      onClick={() =>
                        setPendingPhoto({
                          photo: settings.photo,
                          name: settings.name || animals[animal][1],
                        })
                      }
                    >
                      对比并切换替换方式…
                    </button>
                  </div>
                </div>
              ) : (
                <p>上传图片后可自由选择「直接替换整个头像」或「保留动物耳朵与五官仅做贴图覆盖」。</p>
              )}
            </aside>
            <section className="aw-center">
              <h2>
                {name(settings)}{" "}
                <button className="aw-reset" onClick={() => set(defaults)}>
                  <RiRestartLine />
                  重置
                </button>
              </h2>
              <div className="aw-stage">
                <Player settings={settings} />
              </div>
              <div className="aw-buttons">
                <button
                  aria-pressed={active >= 0}
                  onClick={() =>
                    active < 0 ? store([settings, ...saved]) : (bySpecies(""), filterBy(-1), nav(1))
                  }
                >
                  {active >= 0 ? <RiHeart3Fill /> : <RiHeart3Line />}
                  {active >= 0 ? "已收藏" : "收藏"}
                </button>
                <button onClick={edit}>
                  精细编辑
                  <RiArrowRightLine />
                </button>
                <button className="aw-main" disabled={busy !== null} onClick={download}>
                  <RiDownloadLine />
                  {busy === null ? "导出 GIF" : busy + "%"}
                </button>
              </div>
            </section>
            <aside>
              <h2>表情与动作</h2>
              <div className="aw-moods">
                {moods.map(([label, text], i) => (
                  <button
                    key={label}
                    aria-pressed={mood === i}
                    onClick={() =>
                      update({ mood: i, caption: caption === moods[mood][1] ? text : caption })
                    }
                  >
                    <Face animal={animal} mood={i} />
                    {label}
                  </button>
                ))}
              </div>
              <div className="aw-tips">{moods[mood][2]}</div>
              <label>
                表情配文{" "}
                <input
                  type="text"
                  value={caption}
                  placeholder="留空隐藏配文"
                  maxLength={14}
                  onChange={(e) => update({ caption: e.target.value })}
                />
              </label>
              <label>背景颜色</label>
              <div className="aw-swatches">
                {backgrounds.map((c, i) => (
                  <button
                    key={c}
                    aria-label={["杏黄", "樱粉", "薄荷", "晴蓝", "淡紫", "奶白"][i]}
                    style={{ background: c }}
                    aria-pressed={bg === c}
                    onClick={() => update({ bg: c })}
                  >
                    {bg === c && <RiCheckLine />}
                  </button>
                ))}
                <input
                  type="color"
                  aria-label="自选颜色"
                  value={bg}
                  onChange={(e) => update({ bg: e.target.value })}
                />
              </div>
              <label>
                循环时长 <output>{(duration / 1000).toFixed(1)} 秒</output>
                <input
                  type="range"
                  min="1000"
                  max="5000"
                  step="100"
                  value={duration}
                  onChange={(e) => update({ duration: +e.target.value })}
                />
              </label>
              <label>
                动作幅度 <output>{power}%</output>
                <input
                  type="range"
                  min="25"
                  max="150"
                  step="5"
                  value={power}
                  onChange={(e) => update({ power: +e.target.value })}
                />
              </label>
            </aside>
          </section>
        ) : tab === 1 ? (
          <section className="aw-page">
            <h2>
              我的表情册 <small>仅保存在当前浏览器 · 点击作品继续制作</small>
            </h2>
            <div className="aw-filter">
              <select
                aria-label="按动物筛选"
                value={species}
                onChange={(e) => bySpecies(e.target.value)}
              >
                <option value="">全部动物</option>
                {[...new Set(saved.map(speciesName))].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
              {["全部", ...moods.map((m) => m[0])].map((t, i) => (
                <button key={t} aria-pressed={filter === i - 1} onClick={() => filterBy(i - 1)}>
                  {t}
                </button>
              ))}
            </div>
            <div className="aw-grid">
              {visible.map((s, i) => (
                <article key={i}>
                  <button
                    onClick={() => {
                      set(s);
                      nav(0);
                    }}
                  >
                    <Player settings={s} small />
                    <b>{name(s)}</b>
                  </button>
                  <button
                    aria-label="删除收藏"
                    onClick={() => {
                      if (confirm("从表情册移除这张作品？")) {
                        store(saved.filter((v) => v !== s));
                        bySpecies("");
                      }
                    }}
                  >
                    <RiDeleteBinLine />
                  </button>
                </article>
              ))}
            </div>
            {!visible.length && (
              <button className="aw-upload" onClick={() => nav(0)}>
                <RiAddLine />
                制作并收藏表情
              </button>
            )}
          </section>
        ) : (
          <section className="aw-page">
            <h2>
              {speciesName(settings)} · 动作参考{" "}
              <button className="aw-sheet" onClick={sheet}>
                <RiDownloadLine />
                下载八格对照图
              </button>
            </h2>
            <div className="aw-grid">
              {moods.map(([label, text, hint], i) => (
                <button
                  key={label}
                  onClick={() => {
                    update({ mood: i, caption: text });
                    nav(0);
                  }}
                >
                  <Player
                    settings={{ ...settings, mood: i, caption: text, bg: backgrounds[i % 6] }}
                    small
                  />
                  <b>{label}</b>
                  <span>{hint}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        {tab !== 1 && (
          <section className="aw-page aw-series">
            <h2>
              虎斑猫的日常 <small>4 段分层动画 · 在工作台拆解动作</small>
            </h2>
            <div className="aw-grid">
              {tabbyTemplates.map((t) => (
                <Tabby key={t.id} template={t} />
              ))}
            </div>
          </section>
        )}
      </div>
      {pendingPhoto && (
        <AvatarModeModal
          pending={pendingPhoto}
          baseSettings={settings}
          onCancel={() => setPendingPhoto(null)}
          onConfirm={(next) => {
            update(next);
            setPendingPhoto(null);
          }}
        />
      )}
    </main>
  );
}
