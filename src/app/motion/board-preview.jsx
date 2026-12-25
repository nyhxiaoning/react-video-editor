"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  RiPlayFill,
  RiPauseFill,
  RiSkipBackMiniFill,
  RiFullscreenLine,
  RiFullscreenExitLine,
  RiDownloadLine,
  RiArrowDownSLine,
} from "@remixicon/react";
import { compileBoard } from "../../../motion/compile-flow.mjs";
import { distribute, timingGroups } from "../../../motion/flow-timing.mjs";
import { createPreview } from "./preview";
import "./board-preview.css";

export const seconds = (ms) => +(ms / 1000).toFixed(3) + " s";

function Player({ api, run, node, request, groups, close, large, enlarge }) {
  const box = useRef(null),
    player = useRef(null),
    handled = useRef(null);
  const [time, setTime] = useState(0),
    [playing, setPlaying] = useState(false);
  const { scene, events } = run;
  const passes = useMemo(
    () => events.filter((e) => e.id === node.id && e.kind === "播放"),
    [events, node.id],
  );
  const pass = passes.findLastIndex((e) => time >= e.at);
  const elapsed = pass < 0 ? -1 : time - passes[pass].at;
  const span = node.end - node.start;
  const active = groups.findIndex(
    (g) => elapsed >= g.start - node.start && elapsed < g.end - node.start,
  );
  useLayoutEffect(() => {
    const host = box.current,
      stage = api.stageBox.current.querySelector(".ms-stage").cloneNode(true);
    const nodes = new Map([...stage.children].map((el) => [el.dataset.layer, el]));
    for (const el of nodes.values()) el.removeAttribute("data-selected");
    host.replaceChildren(stage);
    const fit = () => {
      const ratio = Math.min(
        host.clientWidth / scene.canvas.width,
        host.clientHeight / scene.canvas.height,
      );
      stage.style.transform = "scale(" + ratio + ")";
      stage.style.left = (host.clientWidth - ratio * scene.canvas.width) / 2 + "px";
      stage.style.top = (host.clientHeight - ratio * scene.canvas.height) / 2 + "px";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    fit();
    const p = createPreview(scene, nodes, setTime, () => setPlaying(false));
    player.current = p;
    setPlaying(false);
    if (request && handled.current !== request && request.id === node.id && passes.length) {
      handled.current = request;
      p.seek(Math.max(0, passes[0].at + request.offset));
      p.play();
      setPlaying(true);
    }
    return () => {
      observer.disconnect();
      p.dispose();
    };
  }, [scene, request]);
  function seek(t) {
    player.current.pause();
    setPlaying(false);
    player.current.seek(t);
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
    <>
      <div className="bp-picture">
        <div ref={box} className="bp-stage" />
        <button
          className="bp-resize"
          title={large ? "还原预览" : "放大预览"}
          aria-label={large ? "还原预览" : "放大预览"}
          onClick={() => enlarge(!large)}
        >
          {large ? <RiFullscreenExitLine /> : <RiFullscreenLine />}
        </button>
      </div>
      <div className="bp-body">
        <div className="bp-row bp-controls">
          <button
            className="bp-play"
            aria-label={playing ? "暂停预览" : "播放全画布"}
            title={playing ? "暂停预览" : "播放全画布"}
            onClick={toggle}
          >
            {playing ? <RiPauseFill /> : <RiPlayFill />}
          </button>
          <button title="回到开头" aria-label="回到开头" onClick={() => seek(0)}>
            <RiSkipBackMiniFill />
          </button>
          <code>
            {seconds(time)} / {seconds(scene.duration)}
          </code>
          <button
            className="bp-download"
            aria-label="导出全画布 MP4"
            title="导出全画布 MP4"
            disabled={!run.ran || api.rendering}
            onClick={() => api.exportFile("mp4", run.result)}
          >
            <RiDownloadLine />
            {api.rendering ? "渲染中…" : "MP4"}
          </button>
          <button
            className="bp-apply"
            title="把全画布预览结果写入主时间轴，可恢复原编排"
            disabled={!run.ran}
            onClick={() => {
              if (api.bake(run.result, api.doc.flowPlan || [])) close();
            }}
          >
            应用到制作台
          </button>
        </div>
        <input
          aria-label="全画布播放头"
          type="range"
          min="0"
          max={scene.duration}
          value={time}
          onChange={(e) => seek(+e.target.value)}
        />
        <div className="bp-row bp-stats">
          <b>{node.name}</b>
          {passes.length ? (
            <>
              <span>
                第 {Math.max(1, pass + 1)} / {passes.length} 次
              </span>
              <span>单次 {seconds(span)}</span>
              <span>
                {active >= 0
                  ? groups[active].items.map((x) => x.a.block || x.a.id).join(" + ")
                  : pass < 0
                    ? "等待开始"
                    : elapsed >= span
                      ? "已完成"
                      : "间隔"}
              </span>
            </>
          ) : (
            <span>
              {groups.length ? "当前路径未触发，请检查条件或从这里调试" : "从动作库添加第一个动作"}
            </span>
          )}
        </div>
        <div className="bp-rail" aria-label="动作分布">
          {passes.map((event, i) => (
            <button
              key={i}
              title={"第 " + (i + 1) + " 次 · " + seconds(event.at)}
              onClick={() => seek(event.at)}
              style={{
                left: (event.at / scene.duration) * 100 + "%",
                width: (span / scene.duration) * 100 + "%",
              }}
              data-current={i === pass}
            >
              {groups.map((g, j) => (
                <i
                  key={j}
                  style={{
                    left: ((g.start - node.start) / span) * 100 + "%",
                    width: ((g.end - g.start) / span) * 100 + "%",
                  }}
                  data-active={i === pass && j === active}
                />
              ))}
            </button>
          ))}
          <em style={{ left: (time / scene.duration) * 100 + "%" }} />
        </div>
      </div>
    </>
  );
}

export function BoardPreview({ api, node, request, close, preview }) {
  const [large, enlarge] = useState(false);
  useLayoutEffect(() => {
    if (!large) return;
    function key(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        enlarge(false);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [large]);
  const [collapsed, collapse] = useState(false);
  const run = useMemo(() => {
    if (collapsed) return null;
    try {
      return compileBoard(api.doc);
    } catch (e) {
      return { error: e.message };
    }
  }, [api.doc, collapsed]);
  const groups = useMemo(() => timingGroups(node), [node]);
  const { repeat = 1, delay = 0 } = node.logic;
  const duration = groups.length ? Math.round((node.end - node.start) * repeat + delay) : 0;
  const [total, setTotal] = useState(duration);
  useLayoutEffect(() => setTotal(duration), [node.id, duration]);
  if (collapsed)
    return (
      <button className="bp-expand" onClick={() => collapse(false)}>
        展开全画布预览
      </button>
    );
  return (
    <div className="board-preview" data-large={large}>
      {run.error ? (
        <div className="bp-empty">{run.error}</div>
      ) : (
        <Player {...{ api, node, run, request, groups, close, large, enlarge }} />
      )}
      <div className="bp-fit">
        <div className="bp-row">
          <b>节点节奏</b>
          <button
            title="收起预览"
            aria-label="收起预览"
            onClick={() => {
              enlarge(false);
              collapse(true);
            }}
          >
            <RiArrowDownSLine />
          </button>
        </div>
        <label>
          总时长 ms
          <input
            type="number"
            aria-label="节点总时长 ms"
            min={1}
            value={total}
            onChange={(e) => setTotal(e.target.value)}
          />
        </label>
        <button
          title="按总时长均分各段。并行动作视为一段，等待只计一次"
          disabled={!duration || !total}
          onClick={() => {
            if (api.change((d) => distribute(d, node, +total))) preview(node, 0);
          }}
        >
          均分动作时长
        </button>
        <small>
          {groups.length} 段 × {repeat} 次 · 等待 {delay} ms
        </small>
      </div>
    </div>
  );
}
