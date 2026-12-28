import test from "node:test";
import assert from "node:assert/strict";
import demo from "./demo.json" with { type: "json" };
import { compileBoard } from "./compile-flow.mjs";
import { scheduleRows, editPlayback } from "./flow-passes.mjs";
import { createClipPreview } from "../src/app/motion/preview.mjs";
import { normalize } from "./schema.mjs";
import { liveFlow } from "./live-flow.mjs";

function fixture() {
  const doc = structuredClone(demo);
  doc.layers.find((l) => l.id === "Title").logic = { repeat: 3, delay: 120, next: "Caption" };
  return doc;
}
const rows = (doc) => scheduleRows(compileBoard(doc).plays, "Title");
test("per-play edits survive JSON, leave the shared target intact and retime linked receivers", () => {
  const doc = fixture();
  const original = structuredClone(doc.animations);
  editPlayback(doc, rows(doc)[1], { duration: 1500 });
  editPlayback(doc, rows(doc)[1], { effect: "摇摆" });
  const run = compileBoard(JSON.parse(JSON.stringify(doc)));
  assert.deepEqual(
    scheduleRows(run.plays, "Title").map((t) => [t.start, t.end]),
    [
      [120, 1070],
      [1070, 2570],
      [2570, 3520],
    ],
  );
  const rotation = run.scene.layers.find((l) => l.id === "Title").tracks.rotate;
  assert.equal(rotation[0].start, 1070);
  assert.equal(rotation.at(-1).end, 2570);
  assert.equal(run.plays.find((p) => p.node.id === "Caption").at, 3520);
  assert.equal(run.scene.layers.find((l) => l.id === "Caption").tracks.opacity[0].start, 3520);
  assert.deepEqual(doc.animations, original);
  assert.equal(run.result.playEdits, undefined);
  assert.equal(
    new Set(scheduleRows(run.plays).map((t) => t.key)).size,
    scheduleRows(run.plays).length,
  );
  editPlayback(doc, rows(doc)[1], { reset: true });
  assert.deepEqual(
    rows(doc).map((t) => t.a.duration),
    [950, 950, 950],
  );
});
test("within-pass offsets and scaled visit durations also drive the live clock", () => {
  const doc = fixture();
  editPlayback(doc, rows(doc)[1], { start: 1120 });
  editPlayback(doc, rows(doc)[1], { span: 2000 });
  const r = rows(doc);
  assert.deepEqual(
    r.map((t) => [t.start, t.end]),
    [
      [120, 1070],
      [1170, 3070],
      [3070, 4020],
    ],
  );
  assert.throws(() => editPlayback(doc, r[1], { start: 900 }), /本次播放/);
  const node = r[0].play.node;
  const p = createClipPreview(doc, normalize(doc), node, new Map([["Title", { style: {} }]]));
  let status;
  const clock = liveFlow([node], [p], new Set(), (value) => (status = value));
  try {
    clock.fire(0);
    clock.advance(4019);
    assert.equal(status.ended, false);
    clock.advance(1);
    assert.equal(status.ended, true);
  } finally {
    clock.dispose();
    p.dispose();
  }
});
