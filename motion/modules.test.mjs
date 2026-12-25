import test from "node:test";
import assert from "node:assert/strict";
import { normalize, toRemotionTSX } from "./core.mjs";
import { anchor, mount, bounds } from "./assembly.mjs";
import { PRESET_MODULES, composeModulesDoc } from "./modules.mjs";
import { circles, cleanRegions, imageProject } from "./image-model.mjs";
import { partImage } from "./part-art.mjs";
import { getTemplateById } from "./templates/index.mjs";
import { createPreview } from "../src/app/motion/preview.mjs";

function near(value, expected, epsilon = 0.001) {
  assert.ok(Math.abs(value - expected) < epsilon, value + " differs from " + expected);
}

test("all presets can coexist and have local artwork", () => {
  const doc = composeModulesDoc(PRESET_MODULES.map(({ type }) => ({ type })));
  for (const l of doc.layers)
    if (l.type !== "text" && !l.moduleType.startsWith("Basic"))
      assert.match(partImage(l), /^data:image\/svg\+xml,/, l.id);
  assert.equal(new Set(doc.layers.map((l) => l.group)).size, PRESET_MODULES.length);
  for (const id of ["drive", "aircraft", "engine", "desk", "bicycle", "motorcycle"]) {
    const scene = normalize(getTemplateById(id).doc);
    assert.ok(
      scene.layers.some((l) => l.part && l.group),
      id,
    );
    assert.ok(
      scene.layers.some((l) => l.tracks.rotate || l.tracks.y),
      id,
    );
  }
});

test("module mounting preserves shaft concentricity and local travel", () => {
  const { layers } = composeModulesDoc([{ type: "GearModule" }]);
  const origin = anchor(layers[0]);
  mount(layers, origin, 90, 2, { x: 195, y: 250 });
  for (const layer of layers) {
    near(anchor(layer).x, 195);
    near(anchor(layer).y, 250);
  }
  const point = anchor(layers[1], "right");
  near(point.x, 195);
  near(point.y, 410);
  mount(layers, anchor(layers[0]), -90, 0.5, origin);
  near(anchor(layers[1], "right").x, origin.x + 80);
  assert.throws(() => mount(layers, origin, 0, 0));
});

test("continuous crank keyframes stay attached at the crank pin and wrist pin, including reverse seeks", () => {
  const scene = normalize(getTemplateById("engine").doc);
  const nodes = new Map(scene.layers.map((l) => [l.id, { style: {} }]));
  const player = createPreview(scene, nodes);
  const values = (id) =>
    nodes
      .get(id)
      .style.transform.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g)
      .map(Number);
  try {
    for (const ms of [1680, 2657, 4321, 4580, 2299, 1746, 1680]) {
      player.seek(ms);
      for (const group of ["m2", "m3", "m4", "m5"]) {
        const [x, y, deg] = values(group + "_rod");
        const angle = (values(group + "_counterweight")[2] * Math.PI) / 180;
        const phi = (deg * Math.PI) / 180;
        near(x - 85 * Math.sin(phi), 40 * Math.sin(angle), 0.13);
        near(y - 85 + 85 * Math.cos(phi), -40 * Math.cos(angle), 0.13);
        near(x + 85 * Math.sin(phi), 0, 0.13);
        near(y - 85 - 85 * Math.cos(phi), values(group + "_piston")[1] - 170, 0.13);
      }
    }
  } finally {
    player.dispose();
  }
});

test("local circle finder detects equal-radius rotors and ignores empty images", () => {
  const width = 200,
    height = 120,
    data = new Uint8ClampedArray(width * height * 4);
  assert.deepEqual(circles({ width, height, data }), []);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if ([50, 150].some((cx) => Math.abs(Math.hypot(x - cx, y - 60) - 33) < 2))
        data.fill(255, (y * width + x) * 4, (y * width + x) * 4 + 4);
    }
  const found = circles({ data, width, height }).sort((a, b) => a.x - b.x);
  assert.equal(found.length, 2);
  for (const [i, r] of found.entries()) {
    near(r.x + r.w / 2, 250 + 500 * i, 15);
    near(r.y + r.h / 2, 500, 20);
  }
});

test("photo conversion clamps coordinates, constrains types, embeds local pixels and rotates modules to fit", () => {
  const bitmap = "data:image/webp;base64,UklGRg==";
  const ref = { width: 800, height: 400, texture: bitmap, outline: bitmap };
  const r = { x: 100, y: 100, w: 200, h: 760, type: "PistonModule", angle: 90 };
  const regions = cleanRegions([
    r,
    null,
    { ...r, x: 2000 },
    { ...r, w: 0 },
    { ...r, type: "script" },
  ]);
  assert.equal(regions.length, 1);
  const doc = imageProject(ref, regions);
  const b = bounds(doc.layers.slice(2));
  near(b.x, 640 - 1152 * 0.3);
  assert.ok(b.height > b.width && b.width <= 1152 * 0.2 + 0.01 && b.height <= 576 * 0.76 + 0.01);
  assert.ok(toRemotionTSX(doc).includes(bitmap));
  assert.ok(imageProject(ref, regions, false).layers.every((l) => l.part !== "trace"));
  for (const type of ["Rotor", "Slide", "Lift"]) {
    const item = imageProject(ref, [{ ...regions[0], type, bitmap }], false);
    assert.equal(item.layers.length, 1);
    assert.equal(item.layers[0].bitmap, bitmap);
    normalize(JSON.parse(JSON.stringify(item)));
  }
  assert.throws(() => imageProject({ ...ref, texture: "https://example.org/image" }, []));
});

test("noncentral rotation uses the same pivot for assembly and export", () => {
  const doc = composeModulesDoc([{ type: "LinkBar" }]);
  const layer = doc.layers[0];
  layer.pivotX = 0;
  layer.pivotY = 4;
  layer.mountAngle = 90;
  near(anchor(layer, "right").x, layer.x + 4 - layer.height / 2);
  near(anchor(layer, "right").y, layer.y + 4 + layer.width);
  assert.match(toRemotionTSX(doc), /0px 4px/);
});

test("basic assemblies use only solid primitives with concentric animated teeth", () => {
  const doc = getTemplateById("primitives").doc;
  assert.deepEqual(new Set(doc.layers.map((l) => l.type)), new Set(["circle", "rect", "text"]));
  for (const l of doc.layers) assert.ok(!l.part && !l.bitmap);
  const teeth = doc.layers.filter((l) => l.id.startsWith("m0_齿_"));
  assert.equal(teeth.length, 16);
  for (const l of teeth) {
    near(anchor(l).x, 220);
    near(anchor(l).y, 345);
  }
  const tsx = toRemotionTSX(doc);
  assert.doesNotMatch(tsx, /backgroundImage|data:image/);
  assert.match(tsx, /22.5deg/);
});
