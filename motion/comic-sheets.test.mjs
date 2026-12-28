import test from "node:test";
import assert from "node:assert/strict";
import { fourPanels, blankPanel, printTime, moveLine } from "../src/app/motion/comics/sheets.mjs";
const panel = {
  bg: 1,
  cast: [{ enabled: false }, { enabled: true, layout: { x: 123 } }],
  caption: "旧格",
  lines: [
    { text: "a", ms: 1000 },
    { text: "b", ms: 2000 },
  ],
  hidden: ["actor0", "bubble"],
};
test("four panels share the setting but edit independently without modifying old stories", () => {
  const old = { title: "旧篇", panels: [panel] };
  const next = fourPanels(old);
  assert.equal(old.panels.length, 1);
  assert.equal(next.panels.length, 4);
  next.panels[1].cast[1].layout.x = 0;
  assert.equal(next.panels[2].cast[1].layout.x, 123);
  assert.equal(blankPanel(panel).lines[0].speaker, 1);
  assert.deepEqual(next.panels[1].hidden, ["actor0"]);
  assert.equal(next.panels[1].lines[0].text, "");
  assert.equal(fourPanels({ panels: [...next.panels, panel] }).panels.length, 5);
});
test("pinned dialogue follows reordering and falls back after deletion", () => {
  const p = structuredClone({ ...panel, printLine: 1 });
  assert.equal(printTime(p), 1800);
  moveLine(p, 1, 0);
  assert.equal(printTime(p), 800);
  moveLine(p, 0, null);
  assert.equal(printTime(p), 400);
});
