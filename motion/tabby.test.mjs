import test from "node:test";
import assert from "node:assert/strict";
import { normalize } from "./schema.mjs";
import { tabbyTemplates } from "./templates/tabby.mjs";
import { partImage } from "./part-art.mjs";
import { createPreview } from "../src/app/motion/preview.mjs";

for (const {id,doc} of tabbyTemplates) {
  test(id+" has complete artwork and returns to its initial pose",()=>{
    const scene=normalize(doc);
    const nodes=new Map(scene.layers.map(l=>[l.id,{style:{}}]));
    for(const layer of scene.layers) assert.match(partImage(layer),/^data:image\/svg\+xml,/);
    const preview=createPreview(scene,nodes);
    try {
      const start=structuredClone(nodes);
      preview.seek(doc.duration*.45);
      assert.notDeepEqual(nodes,start);
      preview.seek(doc.duration);
      assert.deepEqual(nodes,start);
    } finally {preview.dispose()}
  });
}
