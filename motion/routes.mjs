// The first output stays in "next" for projects created before branching.
export function branches(logic = {}) {
  const ids = [logic.next];
  if (logic.mode === "parallel") ids.push(...(logic.parallel || []));
  if (logic.mode === "if") ids.push(logic.otherwise);
  return ids;
}

export function hasExit(logic) {
  return logic.mode === "loop" || (logic.mode === "parallel" && logic.waitAll);
}
export function outputs(logic = {}) {
  const ids = branches(logic);
  if (hasExit(logic) && logic.after) ids.push(logic.after);
  return ids;
}
export function routesFor(logic, count, origin, variables = new Map()) {
  const ids = branches(logic);
  if (logic.mode === "if") {
    const yes =
      logic.test === "variable"
        ? compare(variables.get(logic.read) || 0, logic.compare, logic.threshold ?? 1)
        : logic.test === "odd"
          ? count % 2 === 1
          : logic.test === "click"
            ? origin === "click"
            : count === 1;
    return [ids[yes ? 0 : 1]].filter(Boolean);
  }
  return [...new Set(ids.filter(Boolean))];
}

function compare(v, op, t) {
  if (op === "eq") return v === t;
  if (op === "lt") return v < t;
  if (op === "gt") return v > t;
  if (op === "lte") return v <= t;
  return v >= t;
}
export function reachableClips(clips) {
  const byId = new Map();
  for (const c of clips) for (const id of c.ids) byId.set(id, c);
  const result = new Set(clips.filter((c) => c.trigger));
  for (const c of result) {
    if (c.logic?.emit) for (const t of clips) if (t.logic?.listen === c.logic.emit) result.add(t);
    for (const id of outputs(c.logic)) {
      if (byId.has(id)) result.add(byId.get(id));
    }
  }
  return [...result];
}

export function routePatch(logic, slot, id) {
  if (logic.mode === "parallel") {
    const ids = branches(logic);
    ids[slot] = id;
    const [next, ...parallel] = new Set(ids.filter(Boolean));
    return { next, parallel };
  }
  return slot === 1 ? { otherwise: id } : { next: id };
}

export function changeMode(logic, mode) {
  const [next, second, ...others] = branches(logic);
  return {
    mode,
    after: undefined,
    waitAll: false,
    next: mode === "if" ? next : next || second,
    parallel:
      mode === "parallel"
        ? [second, ...others].filter((id) => id && id !== (next || second))
        : undefined,
    otherwise: mode === "if" ? second : undefined,
  };
}

export function remapLinks(layer, map) {
  const l = layer.logic;
  if (!l) return;
  for (const key of ["next", "otherwise", "after"]) if (l[key]) l[key] = map(l[key]);
  if (l.parallel) l.parallel = l.parallel.map(map).filter(Boolean);
  if (l.mode === "parallel") Object.assign(l, routePatch(l, 0, l.next));
}
