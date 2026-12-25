import test from "node:test";
import assert from "node:assert/strict";
import { flowNodes, connect, projectFlow, patchNode } from "./flow.mjs";
import {
  outputs,
  reachableClips,
  routesFor,
  routePatch,
  remapLinks,
  changeMode,
} from "./routes.mjs";

function fixture() {
  const ids = ["A", "B", "C", "D"];
  const layers = ids.map((id) => ({ id }));
  layers[0].trigger = "click";
  layers[0].logic = { mode: "parallel", next: "B", parallel: ["C"] };
  layers[2].logic = { mode: "if", test: "click", otherwise: "D" };
  return { layers, animations: ids.map((id) => ({ id, start: 0, duration: 10, targets: [id] })) };
}

test("all branches participate in reachability, cycle detection and target changes", () => {
  const doc = fixture(),
    nodes = flowNodes(doc);
  assert.equal(reachableClips(nodes).length, 4);
  assert.ok(connect(nodes, "D", "A"));
  assert.equal(connect(nodes, "B", "C"), "");
  assert.deepEqual(routesFor(nodes[2].logic, 1, "hover"), ["D"]);
  assert.deepEqual(routesFor(nodes[2].logic, 1, "click"), []);
  remapLinks(doc.layers[0], (id) => (id === "B" ? undefined : id));
  assert.deepEqual(outputs(doc.layers[0].logic), ["C"]);
  remapLinks(doc.layers[2], (id) => id + "2");
  assert.equal(doc.layers[2].logic.otherwise, "D2");
});

test("mode conversion retains both destinations and clearing one branch preserves the other", () => {
  const logic = changeMode(fixture().layers[0].logic, "if");
  assert.deepEqual(outputs(logic), ["B", "C"]);
  Object.assign(logic, routePatch(logic, 0, undefined));
  assert.deepEqual(outputs(changeMode(logic, "parallel")), ["C"]);
});

test("folding hides internal nodes but preserves external connections and execution after JSON round trip", () => {
  const doc = fixture();
  for (const n of flowNodes(doc).slice(1, 3))
    patchNode(doc, n, { group: { name: "动作组", collapsed: true } });
  const nodes = flowNodes(JSON.parse(JSON.stringify(doc)));
  const view = projectFlow(nodes);
  assert.deepEqual(
    view.visible.map((n) => n.id),
    ["A", "B", "D"],
  );
  assert.equal(view.links.find((l) => l.to.id === "D").from.id, "B");
  assert.equal(reachableClips(nodes).length, 4);
  for (const n of nodes.slice(1, 3)) patchNode(doc, n, { group: undefined });
  assert.equal(projectFlow(flowNodes(doc)).visible.length, 4);
});
