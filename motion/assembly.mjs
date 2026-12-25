// Mount transforms precede the animated local transform, so a piston can
// work on an inclined axis without rewriting its editable stroke curve.
function vector(x, y, angle, scale) {
  const a = (angle * Math.PI) / 180;
  return {
    x: scale * (x * Math.cos(a) - y * Math.sin(a)),
    y: scale * (x * Math.sin(a) + y * Math.cos(a)),
  };
}

export function anchor(layer, side = "axis") {
  const px = layer.pivotX ?? layer.width / 2,
    py = layer.pivotY ?? layer.height / 2;
  const x = layer.x + px,
    y = layer.y + py;
  if (side === "axis") return { x, y };
  const offset = vector(
    (side === "left" ? 0 : side === "right" ? layer.width : layer.width / 2) - px,
    (side === "top" ? 0 : side === "bottom" ? layer.height : layer.height / 2) - py,
    (layer.phase ?? 0) + (layer.mountAngle ?? 0),
    layer.mountScale ?? 1,
  );
  return { x: x + offset.x, y: y + offset.y };
}

export function mount(layers, origin, angle, scale, destination = origin) {
  if (!Number.isFinite(scale) || scale <= 0 || !Number.isFinite(angle))
    throw new Error("请输入有效的角度和正比例");
  for (const layer of layers) {
    const point = anchor(layer);
    const next = vector(point.x - origin.x, point.y - origin.y, angle, scale);
    layer.x += destination.x + next.x - point.x;
    layer.y += destination.y + next.y - point.y;
    layer.mountScale = (layer.mountScale ?? 1) * scale;
    layer.mountAngle = (layer.mountAngle ?? 0) + angle;
  }
}

export function bounds(layers) {
  const points = layers.flatMap((layer) => {
    const center = anchor(layer, "center");
    const angle = (layer.phase ?? 0) + (layer.mountAngle ?? 0);
    return [-1, 1].flatMap((i) =>
      [-1, 1].map((j) => {
        const p = vector(
          (i * layer.width) / 2,
          (j * layer.height) / 2,
          angle,
          layer.mountScale ?? 1,
        );
        return { x: center.x + p.x, y: center.y + p.y };
      }),
    );
  });
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const left = Math.min(...xs),
    top = Math.min(...ys);
  const width = Math.max(...xs) - left,
    height = Math.max(...ys) - top;
  return { x: left + width / 2, y: top + height / 2, width, height };
}
