import { useLayoutEffect, useRef, useState } from "react";
import { dragTiming } from "../../../motion/flow-timing.mjs";
import { scheduleRows, editPlayback } from "../../../motion/flow-passes.mjs";
import { compileBoard } from "../../../motion/compile-flow.mjs";
import "./action-timeline.css";

const pct = (t, span) => (100 * t) / span + "%";
const label = (t) => +(t / 1000).toFixed(3) + "s";

export function ActionTimeline({
  doc,
  node,
  lanes,
  all,
  duration,
  inactive,
  selectNode,
  playhead,
  selected,
  select,
  seek,
  preview,
  commit,
  snap,
  scale,
}) {
  const surface = useRef(null),
    drag = useRef(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");

  const span = Math.max(500, Math.ceil((duration * 1.12) / 100) * 100);
  const rows = draft?.rows ?? lanes;
  const count = Math.max(1, ...rows.map((t) => t.lane + 1));
  const tick = span / (scale * 6);
  const unit = 10 ** Math.floor(Math.log10(tick));
  const step = [1, 2, 5, 10].find((n) => n * unit >= tick) * unit;
  const ticks = Array.from({ length: Math.ceil(span / step) }, (_, i) => i * step);
  const restore = useRef(preview);
  useLayoutEffect(() => {
    restore.current = preview;
  });
  useLayoutEffect(() => {
    if (drag.current || !selected) return;
    const area = surface.current.parentElement;
    const button = surface.current.querySelector(`[data-key="${CSS.escape(selected)}"]`);
    if (!button) return;
    const view = area.getBoundingClientRect(),
      rect = button.getBoundingClientRect();
    if (rect.top < view.top + 18) area.scrollTop += rect.top - view.top - 19;
    else if (rect.bottom > view.bottom) area.scrollTop += rect.bottom - view.bottom + 2;
    if (rect.left < view.left || rect.right > view.right)
      area.scrollLeft += rect.left - view.left - Math.max(0, (view.width - rect.width) / 2);
  }, [selected, scale, lanes]);
  useLayoutEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 3500);
    return () => clearTimeout(timer);
  }, [error]);
  function stop() {
    const d = drag.current;
    if (!d) return;
    cancelAnimationFrame(d.raf);
    drag.current = null;
    setDraft(null);
    restore.current(null);
  }
  useLayoutEffect(() => {
    function cancel(e) {
      if (!drag.current || (e.type === "keydown" && e.key !== "Escape")) return;
      e.preventDefault();
      e.stopPropagation();
      stop();
    }
    window.addEventListener("keydown", cancel, true);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", cancel, true);
      window.removeEventListener("blur", cancel);
      cancelAnimationFrame(drag.current?.raf);
    };
  }, [doc]);
  function start(e) {
    if (e.target.closest("[data-inactive]")) return;
    if (e.button !== 0 || !e.isPrimary || drag.current) return;
    const rect = surface.current.getBoundingClientRect();
    const item = lanes.find((t) => t.key === e.target.closest("[data-action]")?.dataset.key);
    e.preventDefault();
    surface.current.setPointerCapture(e.pointerId);
    setError("");
    const x = ((e.clientX - rect.left) * span) / rect.width;
    if (!item) {
      drag.current = { id: e.pointerId };
      seek(x);
      return;
    }
    const edge = e.target.dataset.edge;
    const guides = lanes.filter((t) => t !== item).flatMap((t) => [t.start, t.end]);
    if (playhead >= 0) guides.push(Math.round(playhead));
    drag.current = {
      id: e.pointerId,
      item,
      edge,
      x: e.clientX,
      ratio: span / rect.width,
      guides: [0, ...guides],
      grab: x - item.start,
    };
    select(item);
    seek(x);
  }
  function update(d, x, alt) {
    if (!d.item) {
      const rect = surface.current.getBoundingClientRect();
      seek(((x - rect.left) * span) / rect.width);
      return;
    }
    if (!d.result && Math.abs(x - d.x) < 2) return;
    const result = dragTiming(
      d.item,
      d.edge,
      (x - d.x) * d.ratio,
      d.guides,
      snap && !alt ? Math.min(50, 6 * d.ratio) : 0,
    );
    if (
      d.result?.start === result.start &&
      d.result.end === result.end &&
      d.result.snapped === result.snapped
    )
      return;
    d.result = result;
    const next = { ...doc };
    const cursor =
      d.edge === "right"
        ? Math.max(result.start, result.end - 1)
        : d.edge === "left"
          ? result.start
          : result.start + d.grab;
    try {
      editPlayback(next, d.item, result.patch);
      const run = compileBoard(next);

      d.valid = true;

      preview(run, cursor);
      setDraft({ ...result, rows: scheduleRows(run.plays, all ? null : node.id), cursor });
    } catch (err) {
      d.valid = false;
      d.error = err.message;
      preview(null);
      setDraft({
        ...result,
        error: err.message,
        rows: lanes.map((t) => (t === d.item ? { ...t, ...result } : t)),
      });
    }
  }
  function move(e) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    cancelAnimationFrame(d.raf);
    d.raf = requestAnimationFrame(() => update(d, e.clientX, e.altKey));
  }
  function finish(e) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    cancelAnimationFrame(d.raf);
    if (e.type === "pointerup" && d.item) {
      update(d, e.clientX, e.altKey);
      if (d.valid) {
        if (d.result.start !== d.item.start || d.result.end !== d.item.end)
          commit(d.item, d.result.patch);
      } else if (d.result) setError(d.error + " · 已恢复原时间");
    }
    stop();
  }
  const cursor = draft?.cursor ?? playhead;
  return (
    <div className="at-wrap">
      <div className="at-scroll">
        <div
          className="at-surface"
          aria-label="动作时间轴"
          ref={surface}
          style={{
            width: 100 * scale + "%",
            height: 20 + (count + inactive.length) * 26,
            backgroundSize: pct(step, span) + " 100%",
          }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onLostPointerCapture={finish}
        >
          <div className="at-ruler">
            {ticks.map((t) => (
              <span key={t} style={{ left: pct(t, span) }}>
                {label(t)}
              </span>
            ))}
          </div>
          {rows.map((row) => {
            const { a, start, end, lane, key, play, multiple } = row;
            const prefix =
              (all ? play.node.name + " · " : "") + (multiple ? "第 " + play.round + " 次 · " : "");
            return (
              <button
                key={key}
                data-key={key}
                data-node-id={play.node.id}
                data-round={play.round}
                data-custom={!!play.clip.custom}
                type="button"
                data-lane={lane % 2}
                data-action={a.id}
                aria-pressed={selected === key}
                data-running={cursor >= start && cursor < end}
                data-invalid={!!draft?.error && selected === key}
                title={
                  prefix +
                  (a.block || a.id) +
                  " · " +
                  label(start) +
                  " – " +
                  label(end) +
                  " · 拖动移动，两端调整时长"
                }
                style={{
                  left: pct(start, span),
                  width: pct(end - start, span),
                  top: 19 + 26 * lane,
                }}
                onClick={(e) => {
                  if (e.detail === 0) {
                    select(row);
                    seek(start);
                  }
                }}
              >
                <i data-edge="left" title="调整开始时间，保持结束时间" />
                <span>
                  {prefix}
                  {a.block || a.id} · {label(a.duration)}
                </span>
                <i data-edge="right" title="调整持续时长" />
              </button>
            );
          })}
          {inactive.map((n, i) => (
            <button
              type="button"
              data-inactive
              key={n.id}
              style={{ top: 19 + 26 * (count + i) }}
              onClick={() => selectNode(n.id)}
            >
              {n.name} · {n.actions.length ? "当前路径未触发" : "未添加动作"}
            </button>
          ))}
          {cursor >= 0 && cursor <= span && (
            <i className="at-head" style={{ left: pct(cursor, span) }} />
          )}
          {draft?.snapped != null && (
            <i className="at-guide" style={{ left: pct(draft.snapped, span) }} />
          )}
        </div>
      </div>
      {(draft || error) && (
        <output data-error={!!(error || draft?.error)}>
          {error ||
            draft?.error ||
            (draft.snapped != null ? "吸附 · " : "") +
              label(draft.start) +
              " – " +
              label(draft.end)}
        </output>
      )}
    </div>
  );
}
