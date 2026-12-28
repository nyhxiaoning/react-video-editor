export const partLabels = {
  head: "头部",
  body: "躯干",
  la: "左上臂",
  lb: "左前臂",
  lhand: "左手",
  ra: "右上臂",
  rb: "右前臂",
  rhand: "右手",
  lt: "左大腿",
  ls: "左小腿",
  lfoot: "左脚",
  rt: "右大腿",
  rs: "右小腿",
  rfoot: "右脚",
};
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function lengthOf(b, k) {
  if (k === "body") return b.lengths?.body ?? 108;
  if (k === "head") return b.headSize * 0.82;
  if (k.endsWith("hand")) return 26;
  if (k.endsWith("foot")) return 22;
  return (
    (b.lengths?.[k] ?? ("ab".includes(k[1]) ? 0.64 : 0.67)) * ("ab".includes(k[1]) ? b.arm : b.leg)
  );
}
export function baseOf(b, k) {
  const arm = k[1] === "a";
  const [x, y] = b.bases?.[k] ?? [(k[0] === "l" ? -1 : 1) * (arm ? 51 : 28), arm ? -79 : 0];
  return [(x * b.width) / 100, (y * lengthOf(b, "body")) / 108];
}
export function validBindings(b) {
  const point = (p) =>
    Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n) && n >= 0 && n <= 512);
  const dict = (obj) => obj == null || (typeof obj === "object" && !Array.isArray(obj));
  return (
    dict(b.bases) &&
    dict(b.lengths) &&
    dict(b.skins) &&
    Object.entries(b.bases ?? {}).every(
      ([k, p]) =>
        /^[lr][at]$/.test(k) &&
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((n) => Number.isFinite(n) && Math.abs(n) <= 200),
    ) &&
    Object.entries(b.lengths ?? {}).every(
      ([k, v]) =>
        Number.isFinite(v) &&
        (k === "body" ? v >= 60 && v <= 155 : /^[lr][abts]$/.test(k) && v >= 0.25 && v <= 1.25),
    ) &&
    Object.entries(b.skins ?? {}).every(
      ([k, s]) =>
        Object.hasOwn(partLabels, k) &&
        typeof s?.photo === "string" &&
        s.photo.length > 0 &&
        point(s.a) &&
        point(s.z) &&
        Math.hypot(s.a[0] - s.z[0], s.a[1] - s.z[1]) >= 5 &&
        Number.isFinite(s.scale) &&
        s.scale >= 0.25 &&
        s.scale <= 2 &&
        Array.isArray(s.path) &&
        s.path.length >= 3 &&
        s.path.length <= 128 &&
        s.path.every(point),
    )
  );
}
export function fitSkin(photo, k, path) {
  const xs = path.map((p) => p[0]),
    ys = path.map((p) => p[1]),
    x = (Math.max(...xs) + Math.min(...xs)) / 2,
    y = Math.min(...ys),
    h = Math.max(...ys) - y;
  const [start, end] = k === "head" ? [0.94, 0.48] : k === "body" ? [0.91, 0.075] : [0.12, 0.88];
  return { photo, path, a: [x, y + h * start], z: [x, y + h * end], scale: 1 };
}
// The two pins map a source axis to a bone in local coordinates.
export function mapping(b, k) {
  const { a, z, scale, path } = b.skins[k];
  const dx = z[0] - a[0],
    dy = z[1] - a[1];
  const angle = ((k === "body" || k === "head" ? -1 : 1) * Math.PI) / 2 - Math.atan2(dy, dx);
  const size = (lengthOf(b, k) * scale) / Math.max(5, Math.hypot(dx, dy));
  const u = size * Math.cos(angle),
    v = size * Math.sin(angle);
  const xs = [],
    ys = [];
  for (const [x, y] of path) {
    xs.push(u * (x - a[0]) - v * (y - a[1]));
    ys.push(v * (x - a[0]) + u * (y - a[1]));
  }
  const px = clamp(Math.ceil(-Math.min(...xs)) + 2, 0, 300),
    py = clamp(Math.ceil(-Math.min(...ys)) + 2, 0, 300);
  return {
    u,
    v,
    box: [
      px + clamp(Math.ceil(Math.max(...xs)) + 2, 1, 300),
      py + clamp(Math.ceil(Math.max(...ys)) + 2, 1, 300),
      px,
      py,
    ],
  };
}
