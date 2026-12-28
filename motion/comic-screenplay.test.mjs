import test from "node:test";
import assert from "node:assert/strict";
import { roster, synopsis, materialize, decodePlan } from "../src/app/motion/comics/screenplay.mjs";

const role = {
  enabled: true,
  name: "小明",
  animal: 0,
  photo: "private-photo",
  parts: [{ photo: "private-mouth" }],
  layout: { x: 15, y: -4, scale: 1 },
};
const chapter = {
  title: "雨后",
  panels: [
    { scene: "公园", cast: [role], lines: [{ speaker: 0, text: "伞去哪里了？", style: "对白" }] },
  ],
};
const choices = roster(chapter, [], true);
const plan = {
  title: "找到啦",
  roles: [{ id: 0, name: "改名" }],
  panels: ["起", "承", "转", "合"].map((text) => ({
    text,
    scene: "街道",
    color: "蓝天",
    speaker: 0,
    actors: [{ mood: "惊讶", pose: "挥手", action: "弹跳" }],
  })),
};
test("continuation keeps local portrait layers and layout out of model context", () => {
  const previous = synopsis(chapter);
  assert.match(previous, /伞去哪里了/);
  assert.doesNotMatch(previous, /private|layout/);
  const story = materialize(decodePlan(plan, choices), choices);
  assert.equal(story.panels.length, 4);
  const p = story.panels[0];
  assert.equal(p.cast[0].name, "小明");
  assert.equal(p.cast[0].acting.arms, "挥手");
  assert.equal(p.cast[0].parts[0].photo, "private-mouth");
  assert.equal(p.cast[1].enabled, false);
  assert.equal(p.lines[0].feeling, "惊讶");
  assert.equal(p.scene, "街道");
  assert.equal(p.bg, 4);
  p.cast[0].layout.x = 500;
  assert.equal(story.panels[1].cast[0].layout.x, 15);
  assert.equal(role.layout.x, 15);
});
test("invalid speakers, missing beats, invalid cast and ignored lead cannot enter an episode", () => {
  for (const bad of [
    { roles: [{ id: 999 }] },
    { panels: plan.panels.slice(0, 3) },
    { panels: plan.panels.map((p) => ({ ...p, speaker: 1 })) },
  ]) {
    assert.throws(() => decodePlan({ ...plan, ...bad }, choices));
  }
  assert.throws(() => decodePlan(plan, choices, 1));
});
test("untrusted model output cannot set arbitrary asset references or motion fields", () => {
  const data = structuredClone(plan);
  Object.assign(data.panels[0], {
    scene: "unknown",
    photo: "bad",
    actors: [{ action: "bad", pose: "bad", mood: "bad" }],
  });
  const shot = decodePlan(data, choices).panels[0];
  assert.equal(shot.scene, "漫画放射线");
  assert.equal(shot.photo, undefined);
  assert.deepEqual(shot.actors[0], { mood: "好奇", pose: "自然", action: "跟随表情" });
});
