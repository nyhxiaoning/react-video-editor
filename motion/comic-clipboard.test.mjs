import test from "node:test";
import assert from "node:assert/strict";
import { copyObject, pasteObject, shortcut } from "../src/app/motion/comics/clipboard.mjs";
import { deletionFor } from "../src/app/motion/comics/delete-selection.mjs";
import { panel } from "../src/app/motion/comics/story.mjs";
import { stack } from "../src/app/motion/comics/composition.mjs";

test("copy, cut, paste and history recognize both modifier families without capturing composition", () => {
  for (const modifier of [{ metaKey: true }, { ctrlKey: true }]) {
    for (const [key, cmd] of Object.entries({
      c: "copy",
      x: "cut",
      v: "paste",
      z: "undo",
      y: "redo",
    })) {
      assert.equal(shortcut({ ...modifier, key }), cmd);
      for (const blocked of ["altKey", "isComposing", "repeat", "defaultPrevented"])
        assert.equal(shortcut({ ...modifier, key, [blocked]: true }), undefined);
    }
    assert.equal(shortcut({ ...modifier, key: "Z", shiftKey: true }), "redo");
  }
  assert.equal(shortcut({ key: "v" }), undefined);
  assert.equal(shortcut({ key: "Backspace" }), "delete");
});
test("actor snapshots carry edited head, appearance and action without sharing mutable subobjects", () => {
  const source = panel(),
    target = panel();
  source.cast[0].headSwap = { photo: "abc", mask: { strokes: [{ points: [1, 2] }] } };
  source.cast[0].motion = "弹跳";
  source.cast[0].layout = { x: 52, y: 18, scale: 0.8 };
  const clip = copyObject(source, "actor0", 0);
  deletionFor(source, "actor0", 0).run(source);
  assert.equal(pasteObject(target, clip, 0).key, "actor2");
  pasteObject(target, clip, 0);
  const [a, b] = target.cast.slice(2);
  assert.equal(a.motion, "弹跳");
  assert.equal(a.layout.x + 560, 305 + 52);
  assert.equal(a.layout.scale, 0.8);
  assert.notDeepEqual(a.layout, b.layout);
  assert.notEqual(a.castId, b.castId);
  a.headSwap.mask.strokes[0].points[0] = 90;
  assert.equal(b.headSwap.mask.strokes[0].points[0], 1);
  assert.deepEqual(stack(target).slice(-2), ["actor2", "actor3"]);
});
test("bubble inserts after current line, matches a moved speaker and preserves pinned dialogue", () => {
  const source = panel("", "先等一下", 0),
    target = panel("", "原句", 1);
  Object.assign(source.lines[0], {
    style: "心声",
    ms: 1300,
    tail: { x: 202, y: 185 },
    layout: { x: 22, y: 26, scale: 0.77 },
  });
  source.cast[0].castId = "friend";
  target.cast[1].castId = "friend";
  target.lines.push({ ...target.lines[0], text: "固定台词" });
  target.printLine = 1;
  target.ink = "#00ff11";
  target.font = 39;
  const clip = copyObject(source, "bubble", 0);
  const result = pasteObject(target, clip, 0);
  assert.deepEqual(result, { key: "bubble", time: 2200, speaker: 1 });
  assert.equal(target.lines[target.printLine].text, "固定台词");
  assert.deepEqual(target.lines[1], { ...source.lines[0], speaker: 1, font: 48, ink: source.ink });
  const empty = panel();
  empty.cast[0].enabled = false;
  pasteObject(empty, clip, 0);
  assert.equal(empty.lines.length, 1);
  assert.equal(empty.lines[0].speaker, 1);
});
test("dialogue text becomes a separate label, existing caption is not overwritten, props stay independent", () => {
  const p = panel("早晨", "起床");
  const text = copyObject(p, "text", 0);
  pasteObject(p, text, 0);
  assert.equal(p.labels[0].text, "起床");
  assert.notDeepEqual(p.labels[0].layout, text.value.layout);
  assert.equal(p.lines.length, 1);
  pasteObject(p, copyObject(p, "caption", 0), 0);
  assert.equal(p.labels[1].text, p.caption);
  p.props = [{ name: "台灯", kind: "台灯", layout: { x: 1, y: 2, scale: 2 } }];
  pasteObject(p, copyObject(p, "prop0", 0), 0);
  assert.equal(p.props[1].kind, "台灯");
  assert.notDeepEqual(p.props[0].layout, p.props[1].layout);
  p.hidden = ["bubble", "actor0"];
  for (const k of ["bubble", "text", "actor0", "actor9", ""])
    assert.equal(copyObject(p, k, 0), null);
});

test("every paste brings the resulting layer to the front without reordering other layers", () => {
  const source = panel("旁白", "对白");
  source.props = [{ name: "书桌", kind: "书桌" }];
  source.labels = [{ text: "标注", color: "#111111" }];
  for (const custom of [false, true]) {
    const target = panel("", "原来的对白");
    target.labels = [{ text: "前景", color: "#333333" }];
    if (custom) target.order = ["bubble", "actor1", "caption", "label0", "actor0"];
    for (const key of [
      "actor0",
      "prop0",
      "caption",
      "bubble",
      "text",
      "label0",
      "caption",
      "actor1",
    ]) {
      const before = stack(target);
      const pasted = pasteObject(target, copyObject(source, key, 0), 0);
      const expected = [...before.filter((k) => k !== pasted.key), pasted.key];
      assert.deepEqual(stack(target), expected, key);
      assert.deepEqual(target.order, expected);
    }
  }
});
