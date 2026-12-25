"use client";
import { Field } from "./field";
import { BranchEditor } from "./branch-editor";
import { flowNodes } from "../../../motion/flow.mjs";
import { reachableClips } from "../../../motion/routes.mjs";
import { createLogic } from "../../../motion/logic.mjs";
import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { captureObject, insertObject, members } from "../../../motion/object-blocks.mjs";
import { createPreview } from "./preview";

const key = "motion-object-blocks-v1";
const mime = "application/x-motion-object";

export function useObjects({
  doc,
  change,
  pause,
  select,
  position,
  setError,
  setMoveTogether,
  notice,
}) {
  const [objects, setObjects] = useState([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(saved))
        setObjects(
          saved.filter(
            (o) => typeof o?.name === "string" && o.layers?.length && Array.isArray(o.animations),
          ),
        );
    } catch {
      setError("无法读取本地对象库");
    }
  }, []);
  function store(next) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setObjects(next);
      return true;
    } catch {
      setError("对象未保存，请检查浏览器本地存储空间");
      return false;
    }
  }
  function insert(object, point) {
    pause();
    let id;
    if (
      change((d) => {
        id = insertObject(d, object, point);
      })
    ) {
      position.current = 0;
      select({ type: "layer", id });
      setMoveTogether(true);
      notice("已插入 " + object.name + " · 动作从 0 秒开始");
    }
  }
  return {
    objects,
    store,
    insert,
    mime,
    drop(e) {
      const object = objects.find((o) => o.name === e.dataTransfer.getData(mime));
      if (!object) return;
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      insert(object, {
        x: ((e.clientX - rect.left) * doc.canvas.width) / rect.width,
        y: ((e.clientY - rect.top) * doc.canvas.height) / rect.height,
      });
    },
  };
}

export function ObjectShelf({ api }) {
  const {
    doc,
    current,
    notice,
    objectsApi: { objects, store, insert },
  } = api;
  const [name, setName] = useState("");
  const layers = members(doc, current);
  function save() {
    const title = name.trim();
    if (objects.some((o) => o.name === title)) {
      notice("对象名称已使用");
      return;
    }
    if (store([captureObject(doc, current, title), ...objects])) {
      setName("");
      notice("已保存对象和关联动作");
    }
  }
  return (
    <div className="mb-cards mb-shelf">
      <h3>收藏当前对象</h3>
      <p>
        {current
          ? (current.group || current.id) + " · " + layers.length + " 个图层"
          : "请先选择对象"}
      </p>
      <div className="mb-save">
        <input
          aria-label="对象名称"
          placeholder="对象名称"
          maxLength={30}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button disabled={!current || !name.trim()} onClick={save}>
          收藏
        </button>
      </div>
      <p>收藏整组外观、动作和触发设置。跨对象联动需重新指定。</p>
      <h3>我的对象 · {objects.length}</h3>
      {objects.map((o) => (
        <div className="mb-piece" key={o.name}>
          <button
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(mime, o.name);
              e.dataTransfer.effectAllowed = "copy";
            }}
            onClick={() => insert(o)}
            title="点击居中插入，或拖到舞台"
          >
            <b>{o.name}</b>
            <small>
              {o.layers.length} 层 · {o.animations.length} 条动效
            </small>
          </button>
          <button
            aria-label={"删除对象 " + o.name}
            onClick={() => {
              if (confirm("从收藏中删除「" + o.name + "」？"))
                store(objects.filter((x) => x !== o));
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

const labels = { click: "点击", hover: "移入" };
export function EventShelf({ api }) {
  const { doc, current, change, pause, scene, stageBox } = api;
  const [open, setOpen] = useState(false);
  const all = flowNodes(doc).filter((n) => n.actions.length);
  const clips = all.filter((n) => n.trigger);
  const reachable = reachableClips(all);
  const node = all.find((n) => n.ids.has(current?.id));
  const layers = members(doc, current);
  const active = layers.find((l) => labels[l.trigger])?.trigger || "";
  const animated = !!node;
  const logic = node?.logic || {};
  function update(patch) {
    return change((d) => {
      for (const l of members(d, current)) l.logic = { ...logic, ...patch };
    });
  }
  function bind(trigger) {
    change((d) => {
      for (const l of members(d, current)) {
        if (trigger) l.trigger = trigger;
        else delete l.trigger;
      }
    });
  }
  return (
    <div className="mb-cards mb-shelf">
      <h3>触发对象</h3>
      <p>{current?.group || current?.id || "未选择对象"}</p>
      <div className="mb-mode">
        {["", "click", "hover"].map((t) => (
          <button key={t} disabled={!current} aria-pressed={active === t} onClick={() => bind(t)}>
            {labels[t] || "无事件"}
          </button>
        ))}
      </div>
      <p>
        {animated
          ? "触发时从头播放该对象或整组的已有动作。"
          : "先给对象添加动作，才能在预览中触发。"}
      </p>
      {current && animated && (
        <div className="mb-logic" key={current.id}>
          <h3>逻辑积木</h3>
          <label>
            触发条件
            <select
              value={logic.condition ?? "always"}
              onChange={(e) => update({ condition: e.target.value })}
            >
              <option value="always">每次重新开始</option>
              <option value="idle">空闲时才响应</option>
              <option value="once">每次预览仅一次</option>
            </select>
          </label>
          <div className="ms-pair">
            <Field
              label="等待 ms"
              type="number"
              value={logic.delay ?? 0}
              onCommit={(delay) => update({ delay })}
            />
            <Field
              label="播放次数"
              type="number"
              value={logic.repeat ?? 1}
              onCommit={(repeat) => update({ repeat })}
            />
          </div>
          <BranchEditor node={node} nodes={all} update={update} />
        </div>
      )}
      <button
        className="mb-try"
        disabled={!clips.length}
        onClick={() => {
          pause();
          setOpen(true);
        }}
      >
        交互预览 · {clips.length}
      </button>
      <p>事件随项目 JSON 保存。视频和时间轴仍按原有时间播放。</p>
      {clips.map((c) => (
        <button className="mb-event" key={[...c.ids][0]} onClick={() => api.choose([...c.ids][0])}>
          {labels[c.trigger]} · {c.name}
        </button>
      ))}
      {open && (
        <EventPreview
          scene={scene}
          clips={[...reachable]}
          stageBox={stageBox}
          close={() => setOpen(false)}
        />
      )}
    </div>
  );
}

export function EventPreview({ scene, clips, stageBox, close }) {
  const dialog = useRef(null),
    host = useRef(null),
    players = useRef([]);
  const [last, setLast] = useState("");
  const [states, setStates] = useState([]);
  const [values, setValues] = useState([]);
  const engine = useRef(null);
  function fire(i) {
    engine.current?.fire(i);
  }
  useLayoutEffect(() => {
    const stage = stageBox.current.querySelector(".ms-stage").cloneNode(true);
    const nodes = new Map([...stage.children].map((n) => [n.dataset.layer, n]));
    host.current.replaceChildren(stage);
    dialog.current.showModal();
    const resize = () => {
      const ratio = Math.min(
        host.current.clientWidth / scene.canvas.width,
        host.current.clientHeight / scene.canvas.height,
      );
      stage.style.transform = "scale(" + ratio + ")";
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host.current);
    resize();
    for (const n of nodes.values()) {
      n.removeAttribute("data-selected");
      n.style.pointerEvents = "none";
    }
    players.current = clips.map((clip, i) => {
      const subset = new Map([...nodes].filter(([id]) => clip.ids.has(id)));
      for (const n of subset.values()) {
        if (!clip.trigger) continue;
        n.style.pointerEvents = "auto";
        n.style.cursor = "pointer";
        n.onclick = () => {
          if (clip.trigger === "click") fire(i);
        };
        n.onpointerenter = (e) => {
          if (clip.trigger === "hover" && !clip.ids.has(e.relatedTarget?.dataset?.layer)) fire(i);
        };
      }
      const layers = scene.layers.filter((l) => clip.ids.has(l.id));
      const p = createPreview({ duration: clip.end, layers }, subset, undefined, () =>
        engine.current?.complete(i),
      );
      p.seek(clip.start);
      // An entrance can hide the entire hit area. Show its first visible pose while idle.
      if ([...subset.values()].every((n) => Number(n.style.opacity) === 0)) {
        const visible = layers.flatMap((l) => l.tracks.opacity || []).filter((s) => s.to > 0);
        if (visible.length) p.seek(Math.min(...visible.map((s) => s.end)));
      }
      return p;
    });
    engine.current = createLogic(clips, players.current, setLast, globalThis, setValues, (e) =>
      setStates(e.states),
    );
    return () => {
      engine.current.dispose();
      observer.disconnect();
      players.current.forEach((p) => p.dispose());
      dialog.current?.close();
    };
  }, []);
  return (
    <dialog ref={dialog} className="mb-dialog" onCancel={close} aria-label="交互预览">
      <div className="mb-title">
        <b>{last || "点击或移入对象试播"}</b>
        <button onClick={close}>关闭预览</button>
      </div>
      {states.length > 0 && (
        <div className="flow-values">
          {states.map(([k, v]) => (
            <code key={k}>
              {k} · {v}
            </code>
          ))}
        </div>
      )}
      {values.length > 0 && (
        <div className="flow-values">
          {values.map(([key, value]) => (
            <code key={key}>
              {key} = {value}
            </code>
          ))}
        </div>
      )}
      <div ref={host} className="mb-screen" />
      <div className="mb-triggers">
        {clips.map(
          (c, i) =>
            c.trigger && (
              <button key={i} onClick={() => fire(i)}>
                {labels[c.trigger]} · {c.name}
              </button>
            ),
        )}
      </div>
    </dialog>
  );
}
