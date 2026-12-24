import { createTimeline } from "animejs";

// Each segment has its own Anime.js target. This preserves held values when
// seeking backwards across a gap followed by a discontinuous starting value.
export function createMotionTimeline(
  nodes,
  duration,
  configure,
  onTime = () => {},
  onComplete = () => {},
) {
  const tracks = new Map();
  for (const [id, node] of nodes) tracks.set(id, { node, properties: new Map() });
  function paint(ms) {
    for (const { node, properties } of tracks.values()) {
      if (!node) continue;
      const pose = { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 };
      for (const [name, segments] of properties) {
        pose[name] = segments[0].from;
        for (const s of segments) {
          if (ms < s.start) break;
          pose[name] = ms >= s.end ? s.to : s.value;
        }
      }
      node.style.transform = `translate(${pose.x}px,${pose.y}px) rotate(${pose.rotate}deg) scale(${pose.scale})`;
      node.style.opacity = pose.opacity;
    }
    onTime(ms);
  }
  const timeline = createTimeline({
    autoplay: false,
    onRender: (t) => paint(t.currentTime),
    onComplete,
  });
  configure((id, property, { from, to, duration, ease }, start) => {
    const properties = tracks.get(id).properties;
    if (!properties.has(property)) properties.set(property, []);
    const segment = { start, end: start + duration, from, to, value: from };
    properties.get(property).push(segment);
    timeline.add(segment, { value: [from, to], duration, ease }, start);
  });
  for (const { properties } of tracks.values()) {
    for (const segments of properties.values()) segments.sort((a, b) => a.start - b.start);
  }
  timeline.add({ elapsed: 0 }, { elapsed: 1, duration: Math.max(1, duration), ease: "linear" }, 0);
  const player = {
    seek(ms) {
      const time = Math.max(0, Math.min(duration, ms));
      timeline.seek(time, true);
      paint(time);
    },
    play() {
      timeline.play();
    },
    pause() {
      timeline.pause();
    },
    dispose() {
      timeline.revert();
    },
  };
  player.seek(0);
  return player;
}
