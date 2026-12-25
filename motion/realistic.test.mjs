import test from "node:test";
import assert from "node:assert/strict";
import { REALISTIC_SPECIES, realisticArt } from "./realistic-art.mjs";
import { partImage } from "./part-art.mjs";
import { normalize, toRemotionTSX } from "./core.mjs";
import { realisticAnimalTemplates } from "./templates/realistic-animals.mjs";
import { createPreview } from "../src/app/motion/preview.mjs";
import {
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
