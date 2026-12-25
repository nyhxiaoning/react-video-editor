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
    const { flowPosition: pos, flowGroup } = doc.layers.find((l) => l.id === n.id);
    n.group = flowGroup;
    if ([pos?.x, pos?.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 50000)) n.pos = pos;
  }
  return nodes;
}

export function arrange(nodes) {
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
      positions.set(n.id, { x: 44 + (i % 3) * 348, y: 42 + Math.floor(i / 3) * 334 });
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
    if (n.group) {
      if (!groups.has(n.group.name)) groups.set(n.group.name, []);
      groups.get(n.group.name).push(n);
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
