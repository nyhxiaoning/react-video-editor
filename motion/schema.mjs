export const BASE = Object.freeze({ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 });
export const families = ["Quad", "Cubic", "Quart", "Sine", "Expo"];
export const EASES = [
  "linear",
  ...families.flatMap((f) => ["in", "out", "inOut"].map((d) => d + f)),
];

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function object(value, path) {
  check(value && typeof value === "object" && !Array.isArray(value), path + " 必须为对象");
}

function number(value, path, min = -Infinity) {
  check(Number.isFinite(value) && value >= min, path + " 数值无效");
  return value;
}

function id(value, seen, path) {
  check(typeof value === "string" && value.trim(), path + " 缺少 id");
  check(!seen.has(value), path + " id 重复：" + value);
  seen.add(value);
}

// Intermediate keyframes are percentages of the animation's own duration.
// A keyframe's ease applies to the interval that arrives at that keyframe.
function expandProperty(pair, prop, path, animation, start, end) {
  object(pair, path);
  const endpoint = (key) =>
    pair[key] === undefined ? BASE[prop] : number(pair[key], path + "." + key);
  const keys = pair.keyframes === undefined ? [] : pair.keyframes;
  check(Array.isArray(keys), path + ".keyframes 必须为数组");
  const ease = pair.ease === undefined ? animation.ease : pair.ease;
  check(EASES.includes(ease), path + " 不支持的缓动：" + ease);
  const segments = [];
  let previousTime = start,
    previousValue = endpoint("from");
  function append(time, value, curve) {
    check(EASES.includes(curve), path + " 不支持的关键帧缓动：" + curve);
    check(time > previousTime, path + " 关键帧位置必须严格递增");
    segments.push({
      id: animation.id,
      start: previousTime,
      end: time,
      from: previousValue,
      to: value,
      ease: curve,
    });
    previousTime = time;
    previousValue = value;
  }
  for (const key of keys) {
    object(key, path + ".keyframes");
    number(key.at, path + ".at");
    check(key.at > 0 && key.at < 100, path + " 中间关键帧位置必须在 0% 与 100% 之间");
    append(
      start + animation.duration * (key.at / 100),
      number(key.value, path + ".value"),
      key.ease === undefined ? ease : key.ease,
    );
  }
  append(end, endpoint("to"), ease);
  return segments;
}

export function normalize(doc) {
  object(doc, "项目");
  object(doc.canvas, "canvas");
  const { canvas, layers, animations } = doc;
  for (const key of ["width", "height", "fps"]) {
    number(canvas[key], "canvas." + key, 1);
    check(Number.isInteger(canvas[key]), "canvas." + key + " 必须为整数");
  }
  check(typeof canvas.background === "string", "canvas.background 需要颜色值");
  check(Array.isArray(layers) && Array.isArray(animations), "layers 和 animations 必须为数组");
  const layerIds = new Set();
  const animIds = new Set();
  const tracks = new Map();
  for (const layer of layers) {
    object(layer, "图层");
    id(layer.id, layerIds, "图层");
    check(["rect", "circle", "text"].includes(layer.type), "不支持的图层类型：" + layer.type);
    for (const key of ["x", "y", "width", "height"]) {
      number(layer[key], layer.id + "." + key, ["width", "height"].includes(key) ? 1 : -Infinity);
    }
    if (layer.type === "text") {
      check(typeof layer.text === "string", layer.id + " 缺少文字");
      number(layer.fontSize, layer.id + ".fontSize", 1);
    }
    check(
      typeof (layer.type === "text" ? layer.color : layer.fill) === "string",
      layer.id + " 缺少颜色",
    );
    tracks.set(layer.id, {});
  }
  let duration = doc.duration === undefined ? 0 : number(doc.duration, "duration", 0);
  for (const a of animations) {
    object(a, "动效");
    id(a.id, animIds, "动效");
    const path = "动效 " + a.id;
    number(a.start, path + ".start", 0);
    check(number(a.duration, path + ".duration") > 0, path + " 时长必须大于零");
    check(EASES.includes(a.ease), path + " 不支持的缓动：" + a.ease);
    check(Array.isArray(a.targets) && a.targets.length, path + " 至少需要一个目标图层");
    check(new Set(a.targets).size === a.targets.length, path + " 目标图层重复");
    object(a.props, path + ".props");
    check(Object.keys(a.props).length, path + " 至少需要一个动画属性");
    const { step, from } = a.stagger === undefined ? { step: 0, from: "first" } : (a.stagger ?? {});
    number(step, path + ".stagger.step", 0);
    check(["first", "last", "center"].includes(from), path + " 错峰方向无效");
    for (const [index, target] of a.targets.entries()) {
      check(layerIds.has(target), path + " 引用了不存在的图层：" + target);
      const last = a.targets.length - 1;
      const offset =
        from === "center" ? Math.abs(index - last / 2) : from === "last" ? last - index : index;
      const start = a.start + offset * step;
      const end = number(start + a.duration, path + " 结束时间");
      duration = Math.max(duration, end);
      for (const [prop, pair] of Object.entries(a.props)) {
        check(Object.hasOwn(BASE, prop), path + " 不支持的属性：" + prop);
        const list = (tracks.get(target)[prop] ??= []);
        for (const segment of expandProperty(pair, prop, path + "." + prop, a, start, end)) {
          list.push(segment);
        }
      }
    }
  }
  for (const [target, properties] of tracks) {
    for (const [prop, list] of Object.entries(properties)) {
      list.sort((a, b) => a.start - b.start);
      for (let i = 1; i < list.length; i++) {
        check(
          list[i].start >= list[i - 1].end,
          target + "." + prop + " 动效重叠：" + list[i - 1].id + " / " + list[i].id,
        );
      }
    }
  }
  return {
    canvas,
    duration,
    layers: layers.map((layer) => ({ ...layer, tracks: tracks.get(layer.id) })),
  };
}

