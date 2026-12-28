import { useLayoutEffect, useRef } from "react";
import { timingGroups } from "../../../motion/flow-timing.mjs";
import { Field } from "./field";

const dragType = "application/x-motion-action-order";
export function actionDrag(node, action, commit) {
  return {
    draggable: true,
    onDragStart(e) {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData(dragType, JSON.stringify([node.id, action.id]));
    },
    onDragOver(e) {
      if (!e.dataTransfer.types.includes(dragType)) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.dataset.drop = "true";
    },
    onDragLeave(e) {
      delete e.currentTarget.dataset.drop;
    },
    onDrop(e) {
      delete e.currentTarget.dataset.drop;
      const data = e.dataTransfer.getData(dragType);
      if (!data) return;
      e.preventDefault();
      e.stopPropagation();
      let source;
      try {
        source = JSON.parse(data);
      } catch {
        return;
      }
      if (!Array.isArray(source)) return;
      const [owner, id] = source;
      if (owner === node.id && id !== action.id) commit(node, id, { moveTo: action.id });
    },
  };
}

export function ActionEditor({ node, selected, choose, commit }) {
  const list = useRef(null);
  const items = timingGroups(node).flatMap((g) => g.items.map((t, i) => ({ ...t, parallel: i > 0 })));
  const index = Math.max(
    0,
    items.findIndex((t) => t.a.id === selected),
  );
  const { a, start, parallel } = items[index];
  const edit = (patch) => commit(node, a.id, patch);
  useLayoutEffect(() => {
    const row = list.current.children[index];
    const area = list.current;
    const bounds = area.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    if (rect.top < bounds.top) area.scrollTop += rect.top - bounds.top;
    else if (rect.bottom > bounds.bottom) area.scrollTop += rect.bottom - bounds.bottom;
  }, [index, a.id]);
  return (
    <div className="action-editor">
      <div className="action-title">
        <b>动作编排</b>
        <small>拖动排序</small>
      </div>
      <div className="action-list" ref={list}>
        {items.map((t) => (
          <button
            key={t.a.id}
            type="button"
            {...actionDrag(node, t.a, commit)}
            aria-pressed={a.id === t.a.id}
            title={t.a.id + " · " + t.start + " – " + t.end + " ms"}
            onClick={() => choose(node, t.a.id, t.start - node.start)}
          >
            <span>
              {t.parallel ? "∥" : "⠿"} {t.a.block || t.a.id}
            </span>
            <small>{t.start} ms</small>
          </button>
        ))}
      </div>
      <div className="action-fields" key={a.id}>
        <Field
          label="开始时间 ms"
          type="number"
          value={start}
          onCommit={(start) => edit({ start })}
        />
        <Field
          label="持续时长 ms"
          type="number"
          value={a.duration}
          onCommit={(duration) => edit({ duration })}
        />
      </div>
      <div className="action-mode">
        <button disabled={!index} aria-pressed={!parallel} onClick={() => edit({ mode: "after" })}>
          顺接
        </button>
        <button
          disabled={!index}
          aria-pressed={parallel}
          onClick={() => edit({ mode: "parallel" })}
        >
          并行
        </button>
        <button
          disabled={!index}
          aria-label="上移动作"
          onClick={() => edit({ moveTo: items[index - 1].a.id })}
        >
          ↑
        </button>
        <button
          disabled={index === items.length - 1}
          aria-label="下移动作"
          onClick={() => edit({ moveTo: items[index + 1].a.id })}
        >
          ↓
        </button>
      </div>
      <small>
        {!index ? "首个动作" : parallel ? "与前一段并行" : "接在前一段之后"} · {start} –{" "}
        {items[index].end} ms
      </small>
    </div>
  );
}
