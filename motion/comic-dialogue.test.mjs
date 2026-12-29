import test from "node:test";
import assert from "node:assert/strict";
import { panel } from "../src/app/motion/comics/story.mjs";
import {
  bubbleMetrics,
  dialogueKey,
  dialogueWindow,
  visibleLine,
} from "../src/app/motion/comics/composition.mjs";
import { printTime, stripTimes, blankPanel } from "../src/app/motion/comics/sheets.mjs";
import { copyObject } from "../src/app/motion/comics/clipboard.mjs";
import { deletionFor } from "../src/app/motion/comics/delete-selection.mjs";

function scene(dialogueMode) {
  const p = panel("早晨", "你怎么每天都能早起？", 0);
  p.dialogueMode = dialogueMode;
  p.lines[0].ms = 1000;
  p.lines.push({ ...p.lines[0], speaker: 1, text: "因为我的猫每天叫我。", ms: 2000 });
  return p;
}
test("canvas selection and motion windows agree for old and new dialogue modes", () => {
  for (const mode of [undefined, "sequence", "static", "accumulate"]) {
    const p = scene(mode);
    const windows = p.lines.map((_, i) => dialogueWindow(p, i, 3000, 3000 + i * 1000));
    assert.deepEqual(windows, [
      { start: 3000, end: !mode || mode === "sequence" ? 4000 : 0 },
      { start: mode === "static" ? 3000 : 4000, end: 0 },
    ]);
    for (const [current, t] of [3500, 4000].entries())
      windows.forEach(({ start, end }, i) =>
        assert.equal(visibleLine(p, i, current), t >= start && (!end || t < end)),
      );
    assert.equal(blankPanel(p).dialogueMode, mode);
    assert.equal(printTime(p), mode === "accumulate" ? 1800 : 400);
    assert.deepEqual(stripTimes(p), mode === "static" ? [400] : [450, 1900]);
  }
});
test("multi-bubble layout stays stable as dialogue accumulates and avoids orphan punctuation", () => {
  const p = scene("static");
  const [a, b] = p.lines.map((l) => bubbleMetrics(p, l));
  assert.ok(a.x + a.w + 14 < b.x);
  assert.ok(a.lines.at(-1).length > 1);
  p.dialogueMode = "accumulate";
  p.lines[1].tail = { x: 10, y: 300 };
  assert.deepEqual(bubbleMetrics(p, p.lines[0]), a);
  assert.deepEqual(bubbleMetrics(p, p.lines[1]).tip, p.lines[1].tail);
});
test("editing an earlier visible bubble targets that line independently of playback", () => {
  const p = scene("accumulate");
  const key = dialogueKey(p, "bubble", 0);
  const second = structuredClone(p.lines[1]);
  assert.equal(copyObject(p, key, 1).value.text, p.lines[0].text);
  p.locked = ["bubble"];
  assert.ok(deletionFor(p, key, 1).reason);
  p.locked = [];
  deletionFor(p, key, 1).run(p);
  assert.deepEqual(p.lines, [second]);
});
