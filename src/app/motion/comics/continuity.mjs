import { animals, moods } from "../animals/stickers.mjs";
import { places, colors, materialize } from "./screenplay.mjs";

const label = (c) => c.name?.trim() || c.breed || animals[c.animal][1];
const type = (c) => (c.photo ? "照片角色" : c.cut ? "漫画人物" : c.breed || animals[c.animal][1]);
const short = (text, n) =>
  text.length <= n
    ? text
    : text.slice(0, Math.floor(n * 0.52)) + "…" + text.slice(-Math.ceil(n * 0.48));
export function fixedCast(page) {
  return page.cast.flatMap((c, slot) =>
    c.enabled ? [{ c, slot, label: label(c), type: type(c), origin: "锁定" }] : [],
  );
}
function describe(p) {
  return [
    p.scene,
    p.caption,
    ...p.lines.map(
      (l) => l.text && (l.style === "旁白" ? "旁白" : label(p.cast[l.speaker])) + "：" + l.text,
    ),
  ]
    .filter(Boolean)
    .join(" / ");
}
export function recap(chapter) {
  return chapter.panels.map(describe).filter(Boolean).join(" → ");
}
export function castNotes(series) {
  const roles = new Map();
  for (const chapter of series.episodes)
    for (const p of chapter.panels)
      for (const { c, label: name, type: kind } of fixedCast(p)) {
        const key = JSON.stringify([name, kind]);
        roles.set(key, {
          key,
          name,
          kind,
          look: c.cut ? [c.cut, c.hair, c.shirt].join(" ") : kind,
          note: series.memory?.roles?.[key] ?? "",
        });
      }
  return [...roles.values()];
}
export function continuity(series, episode, index, line, mode) {
  const history = series.episodes.map((e, i) => ({
    i,
    text:
      "第" +
      (i + 1) +
      "话《" +
      e.title +
      "》" +
      ((typeof e.summary === "string" && e.summary.trim()) || recap(e)),
  }));
  const roles = castNotes(series).sort((a, b) => Number(!!b.note) - Number(!!a.note));
  const target =
    mode === "故事" || mode === "笑话" || mode === "日常记录" ? history.length : episode;
  const budget = Math.max(20, Math.floor(8290 / history.length) - 10);
  const events = history
    .map(
      ({ i, text }) =>
        short(text, budget) + (i === target ? "【当前话】" : i > target ? "【已写后文】" : ""),
    )
    .join("\n");
  const chapter = series.episodes[episode];
  const focus =
    mode === "单格"
      ? chapter.panels
          .map((p, i) =>
            Math.abs(i - index) <= 2
              ? "第" +
                (i + 1) +
                "格" +
                (i === index ? "【只重写这格第" + (line + 1) + "句】" : "") +
                " " +
                short(describe(p), 500)
              : "",
          )
          .filter(Boolean)
          .join("\n") +
        "\n当前句：" +
        chapter.panels[index].lines[line].text
      : "";
  return [
    "系列：" + short(series.name, 80),
    "固定设定：" + short(String(series.memory?.canon ?? ""), 1800),
    focus,
    "角色档案：" + short(roles.map((r) => r.name + "（" + r.look + "）" + r.note).join("\n"), 4000),
    "剧情时间线：" + short(events, 8400),
  ]
    .join("\n")
    .slice(0, 17900);
}

// Resolve the locked slots locally. No image IDs, layouts or asset references come from the model.
export function realize(plan, choices, base, { cast, scene, single, line = 0 }) {
  const story = materialize(plan, choices);
  story.panels = story.panels.map((generated) => {
    const next = single ? structuredClone(base) : { ...generated };
    const spoken = generated.lines[0];
    if (cast) {
      next.cast = structuredClone(base.cast);
      choices.forEach(({ slot }, i) => {
        const { mood, pose, motion, acting } = generated.cast[i];
        Object.assign(next.cast[slot], { mood, pose, motion });
        if (acting) next.cast[slot].acting = acting;
      });
      spoken.speaker = choices[spoken.speaker].slot;
      if (!single)
        for (const key of ["order", "hidden", "locked"])
          next[key] = base[key]?.filter((id) => id.startsWith("actor"));
    } else if (single) {
      const remaining = next.lines.filter((_, i) => i !== line);
      // Retain speakers still needed by other lines even when the model recasts this beat.
      next.cast = generated.cast;
      const remap = new Map();
      for (const l of remaining) {
        if (!remap.has(l.speaker)) {
          const old = base.cast[l.speaker];
          let slot = next.cast.findIndex(
            (c) =>
              c.enabled &&
              label(c) === label(old) &&
              type(c) === type(old) &&
              c.photo === old.photo,
          );
          if (slot < 0) {
            slot = next.cast.findIndex((c) => !c.enabled);
            if (slot < 0) slot = next.cast.length;
            next.cast[slot] = structuredClone(old);
          }
          remap.set(l.speaker, slot);
        }
        l.speaker = remap.get(l.speaker);
      }
      for (const key of ["order", "locked", "hidden"])
        next[key] = base[key]?.filter((id) => !id.startsWith("actor"));
    }
    if (scene) {
      next.scene = base.scene;
      next.bg = base.bg;
    } else {
      next.scene = generated.scene;
      next.bg = generated.bg;
    }
    if (single) {
      next.caption = generated.caption;
      next.lines[line] = { ...next.lines[line], ...spoken, ms: next.lines[line].ms };
    }
    return next;
  });
  return story;
}
export function setting(page) {
  return [page.scene || places[0], colors[page.bg]].join(" · ");
}
export function actingLabel(c) {
  return [label(c), moods[c.mood][0], c.pose, c.motion || "跟随表情"].filter(Boolean).join(" · ");
}
