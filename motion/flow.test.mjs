import test from "node:test";
import assert from "node:assert/strict";
import { flowNodes, connect, arrange, patchNode } from "./flow.mjs";
import { captureObject, eventClips } from "./object-blocks.mjs";

function setup() {
  return {
    layers: [{ id: "A" }, { id: "B", group: "猫" }, { id: "C", group: "猫" }, { id: "D" }],
    animations: [
      { id: "跳", start: 200, duration: 200, targets: ["B", "C"] },
      { id: "摇", start: 0, duration: 100, targets: ["A", "C"] },
    ],
  };
}
test("grouped actions are chronological, unique and include static drop targets", () => {
  const doc = setup();
  const nodes = flowNodes(doc);
  assert.equal(nodes.length, 3);
  assert.deepEqual(
    nodes[1].actions.map((a) => a.id),
    ["摇", "跳"],
  );
  assert.ok(connect(nodes, "A", "D"));
  assert.equal(connect(nodes, "A", "B"), "");
  assert.equal(eventClips(doc, true).length, 2);
});
test("nested settings propagate to group members, save to JSON and detach on capture", () => {
  const doc = setup();
  patchNode(doc, flowNodes(doc)[1], {
    trigger: "click",
    logic: { next: "A", repeat: 3 },
    pos: { x: 300, y: 90 },
  });
  const copy = JSON.parse(JSON.stringify(doc));
  assert.deepEqual(copy.layers[1].logic, copy.layers[2].logic);
  assert.equal(eventClips(copy)[0].logic.repeat, 3);
  assert.equal(flowNodes(copy)[1].pos.x, 300);
  const saved = captureObject(doc, doc.layers[1], "猫");
  assert.equal(saved.layers[0].logic.next, undefined);
  assert.equal(saved.layers[1].flowPosition, undefined);
  assert.equal(saved.layers[1].logic.repeat, 3);
});
test("layout follows links including secondary layer ids and guards imported cycles", () => {
  const doc = setup();
  doc.layers[0].logic = { next: "C" };
  const nodes = flowNodes(doc);
  assert.equal(nodes[0].next, "B");
  assert.ok(connect(nodes, "B", "A"));
  assert.ok(connect(nodes, "B", "B"));
  assert.equal(arrange(nodes).get("B").x, 392);
  doc.layers[1].logic = { next: "A" };
  assert.equal(arrange(flowNodes(doc)).size, 3);
});
