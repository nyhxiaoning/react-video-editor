import { targetStart } from "./object-blocks.mjs";

// Actions whose occupied time intervals overlap are one parallel phrase.
// Work in actual layer time, including stagger, rather than nominal track time.
export function timingGroups(node) {
  const items = node.actions
    .map((a) => {
      const starts = a.targets.flatMap((id, i) => (node.ids.has(id) ? [targetStart(a, i)] : []));
      return { a, start: Math.min(...starts), end: Math.max(...starts) + a.duration };
    })
    .sort((a, b) => a.start - b.start);
  const groups = [];
  for (const item of items) {
    let g = groups.at(-1);
    if (!g || item.start >= g.end - 1e-7) {
      g = { start: item.start, end: item.end, items: [] };
      groups.push(g);
    }
    g.end = Math.max(g.end, item.end);
    g.items.push(item);
  }
  return groups;
}

export function distribute(doc, node, total) {
  const groups = timingGroups(node);
  const { repeat = 1, delay = 0 } = node.logic;
  const slots = groups.length * repeat;
  if (!slots || !Number.isFinite(total) || total - delay < slots)
    throw Error("总时长需覆盖等待时间，每段至少 1 毫秒");
  const map = new Map();
  groups.forEach((g, i) => {
    for (const { a } of g.items) map.set(a.id, { g, i });
  });
  const ids = new Set(doc.animations.map((a) => a.id));
  // Integer boundaries prevent tiny floating point overlaps after scaling.
  const span = Math.floor((total - delay) / repeat);
  doc.animations = doc.animations.flatMap((a) => {
    const entry = map.get(a.id);
    if (!entry) return [a];
    const { g, i } = entry;
    const left = Math.round((i * span) / groups.length);
    const right = Math.round(((i + 1) * span) / groups.length);
    const at = (t) =>
      node.start + left + Math.round(((t - g.start) * (right - left)) / (g.end - g.start));
    const internal = a.targets.every((id) => node.ids.has(id));
    if (internal && !a.stagger?.step) {
      return [{ ...a, start: at(a.start), duration: at(a.start + a.duration) - at(a.start) }];
    }
    // Isolate shared tracks before retiming, keeping the other nodes at their exact times.
    return a.targets.map((id, index) => {
      const original = targetStart(a, index);
      const inside = node.ids.has(id);
      let key = a.id;
      if (index) {
        let n = 1;
        do {
          key = a.id + " / " + n++;
        } while (ids.has(key));
        ids.add(key);
      }
      return {
        ...a,
        id: key,
        targets: [id],
        stagger: undefined,
        start: inside ? at(original) : original,
        duration: inside ? at(original + a.duration) - at(original) : a.duration,
      };
    });
  });
}
