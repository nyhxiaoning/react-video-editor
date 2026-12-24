import { createMotionTimeline } from "../../../motion/anime-runtime.mjs";

export function createPreview(scene, nodes, onTime, onComplete) {
  return createMotionTimeline(
    nodes,
    scene.duration,
    (add) => {
      for (const layer of scene.layers) {
        for (const [property, segments] of Object.entries(layer.tracks)) {
          for (const s of segments) {
            add(
              layer.id,
              property,
              { from: s.from, to: s.to, duration: s.end - s.start, ease: s.ease },
              s.start,
            );
          }
        }
      }
    },
    onTime,
    onComplete,
  );
}
