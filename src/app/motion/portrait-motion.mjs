export const actionDefaults = {
  blink: true,
  speak: true,
  emotion: true,
  head: "跟随对白",
  arms: "挥手",
  legs: "踏步",
  amount: 75,
};
export const feelings = ["自然", "开心", "惊讶", "委屈", "生气"];
export const overlays = ["眨眼", "开口", "圆口", "扁口", ...feelings.slice(1)];
export function feeling(text) {
  if (/生气|讨厌|可恶|气死|闭嘴|😡|😠/.test(text)) return "生气";
  if (/伤心|难过|呜|哭|委屈|对不起|😢|😭/.test(text)) return "委屈";
  if (/哈哈|开心|太好|好棒|喜欢|谢谢|爱你|[😂😊🤣]/u.test(text)) return "开心";
  if (/[!?！？]|怎么|天哪|哇|真的|😲/.test(text)) return "惊讶";
  return "自然";
}
// Text timing is a visual approximation. Punctuation consumes time without speech.
export function speechCues(lines, speaker) {
  const cues = [];
  let start = 0;
  for (const line of lines) {
    const ms = line.ms,
      text = line.text.trim();
    if (line.speaker === speaker && line.style !== "旁白" && text) {
      const mood = feelings.includes(line.feeling) ? line.feeling : feeling(text);
      const syllables = [];
      if (line.style === "对白") {
        const units = Array.from(text);
        const unit = ms / units.length;
        const stride = Math.max(1, Math.ceil(85 / unit));
        for (let i = 0; i < units.length;) {
          const char = units[i];
          if (/[\s\p{P}\p{S}]/u.test(char)) {
            i++;
            continue;
          }
          let n = 1;
          while (n < stride && i + n < units.length && !/[\s\p{P}\p{S}]/u.test(units[i + n])) n++;
          const id = /[ouü哦我说不呜有多么喔过要好无]/i.test(char)
            ? "圆口"
            : /[ie你一是谢谢的也真嘿里来见]/i.test(char)
              ? "扁口"
              : "开口";
          const length = unit * n,
            beats = Math.min(4, Math.ceil(length / 470));
          for (let b = 0; b < beats; b++) {
            const size = length / beats;
            syllables.push({ id, start: start + i * unit + b * size, ms: size });
          }
          i += n;
        }
      }
      cues.push({
        start,
        ms,
        mood,
        syllables,
        negative: /不要|不是|不行|没有|拒绝|别/.test(text) || mood === "生气",
      });
    }
    start += ms;
  }
  return cues;
}
export function compilePortrait(layers, lines, speaker = 0, settings = {}) {
  const opts = { ...actionDefaults, ...settings };
  const duration = lines.reduce((sum, l) => sum + l.ms, 0);
  const cues = speechCues(lines, speaker),
    animations = [];
  const intensity = opts.amount / 100;
  function track(id, targets, prop, points, base = 0) {
    if (!targets.length) return;
    const map = new Map();
    for (const [ms, value] of points) {
      const at = +((100 * ms) / duration).toFixed(6);
      if (at > 0 && at < 100) map.set(at, value);
    }
    const keyframes = Array.from(map, ([at, value]) => ({ at, value })).sort((a, b) => a.at - b.at);
    animations.push({
      id,
      targets,
      start: 0,
      duration,
      ease: "inOutSine",
      props: { [prop]: { from: base, to: base, keyframes } },
    });
  }
  const head = layers.filter((l) => ["头部", "后发", ...overlays].includes(l.id)).map((l) => l.id);
  const masks = Object.fromEntries(overlays.map((id) => [id, []]));
  if (opts.blink) {
    for (let t = Math.min(850, duration * 0.48); t < duration - 35; t += 2630) {
      masks.眨眼.push([t - 75, 0], [t - 17, 1], [t + 16, 1], [Math.min(t + 102, duration), 0]);
    }
  }
  for (const c of cues) {
    if (opts.speak)
      for (const { id, start, ms } of c.syllables) {
        const pulse = masks[id];
        pulse.push(
          [start, 0],
          [start + ms * 0.32, 1],
          [start + ms * 0.58, 0.98],
          [start + ms * 0.94, 0],
        );
      }
    if (opts.emotion && c.mood !== "自然") {
      const ramp = Math.min(155, c.ms * 0.23);
      masks[c.mood].push(
        [c.start, 0],
        [c.start + ramp, 1],
        [c.start + c.ms - ramp, 1],
        [c.start + c.ms, 0],
      );
    }
  }
  for (const id of overlays)
    if (layers.some((l) => l.id === id)) track(id + "显隐", [id], "opacity", masks[id]);
  const nod = [],
    shake = [];
  const spans =
    opts.head === "跟随对白"
      ? cues
      : opts.head === "静止"
        ? []
        : [{ start: 0, ms: duration, negative: opts.head === "摇头" }];
  for (const { start, ms, negative } of spans) {
    const count = Math.min(100, Math.max(1, Math.round(ms / 1600)));
    for (let i = 0; i < count; i++) {
      const a = start + (i * ms) / count,
        d = Math.min(950, ms / count);
      if (negative)
        shake.push(
          [a, 0],
          [a + d * 0.22, -9 * intensity],
          [a + d * 0.52, 9 * intensity],
          [a + d * 0.8, -4 * intensity],
          [a + d, 0],
        );
      else
        nod.push(
          [a, 0],
          [a + d * 0.31, 13 * intensity],
          [a + d * 0.62, -3 * intensity],
          [a + d, 0],
        );
    }
  }
  if (nod.length) {
    track("点头", head, "y", nod);
    track(
      "低头透视",
      head,
      "scale",
      nod.map(([t, v]) => [t, 1 - v * 0.003]),
      1,
    );
  }
  if (shake.length) track("摇头", head, "rotate", shake);
  function swing(id, prop, peak, period) {
    const count = Math.max(1, Math.min(200, Math.round(duration / period))),
      points = [];
    for (let i = 0; i < count; i++) {
      const start = (i * duration) / count,
        dt = duration / count;
      points.push([start + dt * 0.25, peak * intensity], [start + dt * 0.75, -peak * intensity]);
    }
    track(id + prop, [id], prop, points);
  }
  if (opts.arms !== "静止") {
    swing("右臂", "rotate", opts.arms === "挥手" ? 24 : 31, 780);
    if (opts.arms === "双臂摆动") swing("左臂", "rotate", -31, 780);
  }
  if (opts.legs !== "静止") {
    for (const [id, dir] of [
      ["左腿", 1],
      ["右腿", -1],
    ]) {
      swing(id, "rotate", dir * (opts.legs === "踢腿" ? 32 : 10), 940);
      swing(id, "y", dir * 5, 940);
    }
  }
  return {
    canvas: { width: 512, height: 512, fps: 30, background: "transparent" },
    duration,
    layers,
    animations,
  };
}
