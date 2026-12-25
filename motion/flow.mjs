import { outputs } from "./routes.mjs";
import { eventClips } from "./object-blocks.mjs";

export function flowNodes(doc) {
  const byLayer = new Map();
  const nodes = eventClips(doc, true, true).map((c) => {
    const id = c.ids.values().next().value;
    for (const key of c.ids) byLayer.set(key, id);
    return { ...c, id, actions: [], logic: c.logic || {} };
  });
  const index = new Map(nodes.map((n) => [n.id, n]));
  for (const a of doc.animations) {
    for (const id of new Set(a.targets.map((t) => byLayer.get(t)))) index.get(id).actions.push(a);
  }
  for (const n of nodes) {
    n.actions.sort((a, b) => a.start - b.start);
    n.next = byLayer.get(n.logic.next);
    n.edges = outputs(n.logic).map((id) => byLayer.get(id));
    const layer = doc.layers.find((l) => l.id === n.id);
    const pos = layer.flowPosition;
    n.stack = containerStack(layer);
    n.group = n.stack.find((g) => g.collapsed) || n.stack.at(-1);
    if ([pos?.x, pos?.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 50000)) n.pos = pos;
  }
  return nodes;
}

export function arrange(nodes, columns = 3) {
  const index = new Map(nodes.map((n) => [n.id, n]));
  const incoming = new Set(nodes.flatMap((n) => n.edges || [n.next]));
  const positions = new Map();
  const roots = nodes
    .filter((n) => !incoming.has(n.id))
    .sort((a, b) => Number(!!b.trigger) - Number(!!a.trigger));
  for (const root of [...roots, ...nodes]) {
    const queue = [root];
    for (const n of queue) {
      if (!n || positions.has(n.id)) continue;
      const i = positions.size;
      positions.set(n.id, { x: 44 + (i % columns) * 348, y: 42 + Math.floor(i / columns) * 334 });
      for (const id of n.edges || [n.next]) queue.push(index.get(id));
    }
  }
  return positions;
}

export function connect(nodes, from, to) {
  const index = new Map(nodes.map((n) => [n.id, n]));
  const pending = new Set([to]);
  for (const id of pending) {
    if (id === from) return "这条连线会形成循环，请先断开已有连接";
    const n = index.get(id);
    if (n) for (const key of n.edges || [n.next]) if (key) pending.add(key);
  }
  if (!index.get(to)?.actions.length || !index.get(from)?.actions.length)
    return "请先为两个对象添加动作";
  return "";
}

export function patchNode(doc, node, patch) {
  for (const layer of doc.layers) {
    if (!node.ids.has(layer.id)) continue;
    if ("group" in patch) layer.flowGroup = patch.group;
    if ("pos" in patch) layer.flowPosition = patch.pos;
    if ("trigger" in patch) layer.trigger = patch.trigger || undefined;
    if (patch.logic) layer.logic = { ...node.logic, ...patch.logic };
  }
}

// Keep the original nodes and edges for execution. Only project their endpoints
// onto the folded card for drawing and moving the group.
export function projectFlow(nodes) {
  const groups = new Map(),
    owner = new Map(),
    visible = [];
  for (const n of nodes) {
    for (const g of n.stack || []) {
      if (!groups.has(g.name)) groups.set(g.name, []);
      groups.get(g.name).push(n);
    }
    const root = n.group?.collapsed ? groups.get(n.group.name)[0] : n;
    owner.set(n.id, root);
    if (root === n) visible.push(n);
  }
  const links = [];
  for (const n of nodes)
    n.edges.forEach((id, slot) => {
      const from = owner.get(n.id),
        to = owner.get(id);
      if (to && from !== to) links.push({ from, to, source: n, slot });
    });
  return { groups, visible, links };
}

// Snap an input to a nearby free sequential output. Never replace a wire.
export function snapInput(nodes, visible, positions, node, point, zoom) {
  if (node.group?.collapsed || !node.actions.length || nodes.some((n) => n.edges.includes(node.id)))
    return;
  let best,
    limit = 29;
  for (const from of visible) {
    if (
      from === node ||
      from.group?.collapsed ||
      !from.actions.length ||
      from.logic.next ||
      (from.logic.mode && from.logic.mode !== "single")
    )
      continue;
    const left = positions.get(from.id);
    const distance = Math.hypot(point.x - left.x - 300, point.y - left.y) * zoom;
    if (distance >= limit || connect(nodes, from.id, node.id)) continue;
    limit = distance;
    best = { from, pos: { x: left.x + 300, y: left.y } };
  }
  return best;
}

export function containerStack(layer) {
  return [...(layer.flowParents || []), layer.flowGroup].filter(Boolean);
}

export function editStack(doc, node, group, key) {
  let stack = node.stack || [];
  if (!key) stack = [group, ...stack];
  else stack = stack.flatMap((g) => (g.name !== key ? [g] : group ? [group] : []));
  for (const layer of doc.layers) {
    if (!node.ids.has(layer.id)) continue;
    layer.flowParents = stack.length > 1 ? stack.slice(0, -1) : undefined;
    layer.flowGroup = stack.at(-1);
  }
}
