import test from "node:test";
import assert from "node:assert/strict";
import {
  align,
  matchingActor,
  nextSpeaker,
  removeItem,
  stack,
  tailPoint,
} from "../src/app/motion/comics/composition.mjs";

test("legacy panels keep their paint order and new speakers skip disabled roles", () => {
  const p = { cast: [{ enabled: true }, { enabled: false }] };
  assert.deepEqual(stack(p), ["caption", "actor0", "actor1", "bubble"]);
  p.cast.push({ enabled: true, castId: "extra" });
  assert.equal(nextSpeaker(p, 0), 2);
  assert.equal(nextSpeaker(p, 2), 0);
  assert.equal(matchingActor(p, 2, { cast: p.cast.slice(0, 2) }), -1);
});
test("removing a role preserves unrelated speakers, stacking and locks", () => {
  const p = {
    cast: [
      { enabled: false },
      { enabled: true },
      { enabled: true },
      { enabled: true, castId: "guest" },
    ],
    lines: [{ speaker: 2 }, { speaker: 3 }, { speaker: 1 }],
    locked: ["actor3"],
    hidden: ["actor2", "actor3"],
    order: ["actor3", "caption", "actor2"],
  };
  const original = structuredClone(p);
  removeItem(p, "actor", 2);
  assert.deepEqual(
    p.lines.map((l) => l.speaker),
    [1, 2, 1],
  );
  assert.deepEqual(p.locked, ["actor2"]);
  assert.deepEqual(p.hidden, ["actor2"]);
  assert.equal(stack(p)[0], "actor2");
  assert.equal(matchingActor(original, 3, p), 2);
});
test("snap independently to canvas center and nearby object edge", () => {
  const box = { x: 509, y: 106, w: 100, h: 90 };
  assert.deepEqual(align(box, [{ x: 70, y: 199, w: 90, h: 50 }], 5), { x: 560, y: 199 });
  assert.equal(box.x, 510);
  assert.equal(box.y, 109);
  assert.deepEqual(align({ x: 90, y: 60, w: 80, h: 60 }, [], 5), {});
});
test("tail clears the label and retains freely dragged external points", () => {
  assert.deepEqual(tailPoint({ x: 10, y: 50 }, 300, 100), { x: -18, y: 50 });
  assert.deepEqual(tailPoint({ x: 150, y: 35 }, 300, 100), { x: 150, y: -18 });
  assert.deepEqual(tailPoint({ x: 230, y: 180 }, 300, 100), { x: 230, y: 180 });
});
