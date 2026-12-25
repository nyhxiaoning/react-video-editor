"use client";
import { useLayoutEffect, useRef } from "react";
import { liveFlow } from "../../../motion/live-flow.mjs";
import { createPreview } from "./preview";

export function LivePanel({ api, nodes, breaks, status, report, stop }) {
  const host = useRef(null),
    runner = useRef(null);
  useLayoutEffect(() => {
    const el = host.current;
    const stage = api.stageBox.current.querySelector(".ms-stage").cloneNode(true);
    const elements = new Map([...stage.children].map((e) => [e.dataset.layer, e]));
    for (const e of elements.values()) e.removeAttribute("data-selected");
    el.replaceChildren(stage);
    const fit = () => {
      stage.style.transform =
        "scale(" +
        Math.min(el.clientWidth / api.doc.canvas.width, el.clientHeight / api.doc.canvas.height) +
        ")";
    };
    const resize = new ResizeObserver(fit);
    resize.observe(el);
    fit();
    const clips = nodes.filter((n) => n.actions.length);
    const players = clips.map((n) => {
      const members = new Map([...elements].filter(([id]) => n.ids.has(id)));
      return createPreview(
        { duration: n.end, layers: api.scene.layers.filter((l) => n.ids.has(l.id)) },
        members,
      );
    });
    const engine = liveFlow(clips, players, breaks, report);
    runner.current = engine;
    const index = clips.findIndex((n) => n.id === status.start);
    engine.fire(index < 0 ? 0 : index);
    let frame,
      last = performance.now();
    function tick(now) {
      engine.advance(Math.min(now - last, 100));
      last = now;
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      engine.dispose();
      resize.disconnect();
      players.forEach((p) => p.dispose());
    };
  }, [nodes]);
  const { entry, paused, ended } = status;
  return (
    <div className="live-panel">
      <strong>
        {ended ? "执行完成" : paused ? "已暂停" : "运行中"} · {Math.round(status.now || 0)} ms
      </strong>
      <div
        ref={host}
        className="live-stage"
        style={{ aspectRatio: api.doc.canvas.width + "/" + api.doc.canvas.height }}
      />
      <b>
        {entry?.name} · {entry?.kind}
      </b>
      <p>{entry?.detail}</p>
      {entry &&
        [...entry.states, ...entry.variables].map(([k, v], i) => (
          <code key={i}>
            {k} = {v}
          </code>
        ))}
      {!ended && (
        <>
          <button onClick={() => (paused ? runner.current.resume() : runner.current.pause())}>
            {paused ? "继续运行" : "暂停运行"}
          </button>
          <button onClick={() => runner.current.resume(true)}>运行到下一节点</button>
        </>
      )}
      <button onClick={stop}>结束调试</button>
      <p>点击节点上的圆点可随时切换断点，暂停会同时冻结所有分支。</p>
    </div>
  );
}
