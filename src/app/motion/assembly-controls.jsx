"use client";
import { useState } from "react";
import { anchor, mount } from "../../../motion/assembly.mjs";
import { Field } from "./field";

const points = {
  axis: "转轴",
  center: "中心",
  left: "左端",
  right: "右端",
  top: "顶端",
  bottom: "底端",
};
function Point({ label, value, set }) {
  return (
    <label className="ms-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>
        {Object.entries(points).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function AssemblyControls({ layer, layers, change, remove }) {
  const [source, setSource] = useState("axis"),
    [target, setTarget] = useState("axis"),
    [id, setId] = useState("");
  const members = (d) => d.layers.filter((l) => l.group === layer.group);
  const choices = layers.filter((l) => l.group !== layer.group && l.type !== "text");
  const other = choices.find((l) => l.id === id);
  const angle = layer.mountAngle ?? 0,
    scale = layer.mountScale ?? 1;
  function move(angleDelta, factor, destination) {
    return change((d) => mount(members(d), anchor(layer, source), angleDelta, factor, destination));
  }
  function reorder(front) {
    change((d) => {
      const items = members(d);
      d.layers = d.layers.filter((l) => l.group !== layer.group);
      d.layers[front ? "push" : "unshift"](...items);
    });
  }
  return (
    <div className="ms-group ms-assembly">
      <div className="ms-pair">
        <Field
          label="模组旋转 °"
          type="number"
          value={+angle.toFixed(4)}
          onCommit={(v) => move(v - angle, 1)}
        />
        <Field
          label="模组缩放 %"
          type="number"
          value={+(scale * 100).toFixed(4)}
          onCommit={(v) => move(0, v / 100 / scale)}
        />
      </div>
      <details>
        <summary>安装点对齐 · 初始位置</summary>
        <div className="ms-pair">
          <Point label="当前零件" value={source} set={setSource} />
          <Point label="目标零件" value={target} set={setTarget} />
        </div>
        <label className="ms-field">
          目标图层
          <select
            aria-label="目标图层"
            value={other?.id ?? ""}
            onChange={(e) => setId(e.target.value)}
          >
            <option value="">选择模组外的零件</option>
            {choices.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id}
              </option>
            ))}
          </select>
        </label>
        <button disabled={!other} onClick={() => move(0, 1, anchor(other, target))}>
          对齐安装点
        </button>
      </details>
      <div className="ms-actions">
        <button onClick={() => reorder(true)}>置顶</button>
        <button onClick={() => reorder(false)}>置底</button>
        <button onClick={remove}>移除模组</button>
      </div>
    </div>
  );
}
