import { mount } from "../../../../motion/assembly.mjs";
import { prepare } from "./animation.mjs";
import { animals, defaults, moods } from "./stickers.mjs";

// Flatten the local head group into one movable character. All motion
// targets keep their own layer IDs and local coordinate system.
export function insertAnimal(doc, source, label, start = 0, placement) {
  const { width, height } = doc.canvas;
  const count = new Set(doc.layers.filter((l) => l.moduleType === "Animal").map((l) => l.group))
    .size;
  const used = new Set([
    ...doc.layers.flatMap((l) => [l.id, l.group]),
    ...doc.animations.map((a) => a.id),
  ]);
  let number = 0,
    group;
  do {
    group = label + " " + ++number;
  } while (
    used.has(group) ||
    [...source.layers, ...source.animations].some((l) => used.has(group + " / " + l.id))
  );
  const prefix = (id) => group + " / " + id;
  const layers = source.layers.map((l) => ({
    ...l,
    group,
    moduleType: "Animal",
    id: prefix(l.id),
  }));
  const srcW = source.canvas?.width || 512;
  const srcH = source.canvas?.height || 512;
  const size = Math.min(width * 0.46, height * 0.65);
  const { x, y, side } = placement ?? {
    x: width * [0.5, 0.25, 0.75][count % 3],
    y: height * (count % 6 < 3 ? 0.5 : 0.33),
    side: size,
  };
  mount(layers, { x: srcW / 2, y: srcH / 2 }, 0, side / Math.max(srcW, srcH), { x, y });
  if (!placement) {
    const caption = layers.find((l) => l.type === "text");
    if (caption && /^#[a-f\d]{6}$/i.test(doc.canvas.background)) {
      const [r, g, b] = doc.canvas.background
        .slice(1)
        .match(/../g)
        .map((c) => parseInt(c, 16));
      if (0.299 * r + 0.587 * g + 0.114 * b < 136) caption.color = "#fffaf2";
    }
  }
  doc.layers.push(...layers);
  doc.animations.push(
    ...source.animations.map((a) => ({
      ...a,
      id: prefix(a.id),
      start: start + a.start,
      targets: a.targets.map(prefix),
    })),
  );
  // Anime.js holds the first value before a track starts. Gate only layers
  // that are visible at time zero, without overlapping the blink tracks.
  if (start > 0) {
    const hidden = new Set(
      source.animations.filter((a) => a.props.opacity?.from === 0).flatMap((a) => a.targets),
    );
    const duration = Math.min(1, start);
    doc.animations.push({
      id: prefix("入场"),
      start: start - duration,
      duration,
      ease: "linear",
      targets: source.layers.filter((l) => !hidden.has(l.id)).map((l) => prefix(l.id)),
      props: { opacity: { from: 0, to: 1 } },
    });
  }
  doc.duration = Math.max(doc.duration ?? 0, start + source.duration);
  const focus =
    source.layers.find((l) => l.id === "脸部") ||
    source.layers.find((l) => l.id.includes("头")) ||
    source.layers[0];
  return prefix(focus.id);
}

export async function castSheet(mood) {
  const doc = {
    canvas: { width: 1280, height: 960, fps: 30, background: "#fff3db" },
    duration: 0,
    layers: [],
    animations: [],
  };
  for (const [i, [, name]] of animals.entries()) {
    const model = await prepare({
      ...defaults,
      animal: i,
      mood: mood ?? i % moods.length,
      caption: name,
    });
    insertAnimal(doc, model.documentData(), name, 0, {
      x: 160 + (i % 4) * 320,
      y: 160 + Math.floor(i / 4) * 320,
      side: 304,
    });
  }
  return doc;
}
