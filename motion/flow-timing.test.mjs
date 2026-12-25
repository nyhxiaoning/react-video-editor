import test from "node:test";
import assert from "node:assert/strict";
import demo from "./demo.json" with { type: "json" };
import { compileBoard } from "./compile-flow.mjs";
import { flowNodes } from "./flow.mjs";
import { distribute, timingGroups } from "./flow-timing.mjs";
import { blocks, attach } from "./blocks.mjs";
import { normalize } from "./schema.mjs";

const find = (doc, id = "Title") => flowNodes(doc).find((n) => n.id === id);
const add = (doc, name) =>
  attach(
    doc,
    ["Title"],
    blocks.find((b) => b.name === name),
    "after",
    0,
  );

test("board preview keeps disconnected nodes and the original staggered motion", () => {
  const { scene } = compileBoard(demo);
  const original = normalize(demo);
  for (const layer of original.layers) {
    const current = scene.layers.find((l) => l.id === layer.id);
    for (const [prop, segments] of Object.entries(layer.tracks)) {
      const timing = ({ id, ...values }) => values;
      assert.deepEqual(current.tracks[prop].map(timing), segments.map(timing));
    }
  }
  assert.equal(scene.duration, original.duration);
});

test("adding to a repeated node and distributing leaves other targets untouched", () => {
  const d = structuredClone(demo);
  d.layers.find((l) => l.id === "Title").logic = { repeat: 3, delay: 120 };
  add(d, "弹跳");
  add(d, "摇摆");
  distribute(d, find(d), 6120);
  const groups = timingGroups(find(d));
  assert.deepEqual(
    groups.map((g) => g.end - g.start),
    [667, 666, 667],
  );
  assert.equal(find(d, "Caption").start, 120);
  assert.equal(find(d, "Caption").end, 1070);
  const { scene, events } = compileBoard(d);
  assert.equal(scene.duration, 6120);
  assert.deepEqual(
    events.filter((e) => e.id === "Title" && e.kind === "播放").map((e) => e.at),
    [120, 2120, 4120],
  );
});

test("parallel actions stay together when timing is equalized", () => {
  const d = structuredClone(demo);
  add(d, "弹跳登场");
  distribute(d, find(d), 3000);
  const groups = timingGroups(find(d));
  assert.equal(groups.length, 3);
  assert.equal(groups[2].items.length, 2);
  assert.deepEqual(
    groups.map((g) => g.start),
    [0, 1000, 2000],
  );
  normalize(d);
  assert.throws(() => distribute(d, find(d), 1), /至少/);
});

test("the entire board only starts linked children from the parent", () => {
  const d = structuredClone(demo);
  d.layers.find((l) => l.id === "Title").logic = { next: "Caption", repeat: 2 };
  const run = compileBoard(d);
  assert.deepEqual(
    run.events.filter((e) => e.id === "Caption" && e.kind === "播放").map((e) => e.at),
    [1900],
  );
});
