"use client";
import { useEffect, useState, memo } from "react";
import { Face, Player, storage } from "./preview";
import { animals, moods, defaults } from "./stickers.mjs";
import { prepare } from "./animation.mjs";
import { castSheet } from "./collection.mjs";
import { tabbyTemplates } from "../../../../motion/templates/tabby.mjs";
import { REALISTIC_SPECIES, getRealisticSpecies } from "../../../../motion/realistic-art.mjs";
import { synthesizePartCanvas, compositePartCanvas } from "./realistic-textures.mjs";
import { BEHAVIORS, buildRealisticDoc, defaultPartMotion } from "./realistic-motion.mjs";

function AnimalLibrary({ insert, open, onError }) {
  const [settings, set] = useState(defaults);
  const [saved, list] = useState([]);
  const [busy, working] = useState(false);
  const [mode, switchMode] = useState("写实");
  const [realId, setRealId] = useState("leopard");
  const [realBehavior, setRealBehavior] = useState("prowl");
  useEffect(() => {
    function refresh() {
      try {
        list(JSON.parse(localStorage.getItem(storage) || "[]"));
      } catch {
        list([]);
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const { animal, mood, caption } = settings;
  const label = (s) => (s.name || animals[s.animal][1]) + " · " + moods[s.mood][0];
  async function apply(action) {
    working(true);
    try {
      if (action === "all") {
        open(await castSheet(mood), "动物全员合照 · " + moods[mood][0], "虎斑猫 1 / 脸部");
        return;
      }
      const model = await prepare(settings);
      if (action === "add") insert(model.documentData(), label(settings));
      else open(model.documentData(), label(settings), "脸部");
    } catch (err) {
      onError(err.message);
    } finally {
      working(false);
    }
  }
  async function applyRealistic(action) {
    working(true);
    try {
      const sp = getRealisticSpecies(realId);
      const partBitmaps = new Map();
      const parts = await Promise.all(
        sp.parts.map(async (p) => {
          const base = await synthesizePartCanvas(sp, p);
          const paint = document.createElement("canvas");
          paint.width = base.width;
          paint.height = base.height;
          const comp = document.createElement("canvas");
          comp.width = base.width;
          comp.height = base.height;
          compositePartCanvas(comp, base, paint, { preset: "none" }, null);
          let url = comp.toDataURL("image/webp", 0.92);
          if (!url.startsWith("data:image/webp")) url = comp.toDataURL("image/png");
          partBitmaps.set(p.id, url);
          return {
            id: p.id,
            key: p.key,
            x: p.x + 15,
            y: p.y + 18,
            w: p.w,
            h: p.h,
            px: p.px,
            py: p.py,
            mountAngle: 0,
            mountScale: 1,
            visible: true,
            isEyelid: !!p.isEyelid,
            motion: defaultPartMotion(sp.archetype, p.key, realBehavior, !!p.isEyelid),
          };
        }),
      );
      const doc = buildRealisticDoc({
        canvasWidth: 800,
        canvasHeight: 640,
        duration: 3600,
        power: 100,
        backdrop: sp.backdrop,
        atmosphere: sp.id === "leopard" ? "snow" : sp.id === "koi" ? "caustics" : "none",
        parts,
        partBitmaps,
        groupName: sp.name,
      });
      const bLabel = BEHAVIORS.find((b) => b.id === realBehavior)?.name || "";
      if (action === "add") insert(doc, `${sp.name} · ${bLabel}`);
      else open(doc, `${sp.name} · ${bLabel}`, sp.parts.find((p) => p.key === "head")?.id || sp.parts[0]?.id);
    } catch (err) {
      onError(err.message);
    } finally {
      working(false);
    }
  }
  return (
    <div className="ms-animal">
      <div className="ms-animal-scroll">
        <div className="ms-animal-modes" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
          {["写实", "角色", "收藏", "短片"].map((key, i) => (
            <button key={key} aria-pressed={mode === key} onClick={() => switchMode(key)}>
              {key} {[REALISTIC_SPECIES.length, animals.length, saved.length, tabbyTemplates.length][i]}
            </button>
          ))}
        </div>
        {mode === "写实" && (
          <div style={{ display: "grid", gap: 8, marginTop: 6 }}>
            <div className="ms-animal-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              {REALISTIC_SPECIES.map((sp) => (
                <button
                  key={sp.id}
                  aria-pressed={realId === sp.id}
                  style={{ padding: "8px 6px", display: "grid", gap: 2, textAlign: "left" }}
                  onClick={() => {
                    setRealId(sp.id);
                    setRealBehavior(sp.defaultBehavior);
                  }}
                >
                  <b>{sp.name}</b>
                  <small>{sp.englishName}</small>
                </button>
              ))}
            </div>
            <label>
              行为动作预设
              <select value={realBehavior} onChange={(e) => setRealBehavior(e.target.value)}>
                {BEHAVIORS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <small>{getRealisticSpecies(realId).description}</small>
          </div>
        )}
        {mode === "角色" && (
          <div className="ms-animal-grid">
            {animals.map(([key, name], i) => (
              <button
                key={key}
                title={name}
                aria-pressed={animal === i && !settings.photo}
                onClick={() => set({ ...settings, animal: i, name: undefined, photo: undefined })}
              >
                <Face animal={i} mood={mood} />
                {name}
              </button>
            ))}
          </div>
        )}
        {mode === "收藏" && (
          <div className="ms-animal-saved">
            {!saved.length && <small>在动物表情工坊收藏的表情会显示在这里。</small>}
            {saved.map((s, i) => (
              <button key={i} onClick={() => set(s)} aria-pressed={settings === s}>
                <Player settings={s} small />
                {label(s)}
              </button>
            ))}
          </div>
        )}
        {mode === "短片" ? (
          <>
            <small>打开独立项目，可撤销返回当前画布。</small>
            {tabbyTemplates.map((t) => (
              <button
                className="ms-animal-clip"
                key={t.id}
                onClick={() => open(t.doc, t.name, t.defaultLayer)}
              >
                <b>
                  {t.name} · {t.doc.duration / 1000}s
                </b>
                <small>{t.description}</small>
              </button>
            ))}
          </>
        ) : mode === "写实" ? null : (
          <>
            <div className="ms-animal-preview">
              <Player settings={settings} small />
              <label>
                {settings.name || animals[animal][1]}
                <select
                  aria-label="动物表情"
                  value={mood}
                  onChange={(e) =>
                    set({
                      ...settings,
                      mood: +e.target.value,
                      caption: caption === moods[mood][1] ? moods[+e.target.value][1] : caption,
                    })
                  }
                >
                  {moods.map(([name], i) => (
                    <option key={name} value={i}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <input
              aria-label="动物配文"
              placeholder="留空隐藏配文"
              maxLength={14}
              value={caption}
              onChange={(e) => set({ ...settings, caption: e.target.value })}
            />
          </>
        )}
      </div>
      {mode !== "短片" && (
        <div className="ms-animal-actions">
          <button disabled={busy} onClick={() => (mode === "写实" ? applyRealistic("add") : apply("add"))}>
            {busy ? "正在生成…" : "＋ 插入当前画布"}
          </button>
          <button
            disabled={busy}
            title="单独打开此项目，可撤销"
            onClick={() => (mode === "写实" ? applyRealistic("single") : apply("single"))}
          >
            单独打开
          </button>
          {mode !== "写实" && (
            <button
              disabled={busy}
              title="用当前表情打开 12 只动物的独立项目，可撤销"
              onClick={() => apply("all")}
            >
              全员合照
            </button>
          )}
        </div>
      )}
      <a href="/motion/animals" target="_blank" rel="noreferrer">
        写实绘制 · 贴图与动物工坊 ↗
      </a>
    </div>
  );
}

export default memo(AnimalLibrary);
