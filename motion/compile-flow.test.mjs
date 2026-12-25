import test from "node:test";
import assert from "node:assert/strict";
import { compileFlow } from "./compile-flow.mjs";
import { toRemotionTSX } from "./core.mjs";
import { reachableClips } from "./routes.mjs";
import { flowNodes } from "./flow.mjs";

function project(...rules) {
  const layers = rules.map((logic, index) => ({
    id: String(index),
    logic,
    type: "circle",
    width: 40,
    height: 40,
    x: 0,
    y: 0,
    fill: "white",
  }));
  layers[0].trigger = "click";
  return {
    canvas: { width: 600, height: 400, background: "black", fps: 30 },
    layers,
    animations: layers.map(({ id }, i) => ({
      id: "move" + id,
      targets: [id],
      start: 50,
      duration: 100 * (i + 1),
      props: { x: { from: 0, to: 60 } },
      ease: "outQuad",
    })),
  };
}
test("transition occurs before broadcast and persists across cues, blocked re-entry is traced", () => {
  const doc = project(
    { fromState: "待机", toState: "运行", emit: "启动" },
    { listen: "启动", fromState: "运行" },
    { listen: "启动", fromState: "待机" },
  );
  const copy = structuredClone(doc);
  assert.equal(reachableClips(flowNodes(doc)).length, 3);
  const plan = [
    { id: "0", delay: 50 },
    { id: "0", delay: 25 },
  ];
  const { result, events } = compileFlow(doc, plan);
  assert.deepEqual(
    result.animations.map((a) => a.start),
    [50, 150],
  );
  assert.equal(result.duration, 375);
  assert.deepEqual(
    events.map((e) => e.kind),
    ["播放", "完成", "状态", "广播", "播放", "跳过", "完成", "跳过"],
  );
  assert.deepEqual(events.at(-1).states, [["主状态", "运行"]]);
  assert.deepEqual(doc, copy);
  assert.deepEqual(compileFlow(doc, plan).result, result);
  assert.match(toRemotionTSX(result), /durationInFrames/);
});
test("broadcast reaches multiple independent receivers together and blocks feedback", () => {
  const doc = project(
    { emit: "start", listen: "again" },
    { listen: "start", emit: "again" },
    { listen: "start", delay: 40 },
  );
  const { result, events } = compileFlow(doc, [{ id: "0" }]);
  assert.deepEqual(
    result.animations.map((a) => a.start),
    [0, 100, 140],
  );
  assert.equal(result.duration, 440);
  assert.ok(events.some((e) => e.detail === "循环保护"));
});
test("nested parallel loop, repeat, variable and join compile to exact starts", () => {
  const doc = project(
    { mode: "loop", loops: 2, gap: 40, next: "1", after: "4" },
    { mode: "parallel", waitAll: true, next: "2", parallel: ["3"] },
    { repeat: 2, write: "total" },
    { delay: 25 },
    { mode: "if", test: "variable", read: "total", threshold: 2, next: "5", otherwise: "6" },
    {},
    {},
  );
  const { result } = compileFlow(doc, [{ id: "0" }]);
  assert.deepEqual(
    result.animations.map((a) => a.start),
    [0, 100, 300, 325, 600, 940, 1140, 1165, 1440, 1740, 2240],
  );
  assert.equal(result.duration, 2840);
});
test("shared stagger is split across clips without playing an inactive branch", () => {
  const doc = project({ next: "1" }, {}, {});
  doc.layers[1].group = doc.layers[2].group = "B";
  doc.animations = [
    { ...doc.animations[0], targets: ["0", "1", "2"], stagger: { from: "last", step: 50 } },
  ];
  const { result } = compileFlow(doc, [{ id: "0" }]);
  assert.deepEqual(
    result.animations.map((a) => [a.targets[0], a.start]),
    [
      ["0", 0],
      ["2", 100],
      ["1", 150],
    ],
  );
  assert.equal(result.duration, 250);
});
test("invalid steps and guards never silently produce an export", () => {
  const doc = project({ fromState: "running" });
  assert.equal(compileFlow(doc, [{ id: "0" }]).ran, false);
  assert.throws(() => compileFlow(doc, [{ id: "missing" }]), /重新选择/);
  assert.throws(() => compileFlow(doc, [{ id: "0", delay: -1 }]), /等待时间/);
});
