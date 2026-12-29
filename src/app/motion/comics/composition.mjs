// Order is back to front. A dialogue and its text travel as one layer.
export const dialogueModes = { sequence: "逐句播放", static: "静态展示", accumulate: "累积对白" };
export const multi = (p) => p.dialogueMode === "static" || p.dialogueMode === "accumulate";
export function visibleLine(p, i, current) {
  return (
    p.dialogueMode === "static" || (p.dialogueMode === "accumulate" ? i <= current : i === current)
  );
}
export const objectKind = (key) => key.split(":")[0];
export const objectLine = (key, current) =>
  key.includes(":") ? Number(key.split(":")[1]) : current;
export const dialogueKey = (p, kind, i) => (multi(p) ? kind + ":" + i : kind);
export const groupKey = (key) => (objectKind(key) === "text" ? "bubble" : objectKind(key));

export function dialogueWindow(p, i, panelStart, lineStart) {
  return {
    start: p.dialogueMode === "static" ? panelStart : lineStart,
    end: !multi(p) && i < p.lines.length - 1 ? lineStart + p.lines[i].ms : 0,
  };
}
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

export function spots(p) {
  return [
    p.cast[1].enabled ? 305 : 560,
    p.cast[0].enabled ? 815 : 560,
    ...p.cast.slice(2).map(() => 560),
  ];
}
function wrap(text, max, balance) {
  return text.split("\n").flatMap((line) => {
    const chars = Array.from(line),
      lines = [];
    do {
      let size = max;
      if (balance && chars.length > max) {
        size = Math.ceil(chars.length / Math.ceil(chars.length / max));
        while (size > 1 && /[，。！？、：；…）》」”!?.,]/.test(chars[size])) size--;
      }
      lines.push(chars.splice(0, size).join(""));
    } while (chars.length);
    return lines;
  });
}
export function bubbleMetrics(p, l) {
  const entries = multi(p) ? p.lines.filter((v) => v.text.trim()) : [];
  const n = entries.length;
  const split = n > 1;
  const limit = split ? 414 : 764;

  let font = Math.max(14, Math.min(64, (l.font ?? p.font) || 48)),
    lines;
  do {
    lines = wrap(l.text, Math.floor(limit / font), split);
    if (font === 14 || lines.length * font * 1.13 <= (split ? 104 : 128)) break;
    font -= 1;
  } while (font >= 14);
  const w = Math.max(265, Math.max(...lines.map((v) => Array.from(v).length)) * font + 76),
    h = Math.max(94, Math.round(lines.length * font * 1.13) + 38);
  const speaker = l.style === "旁白" ? 560 : (spots(p)[l.speaker] ?? 560);
  if (split) {
    // Put the first pair above the cast, the next pair below. Keep the layout stable during playback.
    const slot = entries.indexOf(l),
      row = Math.floor(slot / 2),
      rows = Math.ceil(n / 2);
    const positions = spots(p);
    const anchor = (line) => {
      if (line.style === "旁白") return 560;
      const layout = p.cast[line.speaker]?.layout;
      return (positions[line.speaker] ?? 560) + (layout?.x ?? 0) + 246 * ((layout?.scale ?? 1) - 1);
    };
    const mate = entries[slot ^ 1],
      target = anchor(l);
    const right = mate
      ? target === anchor(mate)
        ? slot % 2
        : target > anchor(mate)
      : target > 560;
    const center = !mate && target === 560 ? 560 : right ? 824 : 284;
    const x = center - (w + 14) / 2;
    const top = p.caption?.trim() ? 96 : 40;
    const y =
      rows === 1
        ? Math.max(top, 226 - h) + (slot % 2) * 14
        : top + ((685 - h - top) * row) / (rows - 1);
    const up = y > 355;
    const tx = Math.max(-48, Math.min(w + 56, target - x));
    const tip = tailPoint(l.tail ?? { x: tx, y: up ? -48 : h + 48 }, w, h);
    return { font, lines, x, y, w, h, tip };
  }
  const x = Math.min(1060 - w, Math.max(50, speaker - w / 2)),
    y = 252 - h;
  const tip = tailPoint(l.tail ?? { x: speaker - x + 10, y: h + 45 }, w, h);
  return { font, lines, x, y, w, h, tip };
}
export function labelMetrics(f) {
  const length = Array.from(f.text).length;
  const font = Math.min(f.font ?? 58, Math.floor(1040 / Math.max(1, length)));
  return { font, w: Math.max(64, length * font) };
}
