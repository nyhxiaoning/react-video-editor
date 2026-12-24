import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalize, toRemotionTSX } from "./core.mjs";
import { toAnimeJS } from "./anime-source.mjs";
import { MOTION_TEMPLATES } from "./templates/index.mjs";
import { createPreview } from "../src/app/motion/preview.mjs";

const demo = JSON.parse(await readFile(new URL("./demo.json", import.meta.url)));
function fixture() {
  const d = structuredClone(demo);
  delete d.duration;
  d.layers = d.layers.slice(0, 2);
  d.animations = [
    {
      id: "fade",
      targets: d.layers.map((l) => l.id),
      start: 100,
      duration: 400,
      ease: "linear",
      props: { opacity: { from: 0.2 } },
      stagger: { step: 100, from: "center" },
    },
  ];
  return d;
}

test("stagger uses target order and accounts for fractional center offsets", () => {
  const d = fixture();
  for (const [from, starts] of [
    ["first", [100, 200]],
    ["last", [200, 100]],
    ["center", [150, 150]],
  ]) {
    d.animations[0].stagger.from = from;
    const scene = normalize(d);
    assert.deepEqual(
      scene.layers.map((l) => l.tracks.opacity[0].start),
      starts,
    );
    assert.equal(scene.duration, Math.max(...starts) + 400);
    assert.equal(scene.layers[0].tracks.opacity[0].to, 1);
  }
});

test("preview holds the correct value before, between and after segments in either seek direction", () => {
  const d = fixture();
  d.animations.push({
    ...d.animations[0],
    id: "fade-out",
    start: 700,
    props: { opacity: { from: 0.8, to: 0.1 } },
  });
  const scene = normalize(d);
  const nodes = new Map(scene.layers.map((l) => [l.id, { style: {} }]));
  const preview = createPreview(
    scene,
    nodes,
    () => {},
    () => {},
  );
  try {
    for (const [time, expected] of [
      [0, 0.2],
      [350, 0.6],
      [600, 1],
      [750, 0.8],
      [1150, 0.1],
      [600, 1],
      [0, 0.2],
    ]) {
      preview.seek(time);
      assert.ok(Math.abs(nodes.get(d.layers[0].id).style.opacity - expected) < 1e-6);
    }
  } finally {
    preview.dispose();
  }
});

test("validation identifies duplicate IDs, missing targets, unsupported easing and overlaps", () => {
  for (const [mutate, message] of [
    [
      (d) => {
        d.layers[1].id = d.layers[0].id;
      },
      /重复/,
    ],
    [
      (d) => {
        d.animations[0].targets = ["missing"];
      },
      /不存在/,
    ],
    [
      (d) => {
        d.animations[0].ease = "bounce";
      },
      /缓动/,
    ],
    [
      (d) => {
        d.animations.push({ ...d.animations[0], id: "conflict" });
      },
      /重叠/,
    ],
  ]) {
    const d = fixture();
    mutate(d);
    assert.throws(() => normalize(d), message);
  }
});

test("the checked-in Remotion component is a deterministic compile of demo.json", async () => {
  const example = await readFile(
    new URL("../remotion-project/src/Video.tsx", import.meta.url),
    "utf8",
  );
  assert.equal(toRemotionTSX(demo), example);
  assert.equal(toRemotionTSX(structuredClone(demo)), example);
});

test("property keyframes carry local timing and easing through stagger and reverse seek", () => {
  const d = fixture();
  d.animations[0].props.opacity = {
    from: 0, to: 0.25, ease: "inQuad",
    keyframes: [{ at: 25, value: 1, ease: "linear" }],
  };
  const scene = normalize(d);
  const nodes = new Map(scene.layers.map(l => [l.id, { style: {} }]));
  const player = createPreview(scene, nodes);
  try {
    for (const [time, value] of [[150, 0], [200, .5], [250, 1], [400, .8125], [550, .25], [200, .5]]) {
      player.seek(time);
      assert.equal(nodes.get(d.layers[0].id).style.opacity, value);
    }
  } finally { player.dispose(); }
  for (const key of [{at: 25, value: 0}, {at: 101, value: 0}, {at: 50, value: null}, {at: 50, value: 1, ease: "invalid"}]) {
    const invalid = structuredClone(d);
    invalid.animations[0].props.opacity.keyframes.push(key);
    assert.throws(() => normalize(invalid));
  }
});

test("all complex blueprint templates normalize, compile to Remotion/Anime.js, and seek cleanly", () => {
  assert.ok(MOTION_TEMPLATES.length >= 6);
  for (const tpl of MOTION_TEMPLATES) {
    const scene = normalize(tpl.doc);
    assert.ok(scene.layers.length > 0, `${tpl.id} should have layers`);
    assert.ok(scene.duration > 0, `${tpl.id} should have positive duration`);
    const tsx = toRemotionTSX(tpl.doc);
    assert.match(tsx, /export function MotionVideo/);
    const mjs = toAnimeJS(tpl.doc, "// runtime");
    assert.match(mjs, /export function mountMotion/);

    const nodes = new Map(scene.layers.map((l) => [l.id, { style: {} }]));
    const player = createPreview(scene, nodes, () => {}, () => {});
    try {
      for (const time of [0, Math.round(scene.duration * 0.4), scene.duration, 0]) {
        player.seek(time);
      }
    } finally {
      player.dispose();
    }
  }
});
