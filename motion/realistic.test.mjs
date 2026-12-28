import { attach, blocks } from "./blocks.mjs";
import { compileBoard } from "./compile-flow.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { REALISTIC_SPECIES, realisticArt } from "./realistic-art.mjs";
import { partImage } from "./part-art.mjs";
import { normalize, toRemotionTSX } from "./core.mjs";
import { realisticAnimalTemplates } from "./templates/realistic-animals.mjs";
import { createPreview } from "../src/app/motion/preview.mjs";
import {
  samplePose,
  BEHAVIORS,
  WAVE_SHAPES,
  applyFollowThrough,
  buildRealisticDoc,
  defaultPartMotion,
} from "../src/app/motion/animals/realistic-motion.mjs";

const PNG_PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

test("all realistic species parts generate valid SVG art and resolve through partImage", () => {
  assert.ok(REALISTIC_SPECIES.length >= 10);
  for (const sp of REALISTIC_SPECIES) {
    for (const part of sp.parts) {
      const svg = realisticArt(`${sp.id}-${part.key}`);
      assert.match(svg, /^data:image\/svg\+xml,/);
      const resolved = partImage({ part: `real-${sp.id}-${part.key}` });
      assert.equal(resolved, svg);
    }
  }
});

test("all realistic species and behavior presets compile to Motion Studio schema and Remotion TSX", () => {
  for (const sp of REALISTIC_SPECIES) {
    for (const [bIdx, b] of BEHAVIORS.entries()) {
      const bitmaps = new Map();
      const shape = WAVE_SHAPES[bIdx % WAVE_SHAPES.length].id;
      const parts = applyFollowThrough(
        sp.parts.map((p) => {
          bitmaps.set(p.id, PNG_PIXEL);
          return {
            id: p.id,
            key: p.key,
            x: p.x,
            y: p.y,
            w: p.w,
            h: p.h,
            px: p.px,
            py: p.py,
            visible: true,
            isEyelid: !!p.isEyelid,
            motion: {
              ...defaultPartMotion(sp.archetype, p.key, b.id, !!p.isEyelid),
              waveShape: shape,
            },
          };
        }),
      );
      const doc = buildRealisticDoc({
        duration: 3200,
        power: 100,
        backdrop: sp.backdrop,
        atmosphere: b.id === "prowl" ? "snow" : "none",
        parts,
        partBitmaps: bitmaps,
        groupName: sp.name,
      });
      const scene = normalize(doc);
      assert.ok(scene.layers.length >= sp.parts.length);
      assert.equal(scene.duration, 3200);
      const tsx = toRemotionTSX(doc);
      assert.match(tsx, /export function MotionVideo/);

      const nodes = new Map(scene.layers.map((l) => [l.id, { style: {} }]));
      const player = createPreview(scene, nodes);
      try {
        player.seek(0);
        const startTransforms = scene.layers.map((l) => nodes.get(l.id).style.transform);
        player.seek(1400);
        player.seek(3200);
        const endTransforms = scene.layers.map((l) => nodes.get(l.id).style.transform);
        assert.deepEqual(endTransforms, startTransforms);
      } finally {
        player.dispose();
      }
    }
  }
});

test("realistic animal templates have complete artwork and deterministic preview", () => {
  assert.ok(realisticAnimalTemplates.length >= 8);
  for (const tpl of realisticAnimalTemplates) {
    assert.ok(tpl.doc.animations.length >= 4, `${tpl.id} should animate multiple parts`);
    const scene = normalize(tpl.doc);
    for (const l of scene.layers) {
      assert.match(partImage(l), /^data:image\/svg\+xml,/);
    }
    const nodes = new Map(scene.layers.map((l) => [l.id, { style: {} }]));
    const player = createPreview(scene, nodes);
    try {
      player.seek(0);
      const atStart = structuredClone(nodes);
      player.seek(tpl.doc.duration * 0.45);
      assert.notDeepEqual(nodes, atStart);
      player.seek(tpl.doc.duration);
      assert.deepEqual(nodes, atStart);
    } finally {
      player.dispose();
    }
  }
});

test("雪豹顺接上浮入场时，前 3.6 秒所有部件和粒子保持原样，回拖也一致", () => {
  const sp = REALISTIC_SPECIES.find((s) => s.id === "leopard");
  const parts = sp.parts.map((p) => ({
    ...p,
    motion: defaultPartMotion(sp.archetype, p.key, "prowl", !!p.isEyelid),
  }));
  const doc = buildRealisticDoc({
    parts,
    partBitmaps: new Map(parts.map((p) => [p.id, PNG_PIXEL])),
    groupName: sp.name,
    atmosphere: "snow",
    duration: 3600,
  });
  const before = normalize(doc);
  const ids = doc.layers.map((l) => l.id);
  const recipe = blocks.find((b) => b.name === "上浮入场");
  assert.equal(attach(doc, ids, recipe, "after", 0).start, 3600);
  const board = compileBoard(doc);
  for (const scene of [normalize(doc), board.scene]) {
    assert.equal(scene.duration, 4250);
    const nodes = new Map(scene.layers.map((l) => [l.id, { style: {} }]));
    const player = createPreview(scene, nodes);
    try {
      for (const time of [0, 1800, 3599, 3600, 3925, 4250, 1200]) {
        player.seek(time);
        for (const layer of before.layers) {
          const pose = samplePose(layer.tracks, time);
          const style = nodes.get(layer.id).style;
          if (time < 3600) {
            assert.ok(
              Math.abs(style.opacity - pose.opacity) < 0.001,
              layer.id + " opacity @ " + time,
            );
            const y = Number(style.transform.match(/translate\([^,]+,([^p]+)px/)[1]);
            assert.ok(Math.abs(y - pose.y) < 0.01, layer.id + " y @ " + time);
          } else {
            assert.ok(Math.abs(style.opacity - (1 - ((4250 - time) / 650) ** 3)) < 0.001);
          }
        }
      }
    } finally {
      player.dispose();
    }
  }
});
