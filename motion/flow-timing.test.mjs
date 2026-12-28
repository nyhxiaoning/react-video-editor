import test from "node:test";
import assert from "node:assert/strict";
import demo from "./demo.json" with { type: "json" };
import { compileBoard } from "./compile-flow.mjs";
import { flowNodes } from "./flow.mjs";
import { distribute, timingGroups, editAction, actionLanes, dragTiming } from "./flow-timing.mjs";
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

test("editing, parallel playback and dragging preserve the other node's stagger", () => {
  const d = structuredClone(demo);
  add(d, "摇摆");
  add(d, "呼吸");
  const edit = (id, patch) => {
    editAction(d, find(d), id, patch);
    normalize(d);
  };
  const times = () => find(d).actions.map((a) => [a.id, a.start, a.duration]);
  edit("Title rise", { duration: 1200 });
  assert.equal(find(d, "Caption").start, 120);
  assert.equal(find(d, "Caption").end, 1070);
  edit("摇摆 1", { mode: "parallel" });
  assert.deepEqual(times(), [
    ["Title rise", 0, 1200],
    ["摇摆 1", 0, 900],
    ["呼吸 1", 1200, 1800],
  ]);
  edit("摇摆 1", { mode: "after" });
  edit("呼吸 1", { moveTo: "Title rise" });
  assert.deepEqual(times(), [
    ["呼吸 1", 0, 1800],
    ["Title rise", 1800, 1200],
    ["摇摆 1", 3000, 900],
  ]);
  edit("呼吸 1", { moveTo: "摇摆 1" });
  edit("呼吸 1", { start: 3100 });
  assert.equal(find(d).end, 4900);
  assert.equal(compileBoard(d).scene.duration, 4900);
  assert.throws(() => edit("呼吸 1", { duration: 0 }), /时长/);
  assert.throws(() => edit("呼吸 1", { start: -1 }), /开始/);
});
test("parallel actions on the same property are rejected", () => {
  const d = structuredClone(demo);
  add(d, "上浮入场");
  editAction(d, find(d), "上浮入场 1", { mode: "parallel" });
  assert.throws(() => normalize(d), /重叠/);
});

test("timeline reuses free lanes and keeps overlapping actions separate", () => {
  const d = structuredClone(demo);
  add(d, "摇摆");
  add(d, "呼吸");
  editAction(d, find(d), "摇摆 1", { start: 500 });
  const lanes = actionLanes(timingGroups(find(d)));
  assert.deepEqual(
    lanes.map((t) => t.lane),
    [0, 1, 0],
  );
  const item = lanes[1];
  const trim = dragTiming(item, "left", 117, [620], 5);
  assert.deepEqual(trim.patch, { start: 620, duration: 780 });
  editAction(d, find(d), item.a.id, trim.patch);
  assert.equal(find(d).actions[1].start, 620);
  assert.equal(find(d).actions[2].start, 1850);
  assert.equal(trim.end, 1400);
  normalize(d);
});
test("timeline snaps both ends, allows bypass and clamps trims without losing stagger", () => {
  const item = { a: { duration: 400 }, start: 100, end: 650 };
  assert.equal(dragTiming(item, null, 122, [775], 5).start, 225);
  assert.equal(dragTiming(item, null, 122, [775], 0).start, 222);
  assert.equal(dragTiming(item, "right", 47, [], 6).end, 700);
  assert.equal(dragTiming(item, "right", -999, [], 0).patch.duration, 1);
  assert.equal(dragTiming(item, "left", 999, [], 0).patch.duration, 1);
  assert.equal(dragTiming(item, null, -999, [], 0).start, 0);
  assert.equal(dragTiming(item, "left", 135, [], 0).end, 650);
});
