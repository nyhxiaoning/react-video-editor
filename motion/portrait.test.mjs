import test from "node:test";
import assert from "node:assert/strict";
import { comicInk, looks, portraitPrompt } from "../src/app/motion/portrait.mjs";

test("portrait presets retain identity, proportion and print settings", () => {
  const prompts = looks.map((_, look) =>
    portraitPrompt({ look, head: 69, ink: 81, lines: 42, dots: 0, border: 0 }),
  );
  assert.equal(new Set(prompts).size, 20);
  for (const p of prompts) {
    assert.match(p, /保留脸型/);
    assert.match(p, /69%/);
    assert.match(p, /墨线强度 42\/100，阴影网点浓度 0\/100/);
    assert.match(p, /无贴纸白边/);
  }
});
test("comic ink preserves alpha, supports a clean original and independent strokes and dots", () => {
  const source = new Uint8ClampedArray(16 * 16 * 4);
  for (let i = 0; i < 256; i++) source.set([i % 16 < 8 ? 48 : 193, 85, 123, i], 4 * i);
  function draw(ink, lines, dots) {
    const out = source.slice();
    comicInk(out, source, 16, ink, { look: 0, lines, dots });
    return out;
  }
  assert.deepEqual(draw(0, 100, 100), source);
  const flat = draw(1, 0, 0);
  assert.notDeepEqual(flat, source);
  assert.notDeepEqual(flat, draw(1, 100, 0));
  assert.notDeepEqual(flat, draw(1, 0, 100));
  for (let i = 0; i < 256; i++) assert.equal(flat[4 * i + 3], i);
});

import { silhouette, distort, defaultsFace } from "../src/app/motion/portrait-face.mjs";
test("head cutout keeps long side locks, removes disconnected faces and ignores empty masks", () => {
  const alpha = new Uint8ClampedArray(80 * 80);
  const pts = Array(478).fill({ x: 0.4, y: 0.4 });
  for (let y = 4; y < 70; y++) {
    alpha.fill(255, 80 * y + 16, 80 * y + (y < 48 ? 48 : 21));
    alpha.fill(255, 80 * y + 63, 80 * y + 71);
  }
  assert.deepEqual(silhouette(alpha, 80, 80, pts), { left: 16, top: 4, w: 32, h: 66 });
  assert.equal(alpha[65 * 80 + 18], 255);
  assert.equal(alpha[30 * 80 + 65], 0);
  assert.equal(silhouette(alpha.fill(0), 80, 80, pts), null);
});
test("feature controls are local, reversible and keep alpha intact", () => {
  const pts = Array(478).fill({ x: 50, y: 50 });
  pts[33] = { x: 24, y: 30 };
  pts[263] = { x: 76, y: 30 };
  const data = Uint8ClampedArray.from({ length: 40000 }, (_, i) => i % 239);
  const face = { pts, raw: { width: 100, height: 100, data } };
  assert.deepEqual(distort(face, defaultsFace), data);
  for (const key of ["eyes", "brows", "mouth", "nose", "expression"]) {
    const next = distort(face, { ...defaultsFace, [key]: key === "expression" ? 1 : 80 });
    assert.notDeepEqual(next, data);
    assert.equal(next[0], data[0]);
    for (let i = 3; i < data.length; i += 4) assert.equal(next[i], data[i]);
  }
  assert.deepEqual(distort(face, { ...defaultsFace, expression: 3, strength: 0 }), data);
});

import { featurePoints, headTransform, handles } from "../src/app/motion/portrait-face.mjs";
import { features } from "../src/app/motion/portrait-parts.mjs";
import { bodies } from "../src/app/motion/portrait.mjs";

test("calibration changes targets without moving pixels, edits move both face and motion overlays", () => {
  const pts = Array.from({ length: 478 }, () => ({ x: 50, y: 50 }));
  for (const [a, b, x, y] of [
    [33, 133, 28, 38],
    [362, 263, 72, 38],
    [70, 107, 28, 25],
    [336, 300, 72, 25],
    [13, 14, 50, 71],
  ]) {
    pts[a] = { x: x - 6, y };
    pts[b] = { x: x + 6, y };
  }
  pts[152] = { x: 50, y: 95 };
  const data = Uint8ClampedArray.from({ length: 40000 }, (_, i) => i % 233);
  const face = { pts, raw: { width: 100, height: 100, data } };
  const opts = { ...defaultsFace, head: 63, anchors: { 13: [0.05, -0.12] } };
  assert.deepEqual(distort(face, opts), data);
  const { unit, points } = featurePoints(face, opts);
  for (const [id] of handles) {
    const moved = { ...opts, offsets: { [id]: [0.06, -0.04] } };
    const next = featurePoints(face, moved).points;
    assert.ok(Math.abs(next[id][0] - points[id][0] - unit * 0.06) < 1e-6);
    assert.notDeepEqual(distort(face, moved), data);
    const anim = features(moved, face);
    assert.deepEqual(anim.eyes, [next[33], next[362]]);
    assert.deepEqual(anim.mouth, next[13]);
  }
});
test("extra editable hair margin leaves original chin and scale unchanged", () => {
  const opts = { ...defaultsFace, head: 66 };
  const transform = (pad) =>
    headTransform(
      {
        pts: { 152: { x: 90 + pad, y: 145 + pad } },
        raw: { width: 180 + 2 * pad, height: 225 + 2 * pad },
        frame: { left: pad, top: pad, w: 180, h: 225 },
      },
      opts,
    );
  assert.equal(transform(0).scale, transform(46).scale);
  assert.deepEqual(
    transform(0).project({ x: 70, y: 90 }),
    transform(46).project({ x: 116, y: 136 }),
  );
});
test("body and occupation choices can be combined independently", () => {
  assert.deepEqual(
    bodies.map((b) => b.name),
    ["经典", "男性", "女性", "儿童", "老人"],
  );
  for (const [body, b] of bodies.entries()) {
    for (let look = 15; look < 20; look++) {
      const prompt = portraitPrompt({ body, look, head: 62, ink: 80 });
      assert.ok(prompt.includes(b.name + "体型") && prompt.includes(looks[look][1]));
    }
  }
});
