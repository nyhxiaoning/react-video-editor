import {
  visibleLine,
  dialogueKey,
  objectLine,
  objectKind,
  multi,
  tailPoint,
  align,
  stack,
  groupKey,
  matchingActor,
} from "./composition.mjs";
import {
  RiEyeLine,
  RiEyeOffLine,
  RiLockLine,
  RiLockUnlockLine,
  RiArrowUpLine,
  RiArrowDownLine,
} from "@remixicon/react";
import { Field } from "../field";
import { useRef, useState, useLayoutEffect, useEffect } from "react";

export function layoutSlot(p, key, index) {
  if (key === "caption") return [p, "captionLayout"];
  if (groupKey(key) === "bubble")
    return [p.lines[objectLine(key, index)], objectKind(key) === "text" ? "textLayout" : "layout"];
  if (key.startsWith("prop")) return [p.props[+key.slice(4)], "layout"];
  if (key.startsWith("label")) return [p.labels[+key.slice(5)], "layout"];
  return [p.cast[+key.slice(5)], "layout"];
}
export function layoutNames(page, current) {
  const names = {};
  if (page.caption.trim()) names.caption = "分镜旁白";
  page.cast.forEach((c, i) => {
    if (c.enabled) names["actor" + i] = i > 1 ? "角色 " + (i + 1) : i ? "右侧角色" : "左侧角色";
  });
  page.lines.forEach((l, i) => {
    if (!visibleLine(page, i, current) || !l.text.trim()) return;
    names[dialogueKey(page, "bubble", i)] = multi(page)
      ? "气泡 " + (i + 1) + " · " + l.text.slice(0, 8)
      : "整组气泡";
    names[dialogueKey(page, "text", i)] = multi(page) ? "对白文字 " + (i + 1) : "对白文字";
  });
  page.props?.forEach((item, i) => (names["prop" + i] = item.name + " · " + (i + 1)));
  page.labels?.forEach((l, i) => (names["label" + i] = "文字 " + (i + 1)));
  return names;
}

export function Layout({ model, time, page, current, selected, choose, edit, pause, snap }) {
  const canvas = useRef(null),
    gesture = useRef(null);
  const [drag, update] = useState(null);
  const order = stack(page);
  const locked = (k) => page.locked?.includes(groupKey(k));
  const boxes = (
    model?.boxes
      .filter((b) => b.line === undefined || visibleLine(page, b.line, current))
      .map((b) => (b.line === undefined ? b : { ...b, key: dialogueKey(page, b.key, b.line) })) ??
    []
  ).sort((a, b) => order.indexOf(groupKey(a.key)) - order.indexOf(groupKey(b.key)));
  const names = layoutNames(page, current);
  const active = drag?.next ?? boxes.find((b) => b.key === selected);
  const tip = drag?.tip ?? active?.tail?.tip;
  useLayoutEffect(() => {
    if (model) model.draw(canvas.current, time, drag);
  }, [model, time, drag]);
  function cancel() {
    gesture.current = null;
    update(null);
  }
  useEffect(() => {
    function esc(e) {
      if (e.key === "Escape") cancel();
    }
    window.addEventListener("keydown", esc);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", esc);
      window.removeEventListener("blur", cancel);
    };
  }, []);
  function start(e) {
    if (!e.isPrimary || e.button !== 0 || !model) return;
    const rect = canvas.current.getBoundingClientRect();
    const x = (1120 * (e.clientX - rect.left)) / rect.width,
      y = (720 * (e.clientY - rect.top)) / rect.height;
    const handle = e.target.dataset.handle;
    const hits = boxes.filter(
      (b) => !locked(b.key) && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
    );
    const top = hits.at(-1);
    const hit =
      multi(page) && top?.line != null && objectKind(top.key) === "text" && selected !== top.key
        ? (hits.find((b) => b.key === dialogueKey(page, "bubble", top.line)) ?? top)
        : top;
    const box = handle ? active : (hits.find((b) => b.key === selected) ?? hit);
    e.currentTarget.focus({ preventScroll: true });
    pause();
    choose(box?.key || "");
    if (!box || locked(box.key)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { box, id: e.pointerId, x, y, rect, handle };
  }
  function move(e) {
    const d = gesture.current;
    if (d?.id !== e.pointerId) return;
    const { box: b, rect, handle } = d;
    const dx = (1120 * (e.clientX - rect.left)) / rect.width - d.x,
      dy = (720 * (e.clientY - rect.top)) / rect.height - d.y;
    const next = { ...b };
    if (handle === "tip") {
      const x = b.tail.tip.x + dx / b.scale,
        y = b.tail.tip.y + dy / b.scale;
      d.tip = tailPoint({ x, y }, b.tail.w, b.tail.h);
      update({ box: b, next, tip: d.tip });
      return;
    }
    let guides;
    if (handle) {
      const left = handle.includes("w"),
        top = handle.includes("n");
      const ratio =
        1 + ((left ? -dx : dx) * b.w + (top ? -dy : dy) * b.h) / (b.w * b.w + b.h * b.h);
      next.scale = Math.min(4, Math.max(0.2, b.scale * ratio));
      next.w = (b.w * next.scale) / b.scale;
      next.h = (b.h * next.scale) / b.scale;
      if (left) next.x += b.w - next.w;
      if (top) next.y += b.h - next.h;
    } else {
      next.x += dx;
      next.y += dy;
      if (snap && !e.altKey)
        guides = align(
          next,
          boxes.filter(
            (o) =>
              o.key !== b.key &&
              !(
                objectKind(b.key) === "bubble" &&
                o.line === b.line &&
                objectKind(o.key) === "text"
              ),
          ),
          (6 * 1120) / rect.width,
        );
    }
    next.x = Math.min(1096, Math.max(24 - next.w, next.x));
    next.y = Math.min(696, Math.max(24 - next.h, next.y));
    d.next = next;
    update({ box: b, next, guides });
  }
  function end(e) {
    const d = gesture.current;
    if (d?.id !== e.pointerId) return;
    const { box, next } = d;
    if (d.tip) edit((p) => (p.lines[box.line].tail = d.tip));
    if (
      next &&
      Math.abs(next.x - box.x) + Math.abs(next.y - box.y) + Math.abs(next.w - box.w) > 0.5
    ) {
      edit((p) => {
        const [owner, field] = layoutSlot(p, box.key, current);
        const prev = owner[field];
        writeLayout(p, box.key, current, {
          x: (prev?.x ?? 0) + next.x - box.x,
          y: (prev?.y ?? 0) + next.y - box.y,
          scale: next.scale,
        });
      });
    }
    cancel();
  }
  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => {
        if (gesture.current && (e.ctrlKey || e.metaKey || ["Backspace", "Delete"].includes(e.key)))
          e.preventDefault();
      }}
      className="comic-stage"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onLostPointerCapture={cancel}
    >
      <canvas ref={canvas} width={1120} height={720} aria-label="漫画布局画布" />
      {drag?.guides?.x != null && (
        <span className="snap-x" style={{ left: drag.guides.x / 11.2 + "%" }} />
      )}
      {drag?.guides?.y != null && (
        <span className="snap-y" style={{ top: drag.guides.y / 7.2 + "%" }} />
      )}
      {active && !locked(active.key) && (
        <div
          className="comic-box"
          style={{
            left: active.x / 11.2 + "%",
            top: active.y / 7.2 + "%",
            width: active.w / 11.2 + "%",
            height: active.h / 7.2 + "%",
          }}
        >
          <b>
            {names[active.key]} · {Math.round(active.scale * 100)}%
          </b>
          {tip && (
            <i
              title="拖动气泡尾部"
              data-handle="tip"
              style={{
                left: (tip.x * active.scale * 100) / active.w + "%",
                top: (tip.y * active.scale * 100) / active.h + "%",
              }}
            />
          )}
          {["nw", "ne", "sw", "se"].map((h) => (
            <i key={h} data-handle={h} />
          ))}
        </div>
      )}
    </div>
  );
}

export function PositionControls({ page, current, names, selected, choose, edit }) {
  const k = names[selected] ? selected : Object.keys(names)[0];
  if (!k) return null;
  const [owner, field] = layoutSlot(page, k, current);
  const offset = owner[field] ?? { x: 0, y: 0, scale: 1 };
  function change(name, value) {
    if (!Number.isFinite(value)) return false;
    const next =
      name === "scale"
        ? Math.min(400, Math.max(20, value)) / 100
        : Math.min(1120, Math.max(-1120, value));
    edit((p) => writeLayout(p, k, current, { ...offset, [name]: next }));
    choose(k);
    return true;
  }
  return (
    <div className="position-controls">
      <h3>对象布局</h3>
      <select
        data-object-picker=""
        aria-label="布局对象"
        value={k}
        onChange={(e) => choose(e.target.value)}
      >
        {Object.entries(names).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <fieldset disabled={page.locked?.includes(groupKey(k))}>
        <div className="row">
          <Field
            type="number"
            label="水平偏移 px"
            value={Math.round(offset.x)}
            onCommit={(v) => change("x", v)}
          />
          <Field
            type="number"
            label="垂直偏移 px"
            value={Math.round(offset.y)}
            onCommit={(v) => change("y", v)}
          />
        </div>
        <Field
          type="number"
          label="缩放 %"
          value={Math.round(offset.scale * 100)}
          onCommit={(v) => change("scale", v)}
        />
        <button className="wide" onClick={() => edit((p) => writeLayout(p, k, current, null))}>
          恢复默认布局
        </button>
        {groupKey(k) === "bubble" && page.lines[objectLine(k, current)].style !== "旁白" && (
          <button
            className="wide"
            onClick={() => edit((p) => delete p.lines[objectLine(k, current)].tail)}
          >
            重置气泡尾部
          </button>
        )}
        {k.startsWith("actor") && (
          <button
            className="wide"
            onClick={() =>
              edit((p, e) => {
                for (const shot of e.panels) {
                  const n = matchingActor(p, +k.slice(5), shot);
                  if (n >= 0 && !shot.locked?.includes("actor" + n))
                    writeLayout(shot, "actor" + n, current, { ...offset });
                }
              })
            }
          >
            整篇同步此角色布局
          </button>
        )}
      </fieldset>
      <p>
        从默认位置偏移，负值向左或向上。拖动角点等比缩放，按 Esc
        取消拖动。选中整组气泡可连同文字一起调整。
      </p>
    </div>
  );
}

export function writeLayout(p, key, index, next) {
  const [owner, field] = layoutSlot(p, key, index);
  if (objectKind(key) === "bubble" && owner.textLayout) {
    const ratio = (next?.scale ?? 1) / (owner.layout?.scale ?? 1);
    owner.textLayout.x *= ratio;
    owner.textLayout.y *= ratio;
  }
  if (next) owner[field] = next;
  else delete owner[field];
}

export function Layers({ page, names, selected, choose, edit, nameOf }) {
  const bubbleKeys = Object.keys(names).filter((k) => objectKind(k) === "bubble");
  const keys = stack(page)
    .filter((k) => (k === "bubble" ? bubbleKeys.length : names[k]))
    .reverse();
  function toggle(k, field) {
    edit((p) => {
      const set = new Set(p[field]);
      if (set.has(k)) set.delete(k);
      else set.add(k);
      p[field] = [...set];
    });
  }
  function move(key, to) {
    edit((p) => {
      const order = stack(p);
      const target = order.indexOf(keys[to]);
      order.splice(order.indexOf(key), 1);
      order.splice(target, 0, key);
      p.order = order;
    });
  }
  return (
    <div className="comic-layers">
      <h3>
        本镜图层 <small>上方在前</small>
      </h3>
      {keys.map((k, i) => {
        const n = +k.slice(5);
        const title = k.startsWith("actor")
          ? nameOf(page.cast[n], n)
          : k.startsWith("label")
            ? page.labels[n].text || names[k]
            : k === "bubble" && multi(page)
              ? "对白气泡 · " + bubbleKeys.length
              : names[k];
        const hidden = page.hidden?.includes(k),
          locked = page.locked?.includes(k);
        return (
          <div className="layer-row" key={k} data-picked={groupKey(selected) === k}>
            <button title={hidden ? "显示" : "隐藏"} onClick={() => toggle(k, "hidden")}>
              {hidden ? <RiEyeOffLine /> : <RiEyeLine />}
            </button>
            <button title={locked ? "解锁" : "锁定位置"} onClick={() => toggle(k, "locked")}>
              {locked ? <RiLockLine /> : <RiLockUnlockLine />}
            </button>
            <button
              title={title}
              className="layer-name"
              onClick={() => choose(k === "bubble" ? bubbleKeys.at(-1) : k)}
            >
              <span>{title}</span>
            </button>
            <button title="上移一层" disabled={!i} onClick={() => move(k, i - 1)}>
              <RiArrowUpLine />
            </button>
            <button
              title="下移一层"
              disabled={i === keys.length - 1}
              onClick={() => move(k, i + 1)}
            >
              <RiArrowDownLine />
            </button>
          </div>
        );
      })}
      <p>选中对象后按 Delete 或退格键删除。锁定或隐藏的图层不会被快捷键删除。</p>
    </div>
  );
}
