"use client";
import { memo, useState } from "react";
import { PRESET_MODULES, MODULE_CATEGORIES } from "../../../motion/modules.mjs";
import { bounds } from "../../../motion/assembly.mjs";
import { partImage } from "../../../motion/part-art.mjs";

export function PartPreview({ layer, rotation = 0 }) {
  const { x, y, width, height } = layer;
  const angle = rotation + (layer.phase ?? 0) + (layer.mountAngle ?? 0);
  const px = x + (layer.pivotX ?? width / 2),
    py = y + (layer.pivotY ?? height / 2);
  if (!layer.part) {
    const transform = `rotate(${angle} ${px} ${py})`;
    return layer.type === "circle" ? (
      <ellipse
        cx={x + width / 2}
        cy={y + height / 2}
        rx={width / 2}
        ry={height / 2}
        fill={layer.fill}
        transform={transform}
      />
    ) : (
      <rect x={x} y={y} width={width} height={height} fill={layer.fill} transform={transform} />
    );
  }
  return (
    <image
      x={x}
      y={y}
      width={width}
      height={height}
      preserveAspectRatio="none"
      transform={`translate(${px} ${py}) rotate(${angle}) scale(${layer.mountScale ?? 1}) translate(${-px} ${-py})`}
      href={partImage(layer)}
    />
  );
}

export const ModuleThumbnail = memo(function ModuleThumbnail({ mod }) {
  const { layers, animations } = mod.build();
  const { x: cx, y: cy, width: w, height: h } = bounds(layers);
  const x = cx - w / 2,
    y = cy - h / 2;
  const pad = Math.max(w, h) * 0.04;
  return (
    <svg
      aria-hidden="true"
      className="ms-module-thumbnail"
      viewBox={`${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}`}
    >
      {layers.map((l) =>
        l.type === "text" ? (
          <text key={l.id} x={l.x} y={l.y + l.fontSize} fontSize={l.fontSize} fill={l.color}>
            {l.text}
          </text>
        ) : (
          <PartPreview
            key={l.id}
            layer={l}
            rotation={
              animations.find((a) => a.props.rotate && a.targets.includes(l.id))?.props.rotate
                .from ?? 0
            }
          />
        ),
      )}
    </svg>
  );
});

const categoryOf = (m) => (m.builtin ? m.category : "自定义模组");
export function useModuleFilter(modules) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const categories = [
    "基础图形搭建",
    ...MODULE_CATEGORIES.filter((c) => c !== "基础图形搭建"),
    "自定义模组",
  ].filter((c) => modules.some((m) => categoryOf(m) === c));
  const matches = modules.filter(
    (m) =>
      (!category || categoryOf(m) === category) &&
      [m.name, m.type, m.description, categoryOf(m)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const controls = (
    <div className="ms-module-filter">
      <input
        type="search"
        aria-label="搜索模组"
        placeholder="搜索零件、用途或英文名"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <select aria-label="模组分类" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">全部分类 · {modules.length}</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c} · {modules.filter((m) => categoryOf(m) === c).length}
          </option>
        ))}
      </select>
      {!matches.length && (
        <button
          onClick={() => {
            setCategory("");
            setQuery("");
          }}
        >
          没有匹配模组 · 清除筛选
        </button>
      )}
    </div>
  );
  return { controls, matches, categories };
}
export default function ModuleLibrary({ onAdd, onOpenExample }) {
  const { controls, matches, categories } = useModuleFilter(PRESET_MODULES);
  return (
    <div className="ms-list ms-modules">
      {controls}
      <button className="ms-module-example" onClick={() => onOpenExample("primitives")}>
        拆解基础图形示例
      </button>
      <button className="ms-module-example" onClick={() => onOpenExample("drive")}>
        载入传动总成示例
      </button>
      {categories.map((category) => {
        const items = matches.filter((m) => m.category === category);
        return (
          items.length > 0 && (
            <details key={category} open>
              <summary>
                {category} · {items.length}
              </summary>
              {items.map((m) => (
                <button key={m.type} title={m.description} onClick={() => onAdd(m)}>
                  <ModuleThumbnail mod={m} />
                  <span>{m.name}</span>
                </button>
              ))}
            </details>
          )
        );
      })}
    </div>
  );
}
