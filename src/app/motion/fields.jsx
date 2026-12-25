"use client";
import { useState } from "react";
import { Field } from "./field";
import { Keyframes } from "./keyframes";
import { BASE, EASES } from "../../../motion/core.mjs";

export const names = { rect: "矩形", circle: "圆形", text: "文字" };
export const marks = { rect: "□", circle: "○", text: "T" };
const propNames = { x: "位移 X", y: "位移 Y", rotate: "旋转 °", scale: "缩放", opacity: "透明度" };

function ArrayTool({ makeArray }) {
  const [count, setCount] = useState(12);
  const [radius, setRadius] = useState(160);
  const [spin, setSpin] = useState(true);
  return (
    <details className="ms-array ms-group">
      <summary>环形阵列</summary>
      <small>以当前图形中心为轴，保留原图形并生成一组副本。</small>
      <div className="ms-pair">
        <Field
          label="阵列数量"
          type="number"
          value={count}
          onCommit={(v) => {
            if (!Number.isInteger(v) || v < 2 || v > 64) return false;
            setCount(v);
            return true;
          }}
        />
        <Field
          label="阵列半径"
          type="number"
          value={radius}
          onCommit={(v) => {
            if (!Number.isFinite(v) || v < 1) return false;
            setRadius(v);
            return true;
          }}
        />
      </div>
      <label>
        <input type="checkbox" checked={spin} onChange={(e) => setSpin(e.target.checked)} />{" "}
        自动添加一圈旋转
      </label>
      <div className="ms-actions">
        <button onClick={() => makeArray(count, radius, spin)}>生成环形阵列</button>
      </div>
    </details>
  );
}

export function LayerFields({ layer, update, rename, remove, makeArray, onPaint }) {
  const field = (key, label, type = "number") => (
    <Field label={label} value={layer[key]} type={type} onCommit={(v) => update({ [key]: v })} />
  );
  const color = layer.type === "text" ? "color" : "fill";
  return (
    <>
      <div className="ms-group">
        <h3>基本信息</h3>
        <Field label="图层 ID" value={layer.id} onCommit={rename} />
      </div>
      <div className="ms-group">
        <h3>布局</h3>
        <div className="ms-pair">
          {field("x", "位置 X")}
          {field("y", "位置 Y")}
          {field("width", "宽度")}
          {field("height", "高度")}
        </div>
      </div>
      {!layer.part && !layer.group && <ArrayTool makeArray={makeArray} />}
      <div className="ms-group">
        <h3>零件转轴 · 相对左上角</h3>
        <div className="ms-pair">
          <Field
            label="轴心 X"
            type="number"
            value={layer.pivotX ?? layer.width / 2}
            onCommit={(pivotX) => update({ pivotX })}
          />
          <Field
            label="轴心 Y"
            type="number"
            value={layer.pivotY ?? layer.height / 2}
            onCommit={(pivotY) => update({ pivotY })}
          />
        </div>
      </div>
      {layer.part !== "trace" && (
        <div className="ms-group">
          <h3>外观</h3>
          <div className="ms-color">
            {field(color, "颜色", "text")}
            <input
              type="color"
              aria-label="选择颜色"
              value={/^#[0-9a-f]{6}$/i.test(layer[color]) ? layer[color] : "#000000"}
              onChange={(e) => update({ [color]: e.target.value })}
            />
          </div>
          {layer.type === "text" && (
            <>
              {field("fontSize", "字号")}
              <Field
                multi
                label="文字内容"
                value={layer.text}
                onCommit={(text) => update({ text })}
              />
            </>
          )}
        </div>
      )}
      {layer.type !== "text" && onPaint && (
        <div className="ms-group">
          <h3>绘制与材质贴图</h3>
          <div className="ms-actions">
            <button onClick={() => onPaint(layer)}>打开画笔与贴图编辑器</button>
          </div>
        </div>
      )}
      <button className="ms-danger" onClick={remove}>
        删除图层
      </button>
    </>
  );
}

export function AnimationFields({
  animation: a,
  layers,
  update,
  duplicate,
  remove,
  jump,
  gesture,
}) {
  const stagger = a.stagger ?? { step: 0, from: "first" };
  function toggleTarget(target) {
    update({
      targets: a.targets.includes(target)
        ? a.targets.filter((id) => id !== target)
        : [...a.targets, target],
    });
  }
  function propValue(key, side, value) {
    return update({ props: { ...a.props, [key]: { ...a.props[key], [side]: value } } });
  }
  return (
    <>
      <div className="ms-group">
        <h3>时间</h3>
        <div className="ms-pair">
          <Field
            label="开始 ms"
            type="number"
            value={a.start}
            onCommit={(start) => update({ start })}
          />
          <Field
            label="时长 ms"
            type="number"
            value={a.duration}
            onCommit={(duration) => update({ duration })}
          />
        </div>
        <label className="ms-field">
          <span>缓动</span>
          <select value={a.ease} onChange={(e) => update({ ease: e.target.value })}>
            {EASES.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="ms-group">
        <h3>目标图层</h3>
        <div className="ms-targets">
          {layers.map((l) => (
            <label key={l.id}>
              <input
                type="checkbox"
                checked={a.targets.includes(l.id)}
                onChange={() => toggleTarget(l.id)}
              />
              {l.id}
              {a.targets.includes(l.id) && <small>{a.targets.indexOf(l.id) + 1}</small>}
            </label>
          ))}
        </div>
      </div>
      <div className="ms-group">
        <h3>错峰</h3>
        <div className="ms-pair">
          <Field
            label="间隔 ms"
            type="number"
            value={stagger.step}
            onCommit={(step) => update({ stagger: { ...stagger, step } })}
          />
          <label className="ms-field">
            <span>顺序</span>
            <select
              value={stagger.from}
              onChange={(e) => update({ stagger: { ...stagger, from: e.target.value } })}
            >
              <option value="first">从首个</option>
              <option value="last">从末尾</option>
              <option value="center">从中心</option>
            </select>
          </label>
        </div>
      </div>
      <div className="ms-group">
        <h3>动画属性</h3>
        {Object.entries(BASE).map(([key, base]) => (
          <div key={key} className="ms-prop">
            <label>
              <input
                type="checkbox"
                checked={!!a.props[key]}
                onChange={() => {
                  const props = { ...a.props };
                  if (props[key]) delete props[key];
                  else props[key] = { from: base, to: base };
                  update({ props });
                }}
              />
              {propNames[key]}
            </label>
            {a.props[key] && (
              <>
                <div className="ms-pair">
                  {["from", "to"].map((side) => (
                    <Field
                      key={side}
                      label={side === "from" ? "起始" : "结束"}
                      type="number"
                      value={a.props[key][side] ?? base}
                      onCommit={(v) => propValue(key, side, v)}
                    />
                  ))}
                </div>
                <details className="ms-keydetails">
                  <summary>关键帧与缓动 · {(a.props[key].keyframes?.length ?? 0) + 2}</summary>
                  <Keyframes
                    property={key}
                    pair={a.props[key]}
                    ease={a.ease}
                    duration={a.duration}
                    update={(pair) => update({ props: { ...a.props, [key]: pair } })}
                    jump={jump}
                    gesture={gesture}
                  />
                </details>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="ms-actions">
        <button onClick={duplicate}>复制动效</button>
        <button className="ms-danger" onClick={remove}>
          删除动效
        </button>
      </div>
    </>
  );
}
