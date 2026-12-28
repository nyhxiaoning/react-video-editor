// Order is back to front. A dialogue and its text travel as one layer.
export const groupKey = (key) => (key === "text" ? "bubble" : key);
export function stack(p) {
  const keys = [
    "caption",
    ...p.cast.map((_, i) => "actor" + i),
    ...(p.props ?? []).map((_, i) => "prop" + i),
    "bubble",
    ...(p.labels ?? []).map((_, i) => "label" + i),
  ];
  const order = Array.isArray(p.order) ? p.order.filter((k) => keys.includes(k)) : [];
  return [...new Set([...order, ...keys])];
}
export function removeItem(p, type, i) {
  const key = type + i;
  function shift(k) {
    if (!k.startsWith(type)) return k;
    const n = +k.slice(type.length);
    return n > i ? type + (n - 1) : k;
  }
  p.order = stack(p)
    .filter((k) => k !== key)
    .map(shift);
  for (const field of ["locked", "hidden"])
    p[field] = (p[field] ?? []).filter((k) => k !== key).map(shift);
  if (type === "prop") p.props.splice(i, 1);
  else if (type === "label") p.labels.splice(i, 1);
  else {
    p.cast.splice(i, 1);
    for (const l of p.lines)
      l.speaker =
        l.speaker === i
          ? p.cast.findIndex((c) => c.enabled)
          : l.speaker > i
            ? l.speaker - 1
            : l.speaker;
  }
}
export function nextSpeaker(p, i) {
  for (let n = 1; n <= p.cast.length; n++) {
    const j = (i + n) % p.cast.length;
    if (p.cast[j].enabled) return j;
  }
  return i;
}
export function matchingActor(p, i, shot) {
  const id = p.cast[i].castId;
  return id ? shot.cast.findIndex((c) => c.castId === id) : i < 2 ? i : -1;
}
export const poses = {
  自然: [0, 0, 0],
  左倾: [-16, -35, 0],
  右倾: [16, 35, 0],
  跃起: [-9, 0, -96],
  鞠躬: [24, 40, 30],
  挥手: [-7, -12, -12],
  欢呼: [7, 0, -46],
};
export function align(box, others, threshold) {
  const guides = {};
  for (const [axis, size, limit] of [
    ["x", "w", 1120],
    ["y", "h", 720],
  ]) {
    const anchors = (b) => [b[axis], b[axis] + b[size] / 2, b[axis] + b[size]];
    const targets = [0, limit / 2, limit, ...others.flatMap(anchors)];
    let best = threshold,
      delta = 0;
    for (const target of targets)
      for (const pos of anchors(box)) {
        const d = target - pos;
        if (Math.abs(d) < best) {
          best = Math.abs(d);
          delta = d;
          guides[axis] = target;
        }
      }
    box[axis] += delta;
  }
  return guides;
}

// Keep the speech pointer out of the dialogue, even when text wrapping changes.
export function tailPoint({ x, y }, w, h) {
  const dx = x - w / 2,
    dy = y - h / 2;
  if (x > -18 && x < w + 26 && y > -18 && y < h + 26) {
    if (Math.abs(dx) * h > Math.abs(dy) * w) x = dx < 0 ? -18 : w + 26;
    else y = dy < 0 ? -18 : h + 26;
  }
  return { x: Math.max(-1120, Math.min(1120, x)), y: Math.max(-720, Math.min(720, y)) };
}
