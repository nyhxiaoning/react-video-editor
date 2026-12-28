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
import { alternatives, scheduleRows, editPlayback } from "../../../motion/flow-passes.mjs";
import { Field } from "./field";
import { samplePose } from "../../../motion/core.mjs";
import { compileBoard } from "../../../motion/compile-flow.mjs";
import { distribute, timingGroups } from "../../../motion/flow-timing.mjs";
import { createPreview } from "./preview";
import { ActionTimeline } from "./action-timeline";
import { BoardDivider } from "./board-divider";
import "./board-preview.css";

export const seconds = (ms) => +(ms / 1000).toFixed(3) + " s";

function Player({
  api,
  run,
  node,
  request,
  groups,
  close,
  large,
  enlarge,
  selected,
  selectAction,
  commitAction,
}) {
  const box = useRef(null),
    player = useRef(null),
    handled = useRef(null);
  const [time, setTime] = useState(0),
    [playing, setPlaying] = useState(false);
  const [snap, setSnap] = useState(true),
    [scale, setScale] = useState(1);
  const pending = useRef(null),
    targets = useRef(null),
    pendingTime = useRef(0);
  const [scrub, setScrub] = useState(null);
  const { scene, plays } = run;
  const [all, setAll] = useState(false);
  const [choice, choose] = useState(null);
  const editor = useRef(null);
  const passes = useMemo(() => plays.filter((p) => p.node.id === node.id), [plays, node.id]);
  const lanes = useMemo(() => scheduleRows(plays, all ? null : node.id), [plays, node.id, all]);
  const pass = passes.findLastIndex((p) => time >= p.at);
  const current = passes[Math.max(0, pass)];
  const span = current ? current.clip.end - current.clip.start : 0;
  const playingNames = lanes
    .filter((t) => t.play === current && t.start <= time && t.end > time)
    .map((t) => t.a.block || t.a.id);
  const round = choice?.node === node.id && choice.round <= passes.length ? choice.round : 1;
  const row =
    lanes.find(
      (t) => t.play.node.id === node.id && t.play.round === round && t.a.id === selected,
    ) ?? lanes.find((t) => t.play.node.id === node.id && t.play.round === round);
  function pick(t) {
    choose({ node: t.play.node.id, round: t.play.round });
    selectAction(t.a.id, t.play.node.id);
  }
  function changePass(t, patch, at = t.start) {
    if (!t.multiple && !t.play.clip.custom) {
      if (patch.start !== undefined)
        patch = { ...patch, start: Math.max(0, patch.start - t.play.at + t.play.node.start) };
      if (!commitAction(t.play.node, t.a.id, patch, false)) return false;
    } else if (
      !api.change((d) => {
        editPlayback(d, t, patch);
        compileBoard(d);
      })
    )
      return false;
    pending.current = at;
    return true;
  }
  useLayoutEffect(() => {
    const host = box.current,
      stage = api.stageBox.current.querySelector(".ms-stage").cloneNode(true);
    const nodes = new Map([...stage.children].map((el) => [el.dataset.layer, el]));
    for (const el of nodes.values()) el.removeAttribute("data-selected");
    targets.current = nodes;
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
    return () => observer.disconnect();
  }, [scene]);
  useLayoutEffect(() => {
    const p = createPreview(scene, targets.current, setTime, () => setPlaying(false));
    player.current = p;
    setPlaying(false);
    if (pending.current !== null) {
      p.seek(pending.current);
      pending.current = null;
    } else if (request && handled.current !== request && request.id === node.id && passes.length) {
      handled.current = request;
      p.seek(Math.max(0, passes[0].at + request.offset));
      p.play();
      setPlaying(true);
    }
    return () => {
      p.dispose();
    };
  }, [scene, request]);
  function seek(t) {
    player.current.pause();
    setPlaying(false);
    player.current.seek(t);
  }
  function draftPreview(next, cursor) {
    if (!next) {
      setScrub(null);
      player.current.seek(time);
      return;
    }
    const at = Math.max(0, cursor);
    // Sample only the requested frame during a drag. Rebuild Anime.js on commit.
    for (const layer of next.scene.layers) {
      const el = targets.current.get(layer.id);
      if (!el) continue;
      const pose = samplePose(layer.tracks, at);
      el.style.transform = `translate(${pose.x}px,${pose.y}px) rotate(${pose.rotate}deg) scale(${pose.scale})`;
      el.style.opacity = pose.opacity;
    }
    setScrub({ time: at, duration: next.scene.duration });
    pendingTime.current = at;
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
            {seconds(scrub?.time ?? time)} / {seconds(scrub?.duration ?? scene.duration)}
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
          max={scrub?.duration ?? scene.duration}
          value={scrub?.time ?? time}
          onChange={(e) => seek(+e.target.value)}
        />
        <div className="bp-row bp-stats">
          <button
            aria-label="时间吸附"
            aria-pressed={snap}
            title="吸附到动作边界、播放头和 100 ms 刻度 · Alt 临时关闭"
            onClick={() => setSnap(!snap)}
          >
            吸附
          </button>
          <button
            aria-label="时间轴缩放"
            title="切换时间轴倍率"
            onClick={() => setScale(scale === 8 ? 1 : scale * 2)}
          >
            {scale}×
          </button>
          <button
            aria-label="切换时间轴范围"
            title={all ? "切换到当前节点" : "切换到全部节点"}
            aria-pressed={all}
            onClick={() => setAll(!all)}
          >
            {all ? "全部节点" : "当前节点"}
          </button>
          {(row?.multiple || row?.play.clip.custom) && (
            <button
              className="pass-open"
              title="仅修改选中轮次"
              onClick={() => {
                seek(row.start);
                editor.current.showModal();
              }}
            >
              编辑第 {round} 次
            </button>
          )}
          <b>{node.name}</b>
          {current ? (
            <>
              <span>
                第 {Math.max(1, pass + 1)} / {passes.length} 次
              </span>
              <span>单次 {seconds(span)}</span>
              <span>
                {playingNames.join(" + ") ||
                  (pass < 0 ? "等待开始" : time >= current.at + span ? "已完成" : "间隔")}
              </span>
            </>
          ) : (
            <span>{groups.length ? "当前路径未触发" : "请添加动作"}</span>
          )}
        </div>
        {lanes.length > 0 && (
          <ActionTimeline
            doc={api.doc}
            inactive={all ? run.inactive : []}
            node={node}
            lanes={lanes}
            all={all}
            duration={all ? scene.duration : Math.max(...lanes.map((t) => t.end))}
            selected={row?.key}
            select={pick}
            selectNode={(id) => selectAction(null, id)}
            playhead={time}
            seek={seek}
            preview={draftPreview}
            snap={snap}
            scale={scale}
            commit={(t, patch) => changePass(t, patch, pendingTime.current)}
          />
        )}
        {(row?.multiple || row?.play.clip.custom) && (
          <dialog ref={editor} className="pass-editor" aria-label="单次播放设置">
            <div className="bp-row">
              <b>{node.name} · 单次播放</b>
              <button onClick={() => editor.current.close()}>完成</button>
            </div>
            <label>
              播放轮次
              <select
                aria-label="播放轮次"
                value={round}
                onChange={(e) => {
                  const t = lanes.find(
                    (t) =>
                      t.play.node.id === node.id &&
                      t.play.round === +e.target.value &&
                      t.a.id === row.a.id,
                  );
                  if (t) {
                    pick(t);
                    seek(t.start);
                  }
                }}
              >
                {passes.map((p) => (
                  <option key={p.round} value={p.round}>
                    第 {p.round} 次 · {seconds(p.clip.end - p.clip.start)}
                    {p.clip.custom ? " · 已修改" : ""}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="本次总时长 ms"
              type="number"
              value={+(row.play.clip.end - row.play.clip.start).toFixed(3)}
              onCommit={(span) => changePass(row, { span }, row.play.at)}
            />
            <label>
              选中积木
              <select
                aria-label="选中积木"
                value={row.a.id}
                onChange={(e) => {
                  const t = lanes.find((t) => t.play === row.play && t.a.id === e.target.value);
                  pick(t);
                  seek(t.start);
                }}
              >
                {row.play.clip.actions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              本次动作
              <select
                aria-label="本次动作"
                value={
                  api.doc.playEdits
                    ?.find((e) => e.node === node.id && e.round === round)
                    ?.actions.find((a) => a.id === row.a.id)?.effect || ""
                }
                onChange={(e) => changePass(row, { effect: e.target.value })}
              >
                <option value="">原动作</option>
                {alternatives.map((b) => (
                  <option key={b.name}>{b.name}</option>
                ))}
              </select>
            </label>
            <Field
              type="number"
              label="轮内开始 ms"
              value={+(row.start - row.play.at).toFixed(3)}
              onCommit={(v) => changePass(row, { start: row.play.at + v }, row.play.at + v)}
            />
            <Field
              type="number"
              label="动作时长 ms"
              value={+row.a.duration.toFixed(3)}
              onCommit={(duration) => changePass(row, { duration })}
            />
            <small>仅修改第 {round} 次。调整总时长会按比例缩放本轮动作。</small>
            {api.error && <div role="alert">{api.error}</div>}
            <button
              disabled={!row.play.clip.custom}
              onClick={() => changePass(row, { reset: true }, row.play.at)}
            >
              恢复本次默认设置
            </button>
          </dialog>
        )}
      </div>
    </>
  );
}

export function BoardPreview({
  api,
  node,
  request,
  close,
  preview,
  selected,
  selectAction,
  commitAction,
}) {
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
  const visits = run?.plays?.filter((p) => p.node.id === node.id).slice(0, repeat) ?? [];
  const duration = groups.length
    ? Math.round(
        (visits.length === repeat
          ? visits.reduce((s, p) => s + p.clip.end - p.clip.start, 0)
          : (node.end - node.start) * repeat) + delay,
      )
    : 0;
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
      {!large && <BoardDivider />}
      {run.error ? (
        <div className="bp-empty">{run.error}</div>
      ) : (
        <Player
          {...{
            api,
            node,
            run,
            request,
            groups,
            close,
            large,
            enlarge,
            selected,
            selectAction,
            commitAction,
          }}
        />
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
            if (
              api.change((d) => {
                distribute(d, node, +total);
                if (d.playEdits) d.playEdits = d.playEdits.filter((e) => e.node !== node.id);
              })
            )
              preview(node, 0);
          }}
        >
          {visits.some((p) => p.clip.custom) ? "重置各次并均分" : "均分动作时长"}
        </button>
        <small>
          {groups.length} 段 × {repeat} 次 · 等待 {delay} ms
        </small>
      </div>
    </div>
  );
}
