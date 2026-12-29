import test from "node:test";
import assert from "node:assert/strict";
import { deletionFor } from "../src/app/motion/comics/delete-selection.mjs";

function panel() {
  return {
    caption: "开场",
    captionLayout: { x: 30 },
    cast: [{ enabled: true }, { enabled: true }, { enabled: true }],
    labels: [{ text: "A" }, { text: "B" }],
    props: [{ name: "A" }, { name: "B" }],
    lines: [0, 1, 2].map((speaker) => ({
      speaker,
      text: "第" + speaker + "句",
      ms: 1000 + speaker * 100,
      tail: { x: 1, y: 2 },
    })),
    printLine: 2,
  };
}
test("deleting a fixed or extra actor reassigns dialogue without removing the last speaker", () => {
  const p = panel();
  deletionFor(p, "actor0").run(p);
  assert.equal(p.cast[0].enabled, false);
  assert.equal(p.lines[0].speaker, 1);
  deletionFor(p, "actor2").run(p);
  assert.equal(p.cast.length, 2);
  assert.ok(p.lines.every((l) => l.speaker === 1));
  assert.ok(deletionFor(p, "actor1").reason);
  assert.equal(deletionFor(p, "actor0"), null);
});
test("text keeps its timing, bubble deletion follows the next line and retains one time slot", () => {
  const p = panel();
  deletionFor(p, "text", 0).run(p);
  assert.equal(p.lines.length, 3);
  assert.equal(p.lines[0].text, "");
  assert.equal(p.lines[0].ms, 1000);
  const command = deletionFor(p, "bubble", 1);
  assert.equal(command.time, 1000);
  command.run(p);
  assert.equal(p.printLine, 1);
  assert.equal(p.lines[1].text, "第2句");
  assert.equal(deletionFor(p, "bubble", 1).time, 0);
  p.lines = p.lines.slice(1);
  deletionFor(p, "bubble", 0).run(p);
  assert.equal(p.lines[0].ms, 1200);
  assert.equal(p.lines[0].text, "");
  assert.equal(p.lines[0].tail, undefined);
});
test("deleting objects reindexes locks and hidden layers and respects group protection", () => {
  const p = panel();
  p.order = ["label1", "prop1", "prop0", "label0"];
  p.locked = ["bubble", "label1"];
  p.hidden = ["prop1"];
  for (const k of ["bubble", "text", "label1", "prop1"]) assert.ok(deletionFor(p, k, 0).reason);
  deletionFor(p, "label0").run(p);
  deletionFor(p, "prop0").run(p);
  assert.deepEqual(p.order.slice(0, 2), ["label0", "prop0"]);
  assert.deepEqual(p.hidden, ["prop0"]);
  assert.deepEqual(p.locked, ["bubble", "label0"]);
  assert.equal(p.labels[0].text, "B");
  assert.equal(p.props[0].name, "B");
  deletionFor(p, "caption").run(p);
  assert.equal(p.caption, "");
  assert.equal(p.captionLayout, undefined);
  for (const k of ["", "actor18", "label2", "prop4", "caption"])
    assert.equal(deletionFor(p, k, 0), null);
});
