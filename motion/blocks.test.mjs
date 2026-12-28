import test from "node:test";
import assert from "node:assert/strict";
import { blocks, attach, sequence, recipeOf, resizeBlock, moveBlock, endOf } from "./blocks.mjs";
import { normalize } from "./schema.mjs";

const scene = () => ({
  canvas: { width: 400, height: 300, fps: 30, background: "black" },
  layers: ["A", "B", "C"].map((id) => ({
    id,
    type: "circle",
    x: 0,
    y: 0,
    width: 42,
    height: 42,
    fill: "red",
  })),
  animations: [],
});
const get = (name) => blocks.find((b) => b.name === name);

test("every built-in action and combination can be appended twice", () => {
  for (const recipe of blocks) {
    const d = scene();
    attach(d, ["A"], recipe, "after", 0);
    const end = normalize(d).duration;
    assert.equal(attach(d, ["A"], recipe, "after", 0).start, end);
    assert.equal(normalize(d).duration, end * 2);
  }
});

test("cursor conflict shifts the complete combination and preserves ordinary animations", () => {
  const d = scene();
  attach(d, ["A"], get("摇摆"), "cursor", 200);
  delete d.animations[0].block;
  const original = structuredClone(d.animations[0]);
  const result = attach(d, ["A"], get("弹跳登场"), "cursor", 100);
  assert.equal(result.shift, 360);
  assert.deepEqual(
    sequence(d, ["A"]).map((a) => a.start),
    [460, 1100, 1100],
  );
  assert.deepEqual(d.animations[0], original);
  normalize(d);
});

test("parallel channels survive saving and rebinding without shared keyframes", () => {
  const d = scene();
  attach(d, ["A"], get("弹跳"), "cursor", 500);
  attach(d, ["A"], get("摇摆"), "along", 0);
  const recipe = JSON.parse(JSON.stringify(recipeOf(sequence(d, ["A"]), "组合")));
  attach(d, ["B"], recipe, "after", 0);
  assert.deepEqual(
    sequence(d, ["B"]).map((a) => a.start),
    [0, 0],
  );
  d.animations[2].props.y.keyframes[0].value = 42;
  assert.equal(d.animations[0].props.y.keyframes[0].value, -72);
  normalize(d);
});

test("resize and sort include group stagger and leave unrelated targets alone", () => {
  const d = scene(),
    targets = ["A", "B", "C"];
  attach(d, targets, get("淡入"), "after", 0);
  d.animations[0].stagger = { step: 120, from: "center" };
  attach(d, targets, get("弹跳"), "after", 0);
  attach(d, ["C"], get("摇摆"), "cursor", 720);
  assert.equal(d.animations[1].start, 620);
  resizeBlock(d, d.animations[0].id, 900);
  assert.equal(d.animations[1].start, 1020);
  moveBlock(d, sequence(d, targets), 1, 0);
  assert.equal(d.animations[0].start, endOf(d.animations[1]));
  assert.equal(d.animations[2].start, 720);
  normalize(d);
});

test("only later blocks defer new properties, including on static members of the group", () => {
  const d = scene();
  d.layers[0].group = d.layers[1].group = "animal";
  attach(d, ["A"], get("摇摆"), "after", 0);
  attach(d, ["A", "B"], get("上浮入场"), "after", 0);
  attach(d, ["A", "B"], get("弹出"), "after", 0);
  attach(d, ["C"], get("上浮入场"), "cursor", 1600);
  const [a, b, c] = normalize(d).layers;
  for (const layer of [a, b]) {
    assert.equal(layer.tracks.opacity[0].initial, 1);
    assert.equal(layer.tracks.y[0].initial, 0);
    assert.equal(layer.tracks.scale[0].initial, 1);
    assert.deepEqual(
      layer.tracks.opacity.map((s) => s.start),
      [900, 1550],
    );
  }
  assert.equal(c.tracks.opacity[0].initial, undefined);
  assert.equal(c.tracks.opacity[0].from, 0);
  assert.equal(c.tracks.y[0].from, 76);
  d.animations.shift();
  assert.equal(normalize(d).layers[0].tracks.opacity[0].initial, undefined);
});
