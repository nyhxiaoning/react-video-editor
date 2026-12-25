import test from "node:test";
import assert from "node:assert/strict";
import { captureObject, insertObject, eventClips } from "./object-blocks.mjs";
import { normalize } from "./schema.mjs";
import { bounds } from "./assembly.mjs";

function fixture() {
  return {
    canvas: { width: 800, height: 500, background: "white", fps: 30 },
    layers: ["A", "B", "C"].map((id, i) => ({
      id,
      type: "rect",
      width: 50,
      height: 50,
      x: i * 70,
      y: 0,
      fill: "red",
      ...(i > 0 && { group: "猫", trigger: "click" }),
    })),
    animations: [
      {
        id: "动画",
        block: "漂浮",
        targets: ["A", "B", "C"],
        start: 100,
        duration: 500,
        ease: "linear",
        stagger: { from: "last", step: 75 },
        props: { y: { from: 0, to: 25 } },
      },
    ],
  };
}

test("capture isolates a group and preserves stagger offsets on a partial track", () => {
  const doc = fixture();
  const object = captureObject(doc, doc.layers[1], "猫咪");
  assert.deepEqual(
    object.layers.map((l) => l.id),
    ["B", "C"],
  );
  assert.deepEqual(
    object.animations.map((a) => a.start),
    [75, 0],
  );
  assert.deepEqual(
    object.animations.map((a) => a.targets),
    [["B"], ["C"]],
  );
  assert.equal(doc.animations[0].start, 100);
  const id = insertObject(doc, object, { x: 240, y: 220 });
  const copy = doc.layers.slice(3);
  assert.equal(copy[0].id, id);
  assert.equal(bounds(copy).x, 240);
  assert.equal(bounds(copy).y, 220);
  assert.equal(copy[1].x - copy[0].x, 70);
  assert.notEqual(insertObject(doc, object), id);
  const scene = normalize(doc);
  assert.equal(scene.layers[3].tracks.y[0].start, 75);
  assert.equal(eventClips(doc).length, 3);
  assert.equal(eventClips(doc)[1].end, 575);
});

test("binding survives JSON and repeated insertions of an independent single layer", () => {
  const doc = fixture();
  doc.layers[0].trigger = "hover";
  const saved = JSON.parse(JSON.stringify(captureObject(doc, doc.layers[0], "A")));
  const id = insertObject(doc, saved);
  const another = insertObject(doc, saved);
  assert.notEqual(id, another);
  assert.equal(doc.layers.at(-1).group, undefined);
  doc.animations.at(-1).props.y.to = 40;
  assert.equal(saved.animations[0].props.y.to, 25);
  assert.equal(eventClips(doc).at(-1).trigger, "hover");
  normalize(doc);
});

test("saved flow preserves groups, isolates copies, and remaps only internal references", async () => {
  const { captureFlow, insertFlow } = await import("./object-blocks.mjs");
  const doc = fixture();
  for (const layer of doc.layers) layer.flowGroup = { name: "问候", collapsed: false };
  doc.layers[0].logic = {
    mode: "parallel",
    next: "B",
    parallel: ["external"],
    waitAll: true,
    after: "C",
    write: "分数",
  };
  for (const l of doc.layers.slice(1))
    l.logic = { mode: "if", test: "variable", read: "分数", otherwise: "external" };
  const flow = JSON.parse(JSON.stringify(captureFlow(doc, "问候")));
  const target = { ...fixture(), layers: [], animations: [] };
  insertFlow(target, flow);
  insertFlow(target, flow);
  normalize(target);
  const [a, b, c, d, e, f] = target.layers;
  assert.equal(a.logic.next, b.id);
  assert.equal(a.logic.after, c.id);
  assert.equal(d.logic.next, e.id);
  assert.equal(d.logic.after, f.id);
  assert.equal(a.logic.write, b.logic.read);
  assert.notEqual(d.logic.write, a.logic.write);
  assert.equal(b.group, c.group);
  assert.notEqual(b.group, e.group);
  assert.equal(b.logic.otherwise, undefined);
  assert.deepEqual(a.logic.parallel, []);
  assert.deepEqual(target.animations[1].targets, [d.id, e.id, f.id]);
  assert.equal(doc.layers[1].logic.otherwise, "external");
});
