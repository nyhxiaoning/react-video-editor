import {
  finishes,
  framing,
  uploadShape,
  visibleBounds,
  harmonize,
} from "../src/app/motion/head-comic.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { validHead, headDefaults, petOptions } from "../src/app/motion/comics/heads.mjs";
import { drawHead } from "../src/app/motion/head-image.mjs";
import { pet, human, dress } from "../src/app/motion/comics/roles.mjs";
import { project } from "../src/app/motion/animals/animation.mjs";
import { defaults } from "../src/app/motion/animals/stickers.mjs";

const head = { photo: "local-id", name: "头像", ...headDefaults, x: 10, y: -5, shape: "circle" };
test("optional replacement survives wardrobe changes and rejects invalid backup settings", () => {
  const actor = human("女性");
  actor.headSwap = head;
  const next = dress("女性", "职场", actor);
  assert.deepEqual(next.headSwap, head);
  assert.deepEqual(next.rig.clip, actor.rig.clip);
  assert(validHead(head));
  assert(validHead(undefined));
  for (const patch of [{ zoom: 0 }, { x: 81 }, { photo: "" }, { shape: "other" }])
    assert(!validHead({ ...head, ...patch }));
});
test("animal replacements keep body motion but remove the original eyes", () => {
  const c = pet(1, { headSwap: head, breed: "柯基" });
  const doc = project({ ...defaults, ...c, ...petOptions(c.headSwap), photo: "test", caption: "" });
  assert(doc.layers.some((l) => l.asset === "body"));
  assert(doc.layers.some((l) => l.asset === "face"));
  assert(!doc.layers.some((l) => l.asset === "eyes" || l.asset === "rest"));
  assert(doc.animations.some((a) => a.targets.includes("脸部")));
});
test("round avatars cover the crop while original images fit without distortion", () => {
  const img = { width: 200, height: 100 },
    calls = [];
  const ctx = Object.fromEntries(
    ["save", "translate", "beginPath", "arc", "clip", "drawImage", "restore"].map((k) => [
      k,
      (...args) => calls.push([k, ...args]),
    ]),
  );
  drawHead(ctx, img, head, 50, 50, 100);
  assert.deepEqual(calls[1], ["translate", 60, 45]);
  assert.deepEqual(calls.at(-2), ["drawImage", img, -100, -50, 200, 100]);
  assert(calls.some((c) => c[0] === "clip"));
  calls.length = 0;
  drawHead(ctx, img, { ...head, shape: "original" }, 50, 50, 100);
  assert.deepEqual(calls.at(-2), ["drawImage", img, -50, -25, 100, 50]);
  assert(!calls.some((c) => c[0] === "clip"));
});
test("comic settings round-trip without changing legacy heads or accepting invalid ranges", () => {
  assert(validHead(head));
  for (const finish of Object.values(finishes)) {
    const current = { ...head, ...framing, ...finish, comic: true, shape: "face" };
    assert(validHead(JSON.parse(JSON.stringify(current))));
    for (const patch of [
      { comic: "on" },
      { ink: 101 },
      { lines: -1 },
      { dots: NaN },
      { blend: 120 },
      { crop: 99 },
      { panX: 101 },
      { panY: -101 },
    ]) {
      assert(!validHead({ ...current, ...patch }));
    }
  }
});
test("opaque uploads use a face crop and transparent artwork anchors to visible pixels", () => {
  const rgba = new Uint8ClampedArray(4 * 4 * 4).fill(255);
  assert.equal(uploadShape(rgba, 4, 4), "face");
  rgba.fill(0);
  assert.throws(() => uploadShape(rgba, 4, 4));
  rgba[23] = 255;
  rgba[43] = 255;
  assert.equal(uploadShape(rgba, 4, 4), "original");
  assert.deepEqual(visibleBounds(rgba, 4, 4), [1, 1, 2, 2]);
});
test("palette harmonization warms midtones and preserves transparency, black and white", () => {
  const data = new Uint8ClampedArray([
    128, 128, 128, 200, 45, 100, 120, 0, 0, 0, 0, 255, 255, 255, 255, 255,
  ]);
  const original = data.slice();
  harmonize(data, "#ffbb88", 0);
  assert.deepEqual(data, original);
  harmonize(data, "#ffbb88", 75);
  assert(data[0] > data[2]);
  assert.deepEqual(data.slice(3), original.slice(3));
});

import { headFrame, paintStroke } from "../src/app/motion/head-comic.mjs";
test("head eraser data round-trips and rejects malformed or oversized strokes", () => {
  const stroke = { restore: false, size: 80, points: [200, 350, 220, 370] };
  const mask = { softness: 2, strokes: [stroke, { ...stroke, restore: true }] };
  const edited = JSON.parse(JSON.stringify({ ...head, mask }));
  assert(validHead(edited));
  assert.deepEqual(petOptions(edited).headSwap.mask, mask);
  assert.deepEqual(
    dress("女性", "职场", { ...human("女性"), headSwap: edited }).headSwap.mask,
    mask,
  );
  for (const patch of [{ softness: 12 }, { strokes: null }, { strokes: Array(501).fill(stroke) }])
    assert(!validHead({ ...head, mask: { ...mask, ...patch } }));
  for (const patch of [
    { size: -1 },
    { points: [1] },
    { points: [1, NaN] },
    { restore: 1 },
    { points: Array(60002).fill(1) },
  ])
    assert(!validHead({ ...head, mask: { ...mask, strokes: [{ ...stroke, ...patch }] } }));
});
test("mask strokes stay registered to the photo through crop and pan", () => {
  const image = { width: 600, height: 400 };
  for (const settings of [
    { shape: "original" },
    { shape: "face", crop: 200, panX: 65, panY: -22 },
  ]) {
    const frame = headFrame(image, settings);
    const g = {
      save() {},
      restore() {},
      beginPath() {},
      fill() {},
      translate(x, y) {
        this.x = x;
        this.y = y;
      },
      scale(k) {
        this.k = k;
      },
      arc(x, y, r) {
        this.circle = [this.x + this.k * x, this.y + this.k * y, this.k * r];
      },
    };
    paintStroke(g, { restore: true, size: 200, points: [2500, 2000] }, frame);
    assert.equal(g.globalCompositeOperation, "destination-out");
    const expected = [frame.x + frame.w * 0.25, frame.y + frame.height * 0.3, frame.w * 0.01];
    expected.forEach((v, i) => assert.ok(Math.abs(v - g.circle[i]) < 1e-6));
  }
});
