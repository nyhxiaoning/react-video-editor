import { playback } from "../../../motion/flow-passes.mjs";
import { normalize } from "../../../motion/schema.mjs";
import { targetStart } from "../../../motion/object-blocks.mjs";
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
              {
                initial: s.initial,
                from: s.from,
                to: s.to,
                duration: s.end - s.start,
                ease: s.ease,
              },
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

// Switch only at a playback boundary, keeping the debugger's seek clock intact.
export function createClipPreview(doc, scene, node, members, complete) {
  const layers = scene.layers.filter((l) => node.ids.has(l.id));
  const base = { duration: node.end, layers };
  let player = createPreview(base, members, undefined, complete),
    round = 0,
    custom = false;
  return {
    prepare() {
      const clip = playback(doc, node, ++round);
      if (custom || clip.custom) {
        player.dispose();
        custom = !!clip.custom;
        const animations = clip.actions.flatMap((a) =>
          a.targets.flatMap((id, i) =>
            node.ids.has(id)
              ? [
                  {
                    ...a,
                    id: a.id + " / " + i,
                    targets: [id],
                    stagger: undefined,
                    start: targetStart(a, i),
                  },
                ]
              : [],
          ),
        );
        const next = custom
          ? normalize({ canvas: doc.canvas, layers, animations, duration: clip.end })
          : base;
        player = createPreview(next, members, undefined, complete);
      }
      return clip.end;
    },
    play: () => player.play(),
    seek: (t) => player.seek(t),
    pause: () => player.pause(),
    dispose: () => player.dispose(),
  };
}
