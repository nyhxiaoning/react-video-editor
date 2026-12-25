"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { compileFlow } from "../../../motion/compile-flow.mjs";
import { createPreview } from "./preview";
import "./flow-debugger.css";

function Replay({ scene, events, stageBox }) {
  const host = useRef(null),
    player = useRef(null),
    row = useRef(null);
  const [time, setTime] = useState(0),
    [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false);
  const entry = events[index];
  useLayoutEffect(() => {
    setPlaying(false);
    const stage = stageBox.current.querySelector(".ms-stage").cloneNode(true);
    const nodes = new Map([...stage.children].map((n) => [n.dataset.layer, n]));
    for (const n of nodes.values()) n.removeAttribute("data-selected");
    host.current.replaceChildren(stage);
    const fit = () => {
      stage.style.transform =
        "scale(" +
        Math.min(
          host.current.clientWidth / scene.canvas.width,
          host.current.clientHeight / scene.canvas.height,
        ) +
        ")";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(host.current);
    fit();
    player.current = createPreview(
      scene,
      nodes,
      (t) => {
        setTime(t);
        setIndex(
          Math.max(
            0,
            events.findLastIndex((e) => e.at <= t),
          ),
        );
      },
      () => setPlaying(false),
    );
    return () => {
      observer.disconnect();
      player.current.dispose();
    };
  }, [scene]);
  useLayoutEffect(() => {
    row.current?.scrollIntoView({ block: "nearest" });
  }, [index]);
  function step(i) {
    player.current.pause();
    setPlaying(false);
    player.current.seek(events[i].at);
    setIndex(i);
  }
  function toggle() {
    if (playing) player.current.pause();
    else {
      if (time >= scene.duration) player.current.seek(0);
      player.current.play();
    }
    setPlaying(!playing);
  }
  return (
    <div className="fd-replay">
      <div className="fd-view">
        <div className="fd-screen" ref={host} />
        <input
          aria-label="调试播放头"
          type="range"
          min={0}
          max={scene.duration}
          value={time}
          onChange={(e) => {
            player.current.pause();
            setPlaying(false);
            player.current.seek(+e.target.value);
          }}
        />
        <div className="fd-row">
          <button onClick={toggle}>{playing ? "暂停回放" : "播放时间轴"}</button>
          <button disabled={!index} onClick={() => step(index - 1)}>
            上一步
          </button>
          <button disabled={index >= events.length - 1} onClick={() => step(index + 1)}>
            下一步
          </button>
          <code>
            {Math.round(time)} / {Math.round(scene.duration)} ms
          </code>
        </div>
        <p>
          {entry.name} · {entry.kind}　{entry.detail}
        </p>
        <div className="fd-state">
          {entry.states.length ? (
            entry.states.map(([k, v]) => (
              <code key={k}>
                {k} · {v}
              </code>
            ))
          ) : (
            <code>主状态 · 待机</code>
          )}
          {entry.variables.map(([k, v]) => (
            <code key={k}>
              {k} = {v}
            </code>
          ))}
        </div>
      </div>
      <div className="fd-log">
        <b>
          执行记录 · {index + 1} / {events.length}
        </b>
        {events.map((e, i) => (
          <button
            key={i}
            ref={i === index ? row : null}
            aria-current={i === index}
            onClick={() => step(i)}
          >
            <code>{Math.round(e.at)} ms</code>
            <strong>{e.kind}</strong>
            <span>
              {e.name} · {e.detail}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function FlowDebugger({ api, nodes, close, finish }) {
  const modal = useRef(null);
  const options = nodes.filter((n) => n.actions.length);
  const initial = options.find((n) => n.trigger) || options[0];
  const [plan, setPlan] = useState(() =>
    Array.isArray(api.doc.flowPlan) &&
    api.doc.flowPlan.length &&
    api.doc.flowPlan.every((c) => typeof c?.id === "string" && Number.isInteger(c.delay))
      ? api.doc.flowPlan
      : [{ id: initial.id, delay: 0 }],
  );
  const [run, setRun] = useState(null),
    [issue, setIssue] = useState("");
  useLayoutEffect(() => {
    const el = modal.current;
    el.showModal();
    return () => el.close();
  }, []);
  function update(next) {
    setRun(null);
    setIssue("");
    setPlan(next);
  }
  function generate() {
    try {
      setIssue("");
      const generated = compileFlow(api.doc, plan);
      if (JSON.stringify(plan) !== JSON.stringify(api.doc.flowPlan))
        api.change((d) => {
          d.flowPlan = structuredClone(plan);
        });
      setRun(generated);
    } catch (e) {
      setRun(null);
      setIssue(e.message);
    }
  }
  return (
    <dialog ref={modal} aria-label="积木调试器" className="flow-debug" onCancel={close}>
      <div className="fd-row">
        <strong>积木调试器</strong>
        <button className="fd-accent" onClick={generate}>
          生成时间轴
        </button>
        <button
          disabled={!run?.ran || api.rendering}
          onClick={() => api.exportFile("mp4", run.result)}
        >
          {api.rendering ? "渲染中…" : "导出 MP4"}
        </button>
        <button
          disabled={!run?.ran || api.doc.flowSource}
          onClick={() => {
            if (api.bake(run.result, plan)) finish();
          }}
        >
          应用到制作台
        </button>
        <button onClick={close}>关闭调试</button>
      </div>
      <div className="fd-layout">
        <div className="fd-plan">
          <b>触发顺序</b>
          <p>每一步等上一组动作全部完成后，再等待指定时间。也可以直接试播未绑定事件的节点。</p>
          {plan.map((cue, i) => (
            <div key={i}>
              <label>
                步骤 {i + 1}
                <select
                  value={cue.id}
                  onChange={(e) =>
                    update(plan.map((v, j) => (i === j ? { ...v, id: e.target.value } : v)))
                  }
                >
                  {!options.some((n) => n.id === cue.id) && (
                    <option value={cue.id}>请重新选择</option>
                  )}
                  {options.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} ·{" "}
                      {n.trigger === "click" ? "点击" : n.trigger === "hover" ? "移入" : "试播"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                等待 ms
                <input
                  type="number"
                  min="0"
                  max="60000"
                  value={cue.delay}
                  onChange={(e) =>
                    update(
                      plan.map((v, j) =>
                        i === j
                          ? { ...v, delay: e.target.value === "" ? "" : Number(e.target.value) }
                          : v,
                      ),
                    )
                  }
                />
              </label>
              <button
                disabled={plan.length === 1}
                onClick={() => update(plan.filter((_, j) => i !== j))}
              >
                移除步骤
              </button>
            </div>
          ))}
          <button onClick={() => update([...plan, { id: initial.id, delay: 0 }])}>
            ＋ 添加步骤
          </button>
        </div>
        {run ? (
          <Replay scene={run.scene} events={run.events} stageBox={api.stageBox} />
        ) : (
          <div className="fd-empty">选择触发对象，点击「生成时间轴」查看执行路径和视频预览。</div>
        )}
      </div>
      <footer>
        {issue ||
          api.error ||
          (api.doc.flowSource
            ? "当前已应用时间轴，请先在制作台恢复原编排再重新生成。"
            : run && !run.ran
              ? "所有步骤都被跳过，请检查进入状态。"
              : "应用后可编辑关键帧，点击制作台顶部「恢复原编排」可返回生成前的项目。")}
      </footer>
    </dialog>
  );
}
