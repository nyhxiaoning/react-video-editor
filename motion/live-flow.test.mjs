import test from "node:test";
import assert from "node:assert/strict";
import { liveFlow } from "./live-flow.mjs";
import { snapInput, editStack, flowNodes, projectFlow } from "./flow.mjs";
import { captureFlow, insertFlow } from "./object-blocks.mjs";
import { exampleProject } from "../src/app/motion/flow-examples.mjs";
import { compileFlow } from "./compile-flow.mjs";

test("breakpoint freezes parallel players and delays; step stops at next node", () => {
  const nodes = [
    { next: "b", mode: "parallel", parallel: ["c"], waitAll: true, after: "d" },
    {},
    { delay: 20 },
    {},
  ].map((logic, i) => {
    const id = "abcd"[i];
    return { id, name: id, logic, ids: new Set([id]), start: 0, end: 100 };
  });
  const times = [0, 0, 0, 0];
  let frame;
  const runner = liveFlow(
    nodes,
    nodes.map((_, i) => ({ seek: (t) => (times[i] = t) })),
    new Set(["b"]),
    (v) => (frame = v),
  );
  runner.fire(0);
  runner.advance(200);
  assert.equal(frame.paused, true);
  assert.equal(frame.now, 100);
  runner.advance(2000);
  assert.deepEqual(times, [100, 0, 0, 0]);
  runner.resume(true);
  runner.advance(500);
  assert.equal(frame.entry.id, "c");
  assert.equal(frame.now, 120);
  assert.equal(times[1], 20);
  assert.ok(frame.edges.has(JSON.stringify(["a", "c"])));
  runner.resume();
  runner.advance(500);
  assert.equal(frame.ended, true);
  assert.deepEqual(times, [100, 100, 100, 100]);
  runner.dispose();
});

test("mechanical example has exportable loops and a wait-all exit", async () => {
  const doc = await exampleProject("drive");
  const run = compileFlow(doc, doc.flowPlan);
  assert.equal(run.events.filter((e) => e.name === "涡轮" && e.kind === "播放").length, 2);
  assert.equal(run.events.at(-1).name, "完成");
});

test("snap accepts free inputs, rejects cycles and occupied outputs", () => {
  const nodes = ["a", "b"].map((id) => ({ id, edges: [], actions: [{}], logic: {} }));
  const positions = new Map([
    ["a", { x: 40, y: 40 }],
    ["b", { x: 400, y: 100 }],
  ]);
  const snap = () => snapInput(nodes, nodes, positions, nodes[1], { x: 337, y: 45 }, 1);
  assert.deepEqual(snap().pos, { x: 340, y: 40 });
  nodes[1].edges.push("a");
  assert.equal(snap(), undefined);
  nodes[1].edges = [];
  nodes[0].logic.next = "x";
  assert.equal(snap(), undefined);
});

test("nested container folding, library insert and unwrapping preserve inner units", async () => {
  const doc = await exampleProject("drive");
  for (const n of flowNodes(doc).slice(0, 2)) editStack(doc, n, { name: "inner", collapsed: true });
  for (const n of flowNodes(doc).slice(0, 3)) editStack(doc, n, { name: "outer", collapsed: true });
  assert.equal(projectFlow(flowNodes(doc)).visible.length, 3);
  const item = captureFlow(doc, "outer");
  const copy = { layers: [], animations: [], canvas: doc.canvas };
  insertFlow(copy, item);
  const before = flowNodes(copy);
  assert.equal(projectFlow(before).visible.length, 1);
  for (const n of before) editStack(copy, n, undefined, "outer 1");
  assert.equal(projectFlow(flowNodes(copy)).visible.length, 2);
});
