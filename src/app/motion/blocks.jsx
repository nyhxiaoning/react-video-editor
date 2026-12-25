"use client";
import { useEffect, useRef, useState } from "react";
import {
  RiArrowUpLine,
  RiArrowDownLine,
  RiDeleteBinLine,
  RiSaveLine,
  RiPlayFill,
  RiFileCopyLine,
} from "@remixicon/react";
import {
  blocks,
  attach,
  moveBlock,
  resizeBlock,
  sequence,
  recipeOf,
} from "../../../motion/blocks.mjs";
import { useObjects, ObjectShelf, EventShelf } from "./object-blocks";
import { FlowBoard } from "./flow-board";
import { Field } from "./field";
import "./blocks.css";

const storeKey = "motion-block-recipes-v1";
const transfer = "application/x-motion-action";
const colors = {
  快捷组合: "#f8d87f",
  入场: "#96d5fc",
  强调: "#ffbc83",
  循环: "#c2ed8e",
  退场: "#d6b8ff",
  我的组合: "#80ded1",
};
function preview(e, item) {
  const node = e.currentTarget.querySelector("i");
  node.getAnimations().forEach((a) => a.cancel());
  for (const step of item.steps) {
    for (const [prop, pair] of Object.entries(step.props)) {
      const values = [pair.from, ...(pair.keyframes || []).map((k) => k.value), pair.to];
      const key = prop === "x" || prop === "y" ? "translate" : prop;
      const frames = values.map((v, i) => ({
        offset: i === 0 ? 0 : i === values.length - 1 ? 1 : pair.keyframes[i - 1].at / 100,
        [key]:
          prop === "rotate"
            ? v + "deg"
            : prop === "x"
              ? v * 0.125 + "px 0"
              : prop === "y"
                ? "0 " + v * 0.14 + "px"
                : v,
      }));
      node.animate(frames, {
        duration: step.duration,
        delay: step.start,
        easing: step.ease === "linear" ? "linear" : "ease-in-out",
      });
    }
  }
}

export function useBlocks({
  bake,
  exportFile,
  rendering,
  travel,
  history,
  error,
  scene,
  stageBox,
  setMoveTogether,
  doc,
  layer,
  animation,
  change,
  select,
  position,
  keepPlaying,
  setPlaying,
  seek,
  pause,
  setError,
  togglePlay,
}) {
  const [mode, setMode] = useState("after"),
    [scope, setScope] = useState(false);
  const [saved, setSaved] = useState([]),
    [msg, notice] = useState("");
  const objectsApi = useObjects({
    doc,
    change,
    pause,
    select,
    position,
    setError,
    setMoveTogether,
    notice,
  });
  const drag = useRef(null);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storeKey) || "[]");
      if (Array.isArray(data)) setSaved(data);
    } catch {}
  }, []);
  function store(data) {
    try {
      localStorage.setItem(storeKey, JSON.stringify(data));
      setSaved(data);
      return true;
    } catch {
      setError("浏览器存储不可用，组合未保存");
      return false;
    }
  }
  const current = layer || doc.layers.find((l) => animation?.targets.includes(l.id));
  const group = animation?.block ? animation.targets.length > 1 : scope;
  function resolve(l, whole) {
    return !l
      ? []
      : whole && l.group
        ? doc.layers.filter((x) => x.group === l.group).map((x) => x.id)
        : [l.id];
  }
  const targets = animation?.block ? animation.targets : resolve(current, group);
  const items = sequence(doc, targets);
  function choose(id, whole = group) {
    setScope(whole);
    select({ type: "layer", id });
    notice("");
  }
  function apply(item, ids = targets, where = mode) {
    if (!ids.length) {
      setError("请先选择图层");
      return;
    }
    pause();
    let result;
    if (
      change((next) => {
        result = attach(next, ids, item, where, Math.round(position.current));
      })
    ) {
      select({ type: "animation", id: result.id });
      position.current = result.start;
      keepPlaying.current = auto;
      setPlaying(auto);
      notice(
        result.shift > 0
          ? "属性冲突，已顺延 " + Math.round(result.shift) + " ms"
          : "已添加 · " + item.name,
      );
    }
  }
  function remove(a) {
    if (
      change((d) => {
        d.animations = d.animations.filter((x) => x.id !== a.id);
      })
    ) {
      choose(current.id);
    }
  }
  function focus(a) {
    select({ type: "animation", id: a.id });
    seek(a.start);
  }
  function reorder(from, to) {
    if (from === to || from < 0 || to < 0 || to >= items.length) return;
    if (change((d) => moveBlock(d, items, from, to))) {
      select({ type: "animation", id: items[from].id });
      notice("已按新顺序连续排列");
    }
  }
  const dropProps = {
    onDragOver: (e) => {
      if (
        e.dataTransfer.types.includes(transfer) ||
        e.dataTransfer.types.includes(objectsApi.mime)
      ) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }
    },
    onDrop: (e) => {
      if (e.dataTransfer.types.includes(objectsApi.mime)) return objectsApi.drop(e);
      const name = e.dataTransfer.getData(transfer);
      if (!name) return;
      e.preventDefault();
      const item = [...blocks, ...saved].find((r) => r.name === name);
      const target = doc.layers.find(
        (l) => l.id === e.target.closest("[data-layer]")?.dataset.layer,
      );
      if (item) apply(item, target ? resolve(target, group) : targets);
    },
  };
  function play() {
    seek(items[0].start);
    togglePlay();
  }
  return {
    objectsApi,
    bake,
    exportFile,
    rendering,
    travel,
    history,
    error,
    stageBox,
    scene,
    pause,
    auto,
    setAuto,
    current,
    targets,
    group,
    choose,
    items,
    mode,
    setMode,
    saved,
    store,
    apply,
    msg,
    notice,
    dropProps,
    reorder,
    remove,
    focus,
    play,
    animation,
    change,
    doc,
    drag,
  };
}

export function BlockLibrary({ api }) {
  const { current, group, choose, mode, setMode, saved, store, apply, msg, doc } = api;
  const [board, setBoard] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("board") === "1",
  );
  const [tab, setTab] = useState("动作");
  const [query, search] = useState("");
  const options = [...blocks, ...saved].filter((r) => (r.category + r.name).includes(query.trim()));
  return (
    <div className="ms-block-library">
      <div className="mb-target">
        <select
          aria-label="积木目标"
          value={current?.id || ""}
          onChange={(e) => choose(e.target.value)}
        >
          {!current && <option value="">请先选择图层</option>}
          {doc.layers.map((l) => (
            <option key={l.id}>{l.id}</option>
          ))}
        </select>
        <div className="mb-mode">
          {["对象", "动作", "事件"].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                api.notice("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "动作" && (
          <>
            {current?.group && (
              <label>
                <input
                  type="checkbox"
                  checked={group}
                  onChange={(e) => choose(current.id, e.target.checked)}
                />{" "}
                同步应用到整组
              </label>
            )}
            <div className="mb-mode">
              {[
                ["after", "顺接"],
                ["along", "并行"],
                ["cursor", "播放头"],
              ].map(([id, text]) => (
                <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
                  {text}
                </button>
              ))}
            </div>
            <small>
              {
                {
                  after: "接在目标已有动作之后",
                  along: "与上一块同时开始，同属性自动顺延",
                  cursor: "从当前时间开始，同属性自动顺延",
                }[mode]
              }
            </small>
            <label>
              <input
                type="checkbox"
                checked={api.auto}
                onChange={(e) => api.setAuto(e.target.checked)}
              />{" "}
              添加后自动播放
            </label>
            <input
              type="search"
              aria-label="搜索动作"
              placeholder="搜索动作或组合"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </>
        )}
      </div>
      {tab === "对象" ? (
        <ObjectShelf api={api} />
      ) : tab === "事件" ? (
        <EventShelf api={api} />
      ) : (
        <div className="mb-cards">
          {["我的组合", "快捷组合", "入场", "强调", "循环", "退场"].map((cat) => {
            const list = options.filter((r) => r.category === cat);
            if (!list.length) return null;
            return (
              <section key={cat} style={{ "--tone": colors[cat] }}>
                <h3>
                  {cat} · {list.length}
                </h3>
                <div>
                  {list.map((item) => (
                    <div className="mb-tile" key={item.name}>
                      <button
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(transfer, item.name);
                          e.dataTransfer.effectAllowed = "copy";
                        }}
                        onMouseEnter={(e) => preview(e, item)}
                        onFocus={(e) => preview(e, item)}
                        title={item.name + " · 点击添加或拖到舞台对象"}
                        onClick={() => apply(item)}
                      >
                        <i />
                        <span>{item.name}</span>
                        <small>
                          {
                            +(
                              Math.max(...item.steps.map((s) => s.start + s.duration)) / 1000
                            ).toFixed(2)
                          }{" "}
                          s{item.steps.length > 1 ? " · " + item.steps.length + " 块" : ""}
                        </small>
                      </button>
                      {cat === "我的组合" && (
                        <button
                          className="mb-remove"
                          aria-label={"删除组合 " + item.name}
                          onClick={() => {
                            if (confirm("删除组合「" + item.name + "」？"))
                              store(saved.filter((s) => s !== item));
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          {!options.length && <small>没有匹配的动作</small>}
        </div>
      )}
      <button
        className="flow-open"
        onClick={() => {
          api.pause();
          setBoard(true);
        }}
      >
        打开编排画布 ↗
      </button>
      {board && <FlowBoard api={api} close={() => setBoard(false)} />}
      <div className="mb-status" role="status">
        {msg ||
          (tab === "对象"
            ? "点击居中插入 · 拖放定位"
            : tab === "事件"
              ? "在交互预览中测试事件"
              : "悬停预览 · 点击添加 · 拖到舞台")}
      </div>
    </div>
  );
}

export function Program({ api }) {
  const {
    items,
    animation,
    focus,
    reorder,
    remove,
    apply,
    change,
    saved,
    store,
    notice,
    play,
    drag,
  } = api;
  const [name, setName] = useState("");
  const save = () => {
    const title = name.trim();
    if (!title || [...blocks, ...saved].some((b) => b.name === title)) {
      notice("请填写未使用的组合名");
      return;
    }
    if (store([recipeOf(items, title), ...saved])) {
      setName("");
      notice("已保存到我的组合");
    }
  };
  return (
    <section className="mb-program">
      <div className="mb-title">
        <b>动作序列 · {items.length}</b>
        <button disabled={!items.length} onClick={play}>
          <RiPlayFill />
          从头播放
        </button>
      </div>
      {!items.length ? (
        <p>从左侧选择动作，已有普通轨道将保留。</p>
      ) : (
        <>
          <div className="mb-chain">
            {items.map((a, i) => (
              <div
                key={a.id}
                className="mb-piece"
                data-active={a.id === animation?.id}
                style={{
                  "--tone": colors[blocks.find((b) => b.name === a.block)?.category] || "#80ded1",
                }}
                draggable
                onDragStart={(e) => {
                  drag.current = i;
                  e.dataTransfer.setData("text/plain", a.id);
                }}
                onDragEnd={() => (drag.current = null)}
                onDragOver={(e) => {
                  if (drag.current !== null) e.preventDefault();
                }}
                onDrop={(e) => {
                  if (drag.current !== null) {
                    e.preventDefault();
                    reorder(drag.current, i);
                    drag.current = null;
                  }
                }}
              >
                <button onClick={() => focus(a)}>
                  <b>{a.block}</b>
                  <small>
                    {+(a.start / 1000).toFixed(3)} s · {a.duration} ms
                  </small>
                </button>
                <button aria-label="上移积木" disabled={!i} onClick={() => reorder(i, i - 1)}>
                  <RiArrowUpLine />
                </button>
                <button
                  aria-label="下移积木"
                  disabled={i === items.length - 1}
                  onClick={() => reorder(i, i + 1)}
                >
                  <RiArrowDownLine />
                </button>
                <button
                  aria-label="重复积木"
                  onClick={() => apply(recipeOf([a], a.block), undefined, "after")}
                >
                  <RiFileCopyLine />
                </button>
                <button aria-label="移除积木" onClick={() => remove(a)}>
                  <RiDeleteBinLine />
                </button>
              </div>
            ))}
          </div>
          <small>拖动排序会将序列改为顺接</small>
          {animation?.block && (
            <Field
              label="时长 ms · 联动后续积木"
              type="number"
              value={animation.duration}
              onCommit={(n) => change((d) => resizeBlock(d, animation.id, n))}
            />
          )}
          <div className="mb-save">
            <input
              placeholder="组合名称"
              aria-label="组合名称"
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
            />
            <button onClick={save} disabled={!name.trim()}>
              <RiSaveLine />
              保存
            </button>
          </div>
        </>
      )}
    </section>
  );
}
