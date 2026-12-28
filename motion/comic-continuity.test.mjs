import test from "node:test";
import assert from "node:assert/strict";
import { continuity, castNotes, realize, fixedCast } from "../src/app/motion/comics/continuity.mjs";
import { decodePlan, roster, promptFor } from "../src/app/motion/comics/screenplay.mjs";
const page = {
  scene: "公园",
  bg: 1,
  caption: "原稿",
  hidden: ["label0"],
  labels: [{ text: "不动" }],
  cast: [
    { enabled: false, animal: 1 },
    {
      enabled: true,
      animal: 0,
      name: "阿七",
      photo: "private-ref",
      parts: [{ photo: "private-eye" }],
      layout: { x: 14, y: 20, scale: 1 },
    },
    { enabled: true, animal: 3, name: "团子" },
  ],
  lines: [
    { speaker: 2, text: "前一句", style: "对白", ms: 2100 },
    { speaker: 1, text: "原台词", style: "对白", ms: 2400, tail: { x: 20, y: 80 } },
  ],
};
const raw = {
  roles: [{ id: 99, name: "不该出现" }],
  panels: [
    {
      speaker: 0,
      text: "新台词",
      scene: "夜空",
      color: "暮色",
      actors: [{ mood: "惊讶", pose: "左倾" }],
    },
  ],
};
test("locked regeneration keeps disabled slots, assets, dialogue layout and panel layers", () => {
  const choices = fixedCast(page);
  const plan = decodePlan(raw, choices, -1, true, true);
  const [p] = realize(plan, choices, page, {
    single: true,
    cast: true,
    scene: true,
    line: 1,
  }).panels;
  assert.equal(p.lines[1].speaker, 1);
  assert.equal(p.lines[1].ms, 2400);
  assert.equal(p.lines[1].text, "新台词");
  assert.deepEqual(p.lines[1].tail, page.lines[1].tail);
  assert.deepEqual(p.lines[0], page.lines[0]);
  assert.deepEqual(p.cast[1].parts, page.cast[1].parts);
  assert.deepEqual(p.cast[1].layout, page.cast[1].layout);
  assert.equal(p.cast[1].name, "阿七");
  assert.equal(p.cast[1].pose, "左倾");
  assert.deepEqual(p.labels, page.labels);
  assert.equal(p.scene, "公园");
  assert.equal(p.bg, 1);
  assert.equal(page.lines[1].text, "原台词");
  assert.throws(() => decodePlan(raw, choices, -1, false, true));
  assert.doesNotMatch(promptFor(true, true), /恰好四格|一至两人/);
});
test("unlocking the cast preserves speakers needed by other lines", () => {
  const choices = roster({ panels: [page] }, [], false);
  const plan = decodePlan({ ...raw, roles: [{ id: 0, name: "小甲" }] }, choices, -1, true, false);
  const [p] = realize(plan, choices, page, {
    single: true,
    cast: false,
    scene: true,
    line: 1,
  }).panels;
  assert.equal(p.cast[p.lines[0].speaker].name, "团子");
  assert.equal(p.cast[p.lines[1].speaker].name, "小甲");
  assert.equal(p.scene, "公园");
});
test("series context reflects edits, hand-written summaries, order and target; excludes image data", () => {
  const series = {
    name: "春游",
    episodes: Array.from({ length: 35 }, (_, i) => ({
      title: "章节" + i,
      panels: [structuredClone(page)],
    })),
  };
  series.memory = { canon: "怕水", roles: { [castNotes(series)[0].key]: "喜欢鱼" } };
  series.episodes[1].summary = "手写伏笔";
  series.episodes[20].panels[0].lines[1].text = "中间修改";
  const text = continuity(series, 20, 0, 1, "单格");
  for (const part of [
    "怕水",
    "喜欢鱼",
    "章节0",
    "章节34",
    "手写伏笔",
    "中间修改",
    "第2句",
    "已写后文",
  ])
    assert.ok(text.includes(part), part);
  assert.doesNotMatch(text, /private/);
  assert.ok(text.length <= 18000);
});
