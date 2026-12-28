import test from "node:test";
import assert from "node:assert/strict";
import { normalize, samplePose } from "./core.mjs";
import { compilePortrait, overlays, speechCues } from "../src/app/motion/portrait-motion.mjs";

const parts = ["头部", "身体", "左臂", "右臂", "左腿", "右腿", ...overlays].map((id) => ({
  id,
  type: "rect",
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  fill: "#fff",
}));
const lines = [
  { speaker: 0, style: "对白", text: "你好，哈哈！", ms: 1800 },
  { speaker: 1, style: "对白", text: "不要！", ms: 1200, feeling: "生气" },
  { speaker: 0, style: "心声", text: "呜呜", ms: 1000 },
  { speaker: 0, style: "旁白", text: "开心", ms: 1000 },
];
function pose(speaker, settings) {
  const scene = normalize(compilePortrait(parts, lines, speaker, settings));
  return (id, time) => samplePose(scene.layers.find((l) => l.id === id).tracks, time);
}
test("speech follows speaker and pauses for punctuation, thoughts and narration", () => {
  const a = pose(0),
    b = pose(1);
  assert.ok(a("扁口", 120).opacity > 0.9);
  assert.ok(a("圆口", 420).opacity > 0.9);
  assert.ok(a("开口", 1020).opacity > 0.9);
  for (const shape of ["扁口", "圆口", "开口"]) {
    for (const time of [750, 2050, 3500, 4500]) assert.equal(a(shape, time).opacity, 0);
    assert.equal(b(shape, 200).opacity, 0);
  }
  assert.ok(b("圆口", 1960).opacity > 0.9);
  assert.equal(a("开心", 500).opacity, 1);
  assert.equal(a("委屈", 3500).opacity, 1);
  assert.equal(a("开心", 4500).opacity, 0);
  assert.equal(b("生气", 2200).opacity, 1);
  assert.equal(speechCues(lines, 0).length, 2);
});
test("blink and joint tracks can be switched off; overlays move with the head", () => {
  const active = pose(1, { arms: "双臂摆动", legs: "踢腿" });
  assert.equal(active("眨眼", 850).opacity, 1);
  assert.notEqual(active("头部", 2020).rotate, 0);
  assert.equal(active("头部", 2020).rotate, active("圆口", 2020).rotate);
  for (const id of ["左臂", "右臂", "左腿", "右腿"]) assert.notEqual(active(id, 150).rotate, 0);
  const still = pose(0, {
    arms: "静止",
    legs: "静止",
    head: "静止",
    blink: false,
    speak: false,
    emotion: false,
  });
  for (const id of overlays)
    for (const t of [120, 420, 850, 1020, 3500]) assert.equal(still(id, t).opacity, 0);
  assert.equal(still("头部", 300).y, 0);
  assert.equal(still("右臂", 150).rotate, 0);
  assert.equal(still("左腿", 150).rotate, 0);
});

import { adjacentGifFrame } from "../src/app/motion/portrait-parts.mjs";

test("frame stepping follows GIF samples even after pausing between frames", () => {
  assert.equal(adjacentGifFrame(839, 1, 3000), 850);
  assert.equal(adjacentGifFrame(839, -1, 3000), 800);
  assert.equal(adjacentGifFrame(850, -1, 3000), 800);
  assert.equal(adjacentGifFrame(0, -1, 3000), 0);
  assert.equal(adjacentGifFrame(2950, 1, 3000), 2950);
  assert.equal(adjacentGifFrame(3119, 1, 3120), 3100);
});
