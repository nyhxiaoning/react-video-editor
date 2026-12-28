import test from "node:test";
import assert from "node:assert/strict";
import { styleOf, comicStyles, panelColors } from "../src/app/motion/comics/comic-styles.mjs";
import { templates, palettes } from "../src/app/motion/comics/story.mjs";
import { blankPanel, fourPanels } from "../src/app/motion/comics/sheets.mjs";
import { validRig } from "../src/app/motion/comics/skeleton.mjs";

test("old panels retain the classic palette and style tinting is reversible", () => {
  const colors = palettes[0].slice(1);
  assert.equal(styleOf(undefined).id, "classic");
  assert.equal(styleOf("unknown").id, "classic");
  const variants = comicStyles.map((theme) => panelColors(theme, colors).join());
  assert.equal(new Set(variants).size, 6);
  assert.deepEqual(panelColors(styleOf("classic"), colors), palettes[0].slice(1));
});
test("four-panel style examples can be continued and edited independently", () => {
  for (const id of ["rush", "office", "dream"]) {
    const template = templates.find((t) => t.panels[0].comicStyle === id);
    const story = fourPanels(template);
    assert.equal(story.panels.length, 4);
    for (const p of story.panels) {
      assert.equal(p.comicStyle, id);
      assert(p.lines[0].text && p.cast[p.lines[0].speaker].enabled);
      if (id === "office") assert(p.cast.every((c) => validRig(c.rig)));
    }
    const next = blankPanel(story.panels[3]);
    assert.equal(next.comicStyle, id);
    assert.equal(next.lines[0].text, "");
    story.panels[0].comicStyle = "journal";
    assert.equal(template.panels[0].comicStyle, id);
  }
});
