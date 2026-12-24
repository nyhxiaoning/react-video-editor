"use client";
import { useMemo, useRef, useState } from "react";
import JSON5 from "json5";
import { toAnimeJS } from "../../../motion/anime-source.mjs";
import { normalize } from "../../../motion/schema.mjs";

export default function SourcePanel({ doc, apply, runtime, animationId, download, onError }) {
  const [scope, setScope] = useState("selected");
  const [draft, setDraft] = useState(null);
  const [copied, setCopied] = useState("");
  const recorded = useRef(false);
  const view = scope === "selected" && !animationId ? "all" : scope;
  const selected = view === "selected" ? animationId : undefined;
  const source = useMemo(() => toAnimeJS(doc, runtime), [doc, runtime]);
  const canonical = useMemo(
    () =>
      JSON.stringify(
        selected === undefined ? doc.animations : doc.animations.find((a) => a.id === selected),
        null,
        2,
      ),
    [doc, selected],
  );
  const baseline = view === "module" ? source : canonical;
  const current = draft?.base === baseline && draft.view === view ? draft : null;
  const code = current?.text ?? baseline;

  function edit(text) {
    try {
      let value, base;
      if (view === "module") {
        const marker = "export const project = ";
        const start = source.indexOf(marker) + marker.length;
        const end = start + JSON.stringify(doc, null, 2).length;
        if (!text.startsWith(source.slice(0, start)) || !text.endsWith(source.slice(end))) {
          throw new Error("请在 export const project 的对象内修改图层与动效参数");
        }
        value = JSON5.parse(text.slice(start, text.length - (source.length - end)));
        normalize(value);
        base = toAnimeJS(value, runtime);
      } else {
        value = JSON5.parse(text);
        const animations =
          selected === undefined
            ? value
            : doc.animations.map((a) => (a.id === selected ? value : a));
        normalize({ ...doc, animations });
        base = JSON.stringify(value, null, 2);
      }
      if (base !== baseline) {
        if (!apply(value, selected, !recorded.current, view === "module"))
          throw new Error("项目已变更，请检查当前参数");
        recorded.current = true;
      }
      setDraft({ text, base, view });
    } catch (err) {
      setDraft({ text, base: baseline, view, error: err.message });
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
    } catch {
      onError("复制失败，可手动选择源码复制。");
    }
  }
  return (
    <section id="ms-source-panel" className="ms-source" aria-label="Anime.js 源码">
      <div className="ms-source-tools">
        <strong>animation.mjs</strong>
        <select
          aria-label="源码范围"
          value={view}
          onChange={(e) => {
            setScope(e.target.value);
            setDraft(null);
          }}
        >
          {animationId && <option value="selected">所选动效参数</option>}
          <option value="all">全部动效参数</option>
          <option value="module">完整模块</option>
        </select>
        <button onClick={copy}>{copied === code ? "已复制" : "复制源码"}</button>
        <button
          disabled={!!current?.error}
          onClick={() => download("animation.mjs", new Blob([source], { type: "text/javascript" }))}
        >
          下载模块
        </button>
      </div>
      <>
        <textarea
          className="ms-source-input"
          aria-label="编辑动效源码"
          spellCheck={false}
          wrap="off"
          value={code}
          onFocus={() => {
            recorded.current = false;
          }}
          onChange={(e) => edit(e.target.value)}
        />
        {current?.error && (
          <div className="ms-source-problem" role="status">
            <span>尚未应用 · {current.error}</span>
            <button onClick={() => setDraft(null)}>还原草稿</button>
          </div>
        )}
      </>
    </section>
  );
}
