import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, samplePose } from "./core.mjs";
import {
  newRig,
  skeleton,
  dragJoint,
  rest,
  mirror,
  sampleClip,
  boneTracks,
  order,
  names,
  presets,
  validRig,
} from "../src/app/motion/comics/skeleton.mjs";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} differs from ${b}`);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test("wrist and ankle IK reach a target without stretching custom limbs", () => {
  const body = { ...newRig().body, arm: 78, leg: 118, width: 87 };
  for (const key of ["lb", "rb", "ls", "rs"]) {
    const { base, length, a } = skeleton(body, rest).chains[key];
    for (const dx of [45, 300]) {
      const target = [base[0] + dx, base[1] + 32];
      const { handles } = skeleton(body, dragJoint(body, rest, key, target));
      near(dist(handles[a], base), length);
      near(dist(handles[a], handles[key]), length);
      if (dx === 45) near(dist(target, handles[key]), 0);
      else near(dist(handles[key], base), 2 * length);
    }
  }
});

test("mirror is reversible and non-looping clips hold their final frame", () => {
  const rig = newRig();
  assert.deepEqual(mirror(mirror(rig.clip.frames[0])), rig.clip.frames[0]);
  assert.deepEqual(sampleClip(rig.clip, 1), rig.clip.frames[0]);
  rig.clip.loop = false;
  assert.deepEqual(sampleClip(rig.clip, 1), rig.clip.frames.at(-1));
  assert.ok(validRig(rig));
  rig.clip.frames[0].ra = NaN;
  assert.equal(validRig(rig), false);
});

test("Motion Studio track positions and angles agree with the workshop at sample points", () => {
  for (const frames of Object.values(presets)) {
    const rig = newRig();
    rig.clip.frames = frames;
    const initial = skeleton(rig.body, frames[0]).bones;
    const doc = normalize({
      canvas: { fps: 30, width: 512, height: 512, background: "#fff" },
      layers: order.map((key) => ({
        id: names[key],
        type: "rect",
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        fill: "#fff",
      })),
      animations: boneTracks(rig, 2400),
      duration: 2400,
    });
    for (let step = 0; step <= 12; step++) {
      const expected = skeleton(rig.body, sampleClip(rig.clip, step / 12)).bones;
      order.forEach((key, i) => {
        const pose = samplePose(doc.layers[i].tracks, 200 * step);
        near(initial[key].p[0] + pose.x, expected[key].p[0]);
        near(initial[key].p[1] + pose.y, expected[key].p[1]);
        near(Math.sin(((pose.rotate - expected[key].d) * Math.PI) / 360), 0);
      });
    }
  }
});

import { fitSkin, mapping, lengthOf } from "../src/app/motion/comics/binding.mjs";
test("calibrated shoulders, hips and unequal segments follow the same actions", () => {
  const body = {
    ...newRig().body,
    bases: { la: [-58, -74], rt: [21, 3] },
    lengths: { la: 0.82, lb: 0.48, rt: 0.64, rs: 0.8, body: 110 },
  };
  for (const key of ["lb", "rs"]) {
    const chain = skeleton(body, rest).chains[key];
    const target = [chain.base[0] + 25, chain.base[1] + 68];
    const { handles } = skeleton(body, dragJoint(body, rest, key, target));
    near(dist(target, handles[key]), 0);
    near(dist(handles[chain.a], chain.base), chain.length);
    near(dist(handles[chain.a], handles[key]), chain.lower);
    for (const f of presets.奔跑) {
      const { handles, chains } = skeleton(body, f);
      near(dist(handles[chain.a], chains[key].base), chain.length);
      near(dist(handles[chain.a], handles[key]), chain.lower);
    }
  }
});
test("photo pins align an oblique source with each local bone and reject invalid inputs", () => {
  const rig = newRig();
  rig.body.skins = {};
  for (const k of order) {
    const skin = fitSkin("photo", k, [
      [0, 0],
      [300, 0],
      [300, 200],
      [0, 200],
    ]);
    skin.z[0] += 34;
    rig.body.skins[k] = skin;
    const { u, v } = mapping(rig.body, k),
      dx = skin.z[0] - skin.a[0],
      dy = skin.z[1] - skin.a[1];
    near(u * dx - v * dy, 0);
    near(v * dx + u * dy, lengthOf(rig.body, k) * (["head", "body"].includes(k) ? -1 : 1));
  }
  assert(validRig(rig));
  const broken = structuredClone(rig);
  broken.body.skins.la.z = broken.body.skins.la.a;
  assert(!validRig(broken));
  rig.body.lengths = { rb: -1 };
  assert(!validRig(rig));
});
