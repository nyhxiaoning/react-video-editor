"use client";
import { Field } from "./field";
import { useState } from "react";
import { BASE, EASES, easeAt } from "../../../motion/core.mjs";

const ranges = {
  x: [-1280, 1280, 1],
  y: [-720, 720, 1],
  rotate: [-360, 360, 0.1],
  scale: [0, 3, 0.01],
  opacity: [0, 1, 0.01],
};

function sample(points, at) {
  const i = points.findIndex((p) => p.at >= at);
  if (i <= 0) return points[0].value;
  const start = points[i - 1],
    end = points[i];
  const t = (at - start.at) / (end.at - start.at);
  return start.value + (end.value - start.value) * easeAt(end.ease, t);
}

export function Keyframes({ property, pair, ease, duration, update, jump, gesture }) {
  const [selected, setSelected] = useState(0);
  const keys = pair.keyframes ?? [];
  const fallback = pair.ease ?? ease;
  const points = [
    { at: 0, value: pair.from ?? BASE[property] },
    ...keys.map((k) => ({ ...k, ease: k.ease ?? fallback })),
    { at: 100, value: pair.to ?? BASE[property], ease: fallback },
  ];
  const index = Math.min(selected, points.length - 1);
  const point = points[index];
  const middle = index > 0 && index < points.length - 1;
  function choose(i) {
    setSelected(i);
    jump(points[i].at);
  }
  function changeKey(values) {
    const next = keys.map((k, i) => (i === index - 1 ? { ...k, ...values } : k));
    if (!update({ ...pair, keyframes: next })) return false;
    jump(values.at ?? point.at);
    return true;
  }
  function value(v) {
    if (middle) return changeKey({ value: v });
    const ok = update({ ...pair, [index === 0 ? "from" : "to"]: v });
    if (ok) jump(point.at);
    return ok;
  }
  function add() {
    const left = Math.min(index, points.length - 2);
    const at = (points[left].at + points[left + 1].at) / 2;
    const next = keys.slice();
    next.splice(left, 0, { at, value: Math.round(sample(points, at) * 1e6) / 1e6 });
    if (update({ ...pair, keyframes: next })) {
      setSelected(left + 1);
      jump(at);
    }
  }
  function remove() {
    if (update({ ...pair, keyframes: keys.filter((_, i) => i !== index - 1) })) choose(index - 1);
  }
  const values = points.map((p) => p.value);
  const min = Math.min(...values),
    max = Math.max(...values);
  const y = (v) => (max === min ? 25 : 46 - (42 * (v - min)) / (max - min));
  const path = Array.from({ length: 101 }, (_, at) => at + "," + y(sample(points, at))).join(" ");
  const [lo, hi, step] = ranges[property];
  return (
    <div className="ms-keyframes">
      <svg
        viewBox="-2 0 104 50"
        preserveAspectRatio="none"
        aria-label="属性随时间变化曲线"
        role="img"
      >
        <path
          d="M0 25H100 M50 0V50"
          fill="none"
          stroke="#414741"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={path}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.at}
            cy={y(p.value)}
            r={i === index ? 1.9 : 1.2}
            fill={i === index ? "#fff" : "var(--accent)"}
          />
        ))}
      </svg>
      <div className="ms-keylist" aria-label={property + " 关键帧"}>
        {points.map((p, i) => (
          <button key={i} aria-pressed={i === index} onClick={() => choose(i)}>
            {Number(p.at.toFixed(3))}%
          </button>
        ))}
        <button
          aria-label={"添加 " + property + " 关键帧"}
          title="在下一段中间添加关键帧"
          onClick={add}
        >
          ＋
        </button>
      </div>
      <div className="ms-pair">
        <Field type="number" label="关键帧值" value={point.value} onCommit={value} />
        {middle ? (
          <Field
            type="number"
            label="位置 %"
            value={point.at}
            onCommit={(at) => changeKey({ at })}
          />
        ) : (
          <div className="ms-keytime">
            段内时间
            <br />
            {Number(((duration * point.at) / 100).toFixed(2))} ms
          </div>
        )}
      </div>
      <input
        className="ms-fader"
        type="range"
        aria-label={property + " 数值微调"}
        min={Math.min(lo, point.value)}
        max={Math.max(hi, point.value)}
        step={step}
        value={point.value}
        {...gesture}
        onChange={(e) => value(Number(e.target.value))}
      />
      {middle && (
        <label className="ms-field">
          <span>关键帧时间微调</span>
          <input
            className="ms-fader"
            type="range"
            min={points[index - 1].at}
            max={points[index + 1].at}
            step="any"
            value={point.at}
            {...gesture}
            onChange={(e) => {
              const at = Number(Number(e.target.value).toFixed(3));
              if (at > points[index - 1].at && at < points[index + 1].at) changeKey({ at });
            }}
          />
        </label>
      )}
      <label className="ms-field">
        <span>{middle ? "进入此帧的缓动" : "属性缓动"}</span>
        <select
          value={(middle ? keys[index - 1].ease : pair.ease) ?? ""}
          onChange={(e) => {
            const next = e.target.value || undefined;
            if (middle) changeKey({ ease: next });
            else update({ ...pair, ease: next });
          }}
        >
          <option value="">继承 · {middle ? fallback : ease}</option>
          {EASES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {middle && (
        <button className="ms-remove-key" onClick={remove}>
          删除此关键帧
        </button>
      )}
    </div>
  );
}
