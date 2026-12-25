import { remapLinks } from "./routes.mjs";
import { bounds, mount } from "./assembly.mjs";

export function targetStart(a, i) {
  const { step = 0, from } = a.stagger || {};
  const last = a.targets.length - 1;
  const offset = from === "center" ? Math.abs(i - last / 2) : from === "last" ? last - i : i;
  return a.start + offset * step;
}

export function members(doc, layer) {
  if (!layer) return [];
  return doc.layers.filter((l) => (layer.group ? layer.group === l.group : layer.id === l.id));
}

export function captureObject(doc, layer, name) {
  return captureLayers(doc, members(doc, layer), name, false);
}

export function captureFlow(doc, name, positions) {
  const layers = doc.layers.filter(
    (l) => l.flowGroup?.name === name || l.flowParents?.some((g) => g.name === name),
  );
  const copy = captureLayers(doc, layers, name, true);
  for (const l of copy.layers) l.flowPosition = positions?.get(l.id) || l.flowPosition;
  return copy;
}

function captureLayers(doc, layers, name, flow) {
  if (!layers.length) throw Error("请先选择对象");
  const ids = new Set(layers.map((l) => l.id));
  const animations = [];
  for (const a of doc.animations) {
    const targets = a.targets.filter((id) => ids.has(id));
    if (!targets.length) continue;
    if (targets.length === a.targets.length || !a.stagger?.step) {
      animations.push({ ...a, targets });
      continue;
    }
    // Preserve the original stagger offsets when only some targets are copied.
    for (const id of targets) {
      const i = a.targets.indexOf(id);
      animations.push({ ...a, targets: [id], start: targetStart(a, i), stagger: undefined });
    }
  }
  const start = animations.length ? Math.min(...animations.map((a) => a.start)) : 0;
  for (const a of animations) a.start -= start;
  const copy = structuredClone({ name, layers, animations });
  // References to other objects belong only to the source project.
  for (const l of copy.layers) {
    if (flow) {
      remapLinks(l, (id) => (ids.has(id) ? id : undefined));
      continue;
    }
    delete l.flowPosition;
    delete l.flowGroup;
    delete l.flowParents;
    remapLinks(l, () => undefined);
  }
  return copy;
}

export function insertObject(doc, object, point) {
  return insertLayers(doc, object, point, false);
}
export function insertFlow(doc, object, y) {
  return insertLayers(doc, object, undefined, true, y);
}

function insertLayers(doc, object, point, flow, y = 42) {
  const { layers, animations, name } = structuredClone(object);
  const { width, height } = doc.canvas;
  const box = bounds(layers);
  const scale = Math.min(1, width / box.width, height / box.height);
  mount(layers, box, 0, scale, point ?? { x: width / 2, y: height / 2 });
  const used = new Set([
    ...doc.layers.flatMap((l) => [
      l.id,
      l.group,
      l.flowGroup?.name,
      l.logic?.read,
      l.logic?.write,
      l.logic?.machine,
      l.logic?.listen,
      l.logic?.emit,
    ]),
    ...doc.animations.map((a) => a.id),
  ]);
  let n = 0,
    prefix;
  do {
    prefix = name + " " + ++n;
  } while (
    used.has(prefix) ||
    layers.some((l) => used.has(prefix + " / " + l.id)) ||
    (flow &&
      layers.some((l) =>
        [
          l.group,
          l.logic?.read,
          l.logic?.write,
          l.logic?.machine,
          l.logic?.listen,
          l.logic?.emit,
        ].some((v) => v && used.has(prefix + " / " + v)),
      )) ||
    animations.some((_, i) => used.has(prefix + " #" + (i + 1)))
  );
  const ids = new Map();
  for (const l of layers) {
    const id = layers.length === 1 ? prefix : prefix + " / " + l.id;
    ids.set(l.id, id);
    l.id = id;
    if (flow) {
      if (l.group) l.group = prefix + " / " + l.group;
      const stack = [...(l.flowParents || []), l.flowGroup].filter(Boolean);
      const inner = stack
        .slice(stack.findIndex((g) => g.name === name) + 1)
        .map((g) => ({ ...g, name: prefix + " / " + g.name }));
      const nested = [{ name: prefix, collapsed: true }, ...inner];
      l.flowParents = nested.length > 1 ? nested.slice(0, -1) : undefined;
      l.flowGroup = nested.at(-1);
    } else if (l.group || layers.length > 1) l.group = prefix;
  }
  if (flow) {
    const minY = Math.min(...layers.map((l) => l.flowPosition?.y ?? 42));
    for (const l of layers) {
      remapLinks(l, (id) => ids.get(id));
      if (l.flowPosition) l.flowPosition = { x: l.flowPosition.x, y: y + l.flowPosition.y - minY };
      if (l.logic && (l.logic.fromState || l.logic.toState)) l.logic.machine ||= "主状态";
      if (l.logic)
        for (const key of ["read", "write", "listen", "emit", "machine"])
          if (l.logic[key]) l.logic[key] = prefix + " / " + l.logic[key];
    }
  }
  animations.forEach((a, i) => {
    a.id = prefix + " #" + (i + 1);
    a.targets = a.targets.map((id) => ids.get(id));
  });
  doc.layers.push(...layers);
  doc.animations.push(...animations);
  return layers[0].id;
}

export function eventClips(doc, includeAll = false, includeStatic = false) {
  const clips = [],
    seen = new Set();
  for (const l of doc.layers) {
    if (seen.has(l.id)) continue;
    const layers = members(doc, l);
    const ids = new Set(layers.map((x) => x.id));
    ids.forEach((id) => seen.add(id));
    const source = layers.find((x) => ["click", "hover"].includes(x.trigger));
    if (!includeAll && !source) continue;
    let start = Infinity,
      end = 0;
    for (const a of doc.animations) {
      a.targets.forEach((id, i) => {
        if (!ids.has(id)) return;
        const t = targetStart(a, i);
        start = Math.min(start, t);
        end = Math.max(end, t + a.duration);
      });
    }
    if (start === Infinity && !includeStatic) continue;
    clips.push({
      name: l.group || l.id,
      ids,
      trigger: source?.trigger,
      logic: (source || l).logic,
      start,
      end,
    });
  }
  return clips;
}
