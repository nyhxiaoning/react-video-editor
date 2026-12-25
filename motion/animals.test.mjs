import test from "node:test";
import assert from "node:assert/strict";
import { normalize } from "./schema.mjs";
import { insertAnimal } from "../src/app/motion/animals/collection.mjs";
import { project } from "../src/app/motion/animals/animation.mjs";
import { animals, moods, defaults } from "../src/app/motion/animals/stickers.mjs";

test("animal library inserts all character and expression combinations without changing existing tracks",()=>{
  const doc={canvas:{width:1280,height:720,background:"#151515",fps:30},layers:[],animations:[],duration:0};
  for(const [animal,[,name]] of animals.entries()){
    for(const mood of moods.keys()){
      const source=project({...defaults,animal,mood,caption:""});
      const original=structuredClone(source);
      const start=mood*source.duration;
      const id=insertAnimal(doc,source,name,start);
      assert.deepEqual(source,original);
      assert.ok(doc.layers.some(l=>l.id===id));
    }
  }
  const scene=normalize(doc);
  assert.equal(scene.duration,moods.length*defaults.duration);
  assert.equal(new Set(scene.layers.map(l=>l.group)).size,animals.length*moods.length);
  const late=scene.layers.find(l=>l.id==="虎斑猫 2 / 眼神");
  assert.equal(late.tracks.opacity[0].from,0);
  assert.equal(late.tracks.opacity[0].end,defaults.duration);
  assert.equal(late.tracks.opacity[1].start,defaults.duration);
});

test("photo sticker modes (replace, frame, fill) build valid normalized projects", () => {
  const fakePhoto = "data:image/png;base64,iVBORw0KGgo=";
  const replaceOnly = project({ ...defaults, caption: "", photo: fakePhoto, photoMode: "replace", photoBody: false });
  assert.deepEqual(
    replaceOnly.layers.map((l) => l.id),
    ["脸部", "点缀1", "点缀2"],
  );
  normalize(replaceOnly);

  const replaceWithBody = project({ ...defaults, caption: "", photo: fakePhoto, photoMode: "replace", photoBody: true });
  assert.equal(replaceWithBody.layers[0].id, "身体与脚掌");
  assert.ok(!replaceWithBody.layers.some((l) => l.id === "眼神"));
  normalize(replaceWithBody);

  const frameDoc = project({ ...defaults, caption: "", photo: fakePhoto, photoMode: "frame" });
  assert.ok(frameDoc.layers.some((l) => l.id === "身体与脚掌"));
  assert.ok(!frameDoc.layers.some((l) => l.id === "眼神"));
  normalize(frameDoc);

  const fillDoc = project({ ...defaults, caption: "", photo: fakePhoto, photoMode: "fill" });
  assert.ok(fillDoc.layers.some((l) => l.id === "眼神"));
  assert.ok(fillDoc.layers.some((l) => l.id === "闭眼"));
  normalize(fillDoc);
});
