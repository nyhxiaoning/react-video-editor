export function toAnimeJS(project, runtime) {
  return `// Anime.js v4 · import { mountMotion } from "./animation.mjs";
// const motion = mountMotion(document.querySelector("#stage"));
// motion.play();  motion.seek(500);  motion.dispose();
export const project = ${JSON.stringify(project, null, 2)};

export function mountMotion(container) {
  const scene = normalize(project);
  const { stage, nodes } = createLayers(container, scene);
  const player = createMotionTimeline(nodes, scene.duration, add => {
    for (const layer of scene.layers) {
      for (const [property, segments] of Object.entries(layer.tracks)) {
        for (const { start, end, initial, from, to, ease } of segments) {
          add(layer.id, property, { initial, from, to, duration: end - start, ease }, start);
        }
      }
    }
  });
  return { ...player, dispose() { player.dispose(); stage.remove(); } };
}

function createLayers(container, {canvas, layers}) {
  const stage = document.createElement("div");
  Object.assign(stage.style, { position: "relative", overflow: "hidden",
    width: canvas.width + "px", height: canvas.height + "px", backgroundColor: canvas.background });
  const nodes = new Map();
  for (const l of layers) {
    const node = document.createElement("div");
    node.dataset.layer = l.id;
    Object.assign(node.style, { position: "absolute", left: l.x + "px", top: l.y + "px",
      width: l.width + "px", height: l.height + "px", overflow: "hidden",
      borderRadius: l.type === "circle" ? "50%" : "0", backgroundColor: l.fill ?? "",
      color: l.color ?? "", font: "bold " + (l.fontSize ?? 16) + "px/1.05 Arial, sans-serif",
      whiteSpace: "pre-wrap", overflowWrap: "anywhere" });
    if (l.part || l.mountAngle || l.mountScale || l.phase || l.pivotX !== undefined || l.pivotY !== undefined) Object.assign(node.style, partStyle(l));
    if (l.type === "text") node.textContent = l.text;
    nodes.set(l.id, node);
    stage.append(node);
  }
  container.append(stage);
  return { stage, nodes };
}

${runtime.trim()}
`;
}
