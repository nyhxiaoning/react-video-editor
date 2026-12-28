import test from "node:test";
import assert from "node:assert/strict";
import { breeds, furOf } from "../src/app/motion/animals/breeds.mjs";
import { human, peopleTypes, pet, dress, wardrobes } from "../src/app/motion/comics/roles.mjs";
import { validRig, skeleton, rest } from "../src/app/motion/comics/skeleton.mjs";
import { fitSkin } from "../src/app/motion/comics/binding.mjs";
import { blankPanel } from "../src/app/motion/comics/sheets.mjs";
import { removeItem, stack } from "../src/app/motion/comics/composition.mjs";
import { validObject } from "../src/app/motion/comics/objects.mjs";
test("human templates keep action, uploaded parts and calibrated joint offsets", () => {
  const c = human("女性");
  c.rig.body.bases = { ra: [48, -72] };
  c.rig.body.skins = {
    head: fitSkin("photo", "head", [
      [0, 0],
      [100, 0],
      [100, 100],
    ]),
  };
  c.rig.clip.frames[0].rb = 51;
  for (const type of peopleTypes) {
    const next = human(type, c);
    assert(validRig(next.rig));
    assert.deepEqual(next.rig.clip, c.rig.clip);
    assert.deepEqual(next.rig.body.skins, c.rig.body.skins);
    assert.deepEqual(next.rig.body.bases, c.rig.body.bases);
    assert.equal(next.rig.body.kind, type);
  }
  assert(
    skeleton(human("小孩").rig.body, rest).chains.la.length <
      skeleton(human("男性").rig.body, rest).chains.la.length,
  );
});
test("pets use animal expression settings without inheriting scene placement", () => {
  const c = pet(1, { mood: 5, power: 80, layout: { x: 5 }, castId: "old" });
  assert.equal(c.name, "小狗");
  assert.equal(c.mood, 5);
  assert.equal(c.power, 80);
  assert(!c.castId && !c.layout);
  assert.equal(pet(0).name, "小猫");
});
test("props retain independent placement and never change speakers or actor indexes", () => {
  const p = {
    cast: [{ enabled: true }, { enabled: true }],
    lines: [{ speaker: 1 }],
    props: [
      { kind: "盆栽", name: "窗边" },
      { photo: "id", name: "花盆", layout: { x: 10 } },
    ],
    locked: ["prop1"],
    hidden: ["prop0"],
    order: ["prop1", "actor1", "actor0", "prop0"],
  };
  assert(p.props.every(validObject));
  assert(!validObject({ kind: "invalid", name: "x" }));
  const copy = blankPanel(p);
  copy.props[1].layout.x = 50;
  assert.equal(p.props[1].layout.x, 10);
  removeItem(p, "prop", 0);
  assert.equal(p.cast.length, 2);
  assert.equal(p.lines[0].speaker, 1);
  assert.equal(stack(p)[0], "prop0");
  assert.deepEqual(p.locked, ["prop0"]);
  assert.deepEqual(p.hidden, []);
});
test("each wardrobe has four unique outfits and keeps actor edits independent of appearance", () => {
  const base = human("女性");
  base.name = "小雨";
  base.skin = "#e8ba86";
  base.rig.body.lengths = { la: 0.72 };
  base.rig.clip.frames[0].ra = 66;
  for (const kind of peopleTypes) {
    const looks = Object.keys(wardrobes[kind]).map((style) => dress(kind, style, base));
    assert.equal(new Set(looks.map((c) => [c.cut, c.shirt, c.rig.body.coat].join())).size, 4);
    for (const c of looks) {
      assert(validRig(c.rig));
      assert.equal(c.name, base.name);
      assert.equal(c.skin, base.skin);
      assert.deepEqual(c.rig.clip, base.rig.clip);
      assert.deepEqual(c.rig.body.lengths, base.rig.body.lengths);
    }
  }
});
test("breeds have default coats and saved pets keep custom colors without leaking species", () => {
  for (const [i, choices] of breeds.entries()) {
    assert.equal(Object.keys(choices).length, 5);
    for (const [breed, color] of Object.entries(choices)) {
      assert.equal(furOf(i, breed), color);
      const saved = pet(i, { breed, fur: "#dd1188", mood: 2 });
      assert.deepEqual(pet(i, JSON.parse(JSON.stringify(saved))), saved);
      assert.equal(furOf(i, breed, saved.fur), "#dd1188");
      assert.notEqual(pet(1 - i, saved).breed, breed);
    }
  }
  assert.equal(pet(0).breed, "狸花猫");
  assert.equal(pet(1).breed, "柴犬");
  assert.equal(pet(2).breed, undefined);
});
