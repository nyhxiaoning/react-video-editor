export function blankPanel(p) {
  const cast = structuredClone(p.cast);
  return {
    cast,
    ...(p.props ? { props: structuredClone(p.props) } : {}),
    ...Object.fromEntries(
      ["order", "hidden", "locked"]
        .filter((k) => Array.isArray(p[k]))
        .map((k) => [k, p[k].filter((id) => id.startsWith("actor") || id.startsWith("prop"))]),
    ),
    bg: p.bg,
    comicStyle: p.comicStyle,
    dialogueMode: p.dialogueMode,
    scene: p.scene,
    ink: p.ink,
    font: p.font,
    caption: "",
    lines: [{ speaker: cast.findIndex((c) => c.enabled), text: "", ms: 2200, style: "对白" }],
  };
}
export function fourPanels(template) {
  const panels = structuredClone(template.panels);
  while (panels.length < 4) panels.push(blankPanel(panels.at(-1)));
  return { title: template.title, panels };
}
export function stripTimes(p) {
  if (p.dialogueMode === "static") return [printTime(p)];
  let t = 0;
  return p.lines.map((l) => {
    const sample = t + l.ms * 0.45;
    t += l.ms;
    return sample;
  });
}
export function printTime(p) {
  if (p.dialogueMode === "accumulate")
    return p.lines.reduce((sum, line) => sum + line.ms, 0) - p.lines.at(-1).ms * 0.6;
  const i =
    Number.isInteger(p.printLine) && p.printLine >= 0 && p.printLine < p.lines.length
      ? p.printLine
      : 0;
  return p.lines.slice(0, i).reduce((n, l) => n + l.ms, 0) + p.lines[i].ms * 0.4;
}
export async function sheetImage(series, episode, frames) {
  const story = series.episodes[episode],
    rows = Math.ceil(story.panels.length / 2);
  const w = Math.min(1120, Math.floor((14500 / rows) * 1.48));
  if (w < 240) throw Error("篇章过长，请分篇导出");
  const h = Math.round((w * 720) / 1120),
    margin = Math.round(w * 0.04),
    gap = Math.round(w * 0.022);
  const c = document.createElement("canvas"),
    cell = document.createElement("canvas");
  cell.width = w;
  cell.height = h;
  c.width = w * 2 + margin * 2 + gap;
  c.height = rows * (h + gap) + margin * 5;
  const g = c.getContext("2d");
  g.fillStyle = "#fff8e7";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#30243a";
  g.font = "bold " + Math.round(margin * 1.5) + "px sans-serif";
  g.fillText(story.title || "未命名", margin, margin * 2.5, w);
  g.font = "bold " + margin + "px sans-serif";
  g.textAlign = "right";
  g.fillText(series.name + "  ·  第 " + (episode + 1) + " 话", c.width - margin, margin * 2.5, w);
  for (const [i, p] of story.panels.entries()) {
    const f = await frames({ panels: [p] });
    f.draw(cell, printTime(p));
    g.drawImage(cell, margin + (i % 2) * (w + gap), margin * 4 + Math.floor(i / 2) * (h + gap));
  }
  const blob = await new Promise((resolve) => c.toBlob(resolve));
  if (!blob) throw Error("排版导出失败，请减少格数");
  return blob;
}

export function moveLine(p, i, to) {
  const pinned = p.lines[p.printLine];
  const [line] = p.lines.splice(i, 1);
  if (to !== null) p.lines.splice(to, 0, line);
  if (pinned) p.printLine = Math.max(0, p.lines.indexOf(pinned));
}
