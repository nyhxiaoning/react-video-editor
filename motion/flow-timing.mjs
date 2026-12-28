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

// Times are document milliseconds, before trigger delays and repeats.
// Only the edited node is retimed, even if a source action spans several nodes.
export function editAction(doc, node, id, patch) {
  const groups = timingGroups(node);
  const items = groups.flatMap((g) => g.items);
  for (const t of items) t.original = t.start;
  const item = items.find((t) => t.a.id === id);
  if (!item) throw Error("请先选择当前节点的动作");
  const group = groups.find((g) => g.items.includes(item));
  const index = groups.indexOf(group);
  groups.forEach((g, i) => {
    g.gap = i ? g.start - groups[i - 1].end : 0;
  });
  if (patch.start !== undefined) {
    if (!Number.isFinite(patch.start) || patch.start < 0) throw Error("开始时间不能为负数");
    item.end += patch.start - item.start;
    item.start = patch.start;
  }
  if (patch.duration !== undefined) {
    if (!Number.isFinite(patch.duration) || patch.duration <= 0) throw Error("持续时长必须大于零");
    item.end += patch.duration - item.a.duration;
  } else if (patch.start === undefined) {
    const target = patch.moveTo
      ? items.find((t) => t.a.id === patch.moveTo)
      : items[items.indexOf(item) - 1];
    if (!target || target === item) throw Error("请选择同一节点内的其他动作");
    const dest = groups.find((g) => g.items.includes(target));
    group.items.splice(group.items.indexOf(item), 1);
    if (!group.items.length) groups.splice(index, 1);
    if (patch.mode === "parallel") {
      item.end += dest.start - item.start;
      item.start = dest.start;
      dest.items.push(item);
    } else {
      const after = items.indexOf(item) < items.indexOf(target) || !patch.moveTo;
      const at = groups.indexOf(dest) + Number(after);
      groups.splice(at, 0, { start: item.start, items: [item], gap: 0 });
    }
  }

  const edits = new Map();
  let cursor = node.start;
  for (const g of groups) {
    const delta = patch.start !== undefined ? 0 : cursor + g.gap - g.start;
    for (const t of g.items) {
      edits.set(t.a.id, {
        delta: t.start + delta - t.original,
        duration: t === item ? (patch.duration ?? t.a.duration) : t.a.duration,
      });
    }
    cursor = Math.max(...g.items.map((t) => t.end)) + delta;
  }
  const ids = new Set(doc.animations.map((a) => a.id));
  // Use the node's existing slots so equal starts retain the chosen order
  // without reordering unrelated animations.
  const byId = new Map(doc.animations.map((a) => [a.id, a]));
  const queue = [...edits.keys()];
  let next = 0;
  doc.animations = doc.animations.flatMap((original) => {
    if (!edits.has(original.id)) return [original];
    const a = byId.get(queue[next++]);
    const { delta, duration } = edits.get(a.id);
    if (!delta && duration === a.duration) return [a];
    const local = a.targets.every((t) => node.ids.has(t));
    if (local && a.start + delta >= 0) return [{ ...a, start: a.start + delta, duration }];

    // Split shared or staggered targets at their actual layer times. Retain
    // the selected action's id for the first local target.
    let kept = false,
      count = 1;
    return a.targets.map((target, i) => {
      const inside = node.ids.has(target);
      let key = a.id;
      if (!inside || kept) {
        do {
          key = a.id + " / " + count++;
        } while (ids.has(key));
        ids.add(key);
      }
      if (inside) kept = true;
      return {
        ...a,
        id: key,
        targets: [target],
        stagger: undefined,
        start: targetStart(a, i) + (inside ? delta : 0),
        duration: inside ? duration : a.duration,
      };
    });
  });
}

// A lane can be reused as soon as the previous action (including stagger) ends.
export function actionLanes(groups) {
  const ends = [];
  return groups.flatMap((g) =>
    g.items.map((item) => {
      let lane = ends.findIndex((end) => end <= item.start + 1e-7);
      if (lane < 0) lane = ends.length;
      ends[lane] = item.end;
      return { ...item, lane };
    }),
  );
}

export function dragTiming(item, edge, delta, guides, threshold) {
  const { start, end, a } = item;
  const length = end - start;
  const bounds = edge === "left" ? [start] : edge === "right" ? [end] : [start, end];
  let offset = Math.round(delta),
    snapped = null,
    best = Infinity;
  const limit = (value) =>
    edge === "right"
      ? Math.max(1 - a.duration, value)
      : edge === "left"
        ? Math.min(a.duration - 1, Math.max(-start, value))
        : Math.max(-start, value);
  offset = limit(offset);
  if (threshold > 0) {
    for (const bound of bounds) {
      const t = bound + offset;
      for (const guide of [...guides, Math.round(t / 100) * 100]) {
        const distance = Math.abs(guide - t);
        if (distance <= threshold && distance < best && limit(guide - bound) === guide - bound) {
          best = distance;
          snapped = guide;
          delta = guide - bound;
        }
      }
    }
    if (snapped !== null) offset = delta;
  }
  const patch =
    edge === "right"
      ? { duration: a.duration + offset }
      : edge === "left"
        ? { start: start + offset, duration: a.duration - offset }
        : { start: start + offset };
  const left = patch.start ?? start;
  return {
    patch,
    start: left,
    end: left + length + (patch.duration ?? a.duration) - a.duration,
    snapped,
  };
}
