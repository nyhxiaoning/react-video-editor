import { blocks } from "./blocks.mjs";
import { actionLanes, timingGroups, editAction } from "./flow-timing.mjs";
import { targetStart } from "./object-blocks.mjs";

export const alternatives = blocks.filter((b) => b.steps.length === 1);
const matches = (edit, node, round) => edit.node === node.id && edit.round === round;

// Overrides are relative to the start of this visit, never to the global clock.
export function playback(doc, node, round) {
  const edit = doc.playEdits?.find((e) => matches(e, node, round));
  if (!edit) return node;
  const changes = new Map(edit.actions.map((a) => [a.id, a]));
  const actions = node.actions.map((a) => {
    const patch = changes.get(a.id);
    if (!patch) return a;
    const step = alternatives.find((b) => b.name === patch.effect)?.steps[0];
    const next = {
      ...a,
      duration: patch.duration,
      ...(step && { block: step.name, props: step.props, ease: step.ease }),
    };
    if (a.stagger) next.stagger = { ...a.stagger, step: patch.step ?? a.stagger.step };
    const first = Math.min(
      ...next.targets.flatMap((t, i) => (node.ids.has(t) ? [targetStart(next, i)] : [])),
    );
    next.start += node.start + patch.offset - first;
    return next;
  });
  const clip = { ...node, actions, custom: true };
  clip.end = timingGroups(clip).at(-1).end;
  return clip;
}

export function scheduleRows(plays, filter) {
  const byNode = new Map();
  for (const play of plays) {
    if (filter && play.node.id !== filter) continue;
    if (!byNode.has(play.node.id)) byNode.set(play.node.id, []);
    byNode.get(play.node.id).push(play);
  }
  const rows = [];
  let base = 0;
  for (const visits of byNode.values()) {
    let height = 1;
    for (const play of visits) {
      const shift = play.at - play.clip.start;
      for (const t of actionLanes(timingGroups(play.clip))) {
        height = Math.max(height, t.lane + 1);
        rows.push({
          ...t,
          play,
          multiple: visits.length > 1,
          start: t.start + shift,
          end: t.end + shift,
          lane: base + t.lane,
          key: JSON.stringify([play.node.id, play.round, t.a.id]),
        });
      }
    }
    base += height;
  }
  return rows;
}

export function editPlayback(doc, row, patch) {
  const { node, clip, round, at } = row.play;
  const rest = (doc.playEdits || []).filter((e) => !matches(e, node, round));
  if (patch.reset) {
    doc.playEdits = rest;
    return;
  }
  if (!row.multiple && !clip.custom && !patch.effect && patch.span === undefined) {
    const change = { ...patch };
    if (change.start !== undefined) change.start = Math.max(0, change.start - at + clip.start);
    editAction(doc, node, row.a.id, change);
    return;
  }
  const groups = timingGroups(clip);
  const group = groups.find((g) => g.items.some((i) => i.a.id === row.a.id));
  const changes = new Map(
    doc.playEdits?.find((e) => matches(e, node, round))?.actions.map((a) => [a.id, a]),
  );
  const ratio = patch.span === undefined ? 1 : patch.span / (clip.end - clip.start);
  const delta =
    patch.duration === undefined || patch.start !== undefined
      ? 0
      : Math.max(
          ...group.items.map(
            (t) => t.end + (t.a.id === row.a.id ? patch.duration - t.a.duration : 0),
          ),
        ) - group.end;
  // Round shared boundaries together to avoid fractional overlaps on export.
  const scale = (t) => (ratio === 1 ? t : Math.round(t * ratio));
  const actions = groups.flatMap((g) =>
    g.items.map(({ a, start }) => {
      const selected = a.id === row.a.id;
      let offset = start - clip.start + (g.start >= group.end ? delta : 0);
      if (selected && patch.start !== undefined) offset = patch.start - at;
      const duration =
        selected && patch.duration !== undefined
          ? patch.duration
          : scale(offset + a.duration) - scale(offset);
      if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(offset) || offset < 0)
        throw Error("动作须在本次播放内开始，时长须大于零");
      return {
        id: a.id,
        offset: scale(offset),
        duration,
        ...(a.stagger && { step: (a.stagger.step ?? 0) * ratio }),
        effect: selected && patch.effect !== undefined ? patch.effect : changes.get(a.id)?.effect,
      };
    }),
  );
  doc.playEdits = [...rest, { node: node.id, round, actions }];
}
