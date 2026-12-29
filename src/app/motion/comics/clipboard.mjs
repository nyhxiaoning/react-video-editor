import {
  objectKind,
  objectLine,
  bubbleMetrics,
  groupKey,
  labelMetrics,
  spots,
  stack,
} from "./composition.mjs";

function identity(c) {
  return JSON.stringify([c.name, c.photo, c.animal, c.cut, c.breed, c.headSwap?.photo]);
}
function layout(value) {
  return { x: 0, y: 0, scale: 1, ...value };
}

export function copyObject(page, key, current) {
  if (!key || page.hidden?.includes(groupKey(key))) return null;
  current = objectLine(key, current);
  key = objectKind(key);
  const line = page.lines[current];
  if (key === "caption" && page.caption.trim())
    return { kind: key, text: page.caption, layout: layout(page.captionLayout) };
  if (key === "bubble" && line?.text.trim()) {
    const c = page.cast[line.speaker];
    return {
      kind: key,
      value: structuredClone(line),
      speaker: { id: c.castId, identity: identity(c) },
      font: line.font ?? page.font,
      ink: line.ink ?? page.ink,
    };
  }
  if (key === "text" && line?.text.trim()) {
    const { x, y, w, h, font, lines } = bubbleMetrics(page, line);
    const box = layout(line.layout),
      text = layout(line.textLayout);
    const value = { text: line.text, color: line.ink ?? page.ink, font };
    const scale = box.scale * text.scale;
    const width = labelMetrics(value).w;
    value.layout = {
      x: x + box.x + text.x + (4 + w / 2) * box.scale - 560 + (width * (1 - scale)) / 2,
      y: y + box.y + text.y + (4 + (h - lines.length * font * 1.13) / 2) * box.scale - 320,
      scale,
    };
    return { kind: "label", value };
  }
  const match = /^(actor|label|prop)(\d+)$/.exec(key);
  if (!match) return null;
  const [, kind, index] = match,
    i = Number(index);
  const value = structuredClone(
    (kind === "actor" ? page.cast : kind === "prop" ? page.props : page.labels)?.[i],
  );
  if (!value || (kind === "actor" && !value.enabled)) return null;
  if (kind === "actor") {
    value.layout = layout(value.layout);
    value.layout.x += spots(page)[i] - 560;
  }
  return { kind, value };
}

function speakerIndex(page, clip) {
  const eligible = (c, i) => c.enabled && !page.hidden?.includes("actor" + i);
  const same = (test) => page.cast.findIndex((c, i) => eligible(c, i) && test(c, i));
  const slot = clip.value.speaker;
  const choices = [
    clip.speaker.id ? same((c) => c.castId === clip.speaker.id) : -1,
    same((c, i) => i === slot && identity(c) === clip.speaker.identity),
    same((c) => identity(c) === clip.speaker.identity),
    same((_, i) => i === slot),
    same(() => true),
    page.cast.findIndex((c) => c.enabled),
  ];
  return choices.find((i) => i >= 0);
}

// Compare positions in stage space. Fixed actors and additional actors have different origins.
function stagger(base, occupied) {
  const next = layout(base);
  const dx = next.x > 0 ? -28 : 28,
    dy = next.y > 0 ? -18 : 18;
  for (let i = 0; i < 12; i++) {
    if (!occupied.some((p) => Math.abs(p.x - next.x) < 2 && Math.abs(p.y - next.y) < 2)) break;
    next.x += dx;
    next.y += dy;
  }
  return next;
}
function avoidBubble(page, current, value) {
  const line = page.lines[current];
  if (!line?.text.trim() || page.hidden?.includes("bubble")) return;
  const { x, y, w, h } = bubbleMetrics(page, line),
    box = layout(line.layout);
  const { w: width, font } = labelMetrics(value),
    pos = layout(value.layout);
  const left = 560 - width / 2 + pos.x,
    top = 320 + pos.y;
  const height = font * 1.12 * pos.scale;
  const bx = x + box.x,
    by = y + box.y;
  if (
    left + width * pos.scale <= bx ||
    left >= bx + w * box.scale ||
    top + height <= by ||
    top >= by + h * box.scale
  )
    return;
  const above = by - height - 12,
    below = by + (h + 54) * box.scale;
  pos.y =
    (above >= (page.caption.trim() ? 88 : 12) || below + height > 710
      ? Math.max(12, above)
      : below) - 320;
  value.layout = pos;
}

export function pasteObject(page, clipboard, current) {
  const result = insertObject(page, structuredClone(clipboard), current);
  // Existing caption and dialogue slots must move too, even in a custom stack.
  page.order = stack(page).filter((key) => key !== result.key);
  page.order.push(result.key);
  return result;
}

function insertObject(page, clip, current) {
  let { kind, value } = clip;
  if (kind === "caption") {
    if (
      !page.caption.trim() &&
      !page.locked?.includes("caption") &&
      !page.hidden?.includes("caption")
    ) {
      page.caption = clip.text;
      page.captionLayout = clip.layout;
      return { key: "caption" };
    }
    kind = "label";
    value = {
      text: clip.text,
      color: page.ink,
      font: 26,
      layout: {
        x: 52 + clip.layout.x - 560 + labelMetrics({ text: clip.text, font: 26 }).w / 2,
        y: 42 + clip.layout.y - 320 + 55,
        scale: clip.layout.scale,
      },
    };
  }
  if (kind === "bubble") {
    const speaker = speakerIndex(page, clip);
    value.speaker = speaker;
    if (clip.font !== page.font) value.font = clip.font;
    if (clip.ink !== page.ink) value.ink = clip.ink;
    const empty = page.lines.length === 1 && !page.lines[0].text.trim();
    const index = empty ? 0 : current + 1;
    if (!empty && page.printLine >= index) page.printLine++;
    page.lines.splice(index, empty ? 1 : 0, value);
    const time = page.lines.slice(0, index).reduce((sum, l) => sum + l.ms, 0);
    return { key: "bubble", time, speaker };
  }
  const items =
    kind === "actor" ? page.cast : kind === "prop" ? (page.props ??= []) : (page.labels ??= []);
  if (kind === "label") avoidBubble(page, current, value);
  const origins = kind === "actor" ? spots(page) : null;
  const positions = items.flatMap((item, i) => {
    if (kind === "actor" && !item.enabled) return [];
    const pos = layout(item.layout);
    if (kind === "actor") pos.x += origins[i] - 560;
    return [pos];
  });
  value.layout = stagger(value.layout, positions);
  const key = kind + items.length;
  if (kind === "actor") {
    if (!value.castId || items.some((c) => c.castId === value.castId))
      value.castId = crypto.randomUUID();
  }
  items.push(value);
  return { key };
}

export function shortcut(e) {
  if (e.defaultPrevented || e.isComposing || e.altKey || e.repeat) return;
  if (!e.metaKey && !e.ctrlKey)
    return !e.shiftKey && ["Delete", "Backspace"].includes(e.key) ? "delete" : undefined;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  if (!e.shiftKey && key.length === 1) return { c: "copy", x: "cut", v: "paste", y: "redo" }[key];
}
