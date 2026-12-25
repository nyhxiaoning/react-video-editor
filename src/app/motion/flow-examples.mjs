import { composeModulesDoc } from "../../../motion/modules.mjs";
import { prepare } from "./animals/animation.mjs";
import { defaults } from "./animals/stickers.mjs";

export const examples = [
  ["pet", "猫咪送心", "点击猫咪，爱心同时飘起，最后显示配文。"],
  ["drive", "齿轮与涡轮", "循环两轮联动测试，等待两个模组全部完成后亮灯。"],
];

function register(doc, parts) {
  for (const [i, [name, layers, logic]] of parts.entries()) {
    const primary = layers[0].id;
    for (const l of layers) {
      l.group = name;
      l.flowPosition = [
        { x: 44, y: 45 },
        { x: 392, y: 45 },
        { x: 392, y: 375 },
        { x: 740, y: 45 },
        { x: 740, y: 375 },
      ][i];
      if (i === 0) l.trigger = "click";
      l.logic = logic;
    }
    if (!i) doc.flowPlan = [{ id: primary, delay: 0 }];
  }
  return doc;
}
export async function exampleProject(id) {
  if (id === "pet") {
    const model = await prepare({
      ...defaults,
      caption: "送你一颗心",
      duration: 1150,
      mood: 1,
      bg: "#ffe0d8",
    });
    const doc = model.documentData(),
      find = (id) => doc.layers.find((l) => l.id === id);
    const caption = find("配文");
    doc.animations.push({
      id: "配文登场",
      targets: [caption.id],
      start: 0,
      duration: 520,
      ease: "outCubic",
      props: { opacity: { from: 0, to: 1 }, y: { from: 26, to: 0 } },
    });
    for (const a of doc.animations) if (a.id.startsWith("点缀")) a.duration = 870;
    return register(doc, [
      [
        "猫咪",
        doc.layers.filter((l) => l.id !== "配文" && !l.id.startsWith("点缀")),
        {
          mode: "parallel",
          next: "点缀1",
          parallel: ["点缀2"],
          waitAll: true,
          after: "配文",
          toState: "喜欢",
        },
      ],
      ["左爱心", [find("点缀1")], { write: "爱心" }],
      ["右爱心", [find("点缀2")], { write: "爱心", delay: 150 }],
      ["祝福", [caption], { fromState: "喜欢", toState: "待机" }],
    ]);
  }
  const doc = composeModulesDoc([
    { type: "DualGearMeshModule", params: { x: 310, y: 350, radius: 166 } },
    { type: "TurbineModule", params: { x: 955, y: 350, radius: 170 } },
  ]);
  for (const a of doc.animations) a.duration = a.id.startsWith("m0") ? 1350 : 1550;
  function label(id, text, x, y, size, color, props) {
    const layer = {
      id,
      type: "text",
      text,
      x,
      y,
      width: 500,
      height: size * 1.4,
      fontSize: size,
      color,
    };
    doc.layers.push(layer);
    doc.animations.push({
      id: id + "动效",
      targets: [id],
      props,
      start: 0,
      duration: 420,
      ease: "outQuad",
    });
    return [layer];
  }
  const boot = label("启动", "动力系统  /  01", 80, 60, 36, "#d8edff", { y: { from: 14, to: 0 } });
  const signal = label("校验", "●  自检中", 860, 70, 24, "#f5cd79", {
    opacity: { from: 0.4, to: 1 },
  });
  const done = label("完成", "●  双机校验完成", 80, 620, 30, "#aff1be", {
    opacity: { from: 0, to: 1 },
  });
  const gears = doc.layers.filter((l) => l.group === "m0"),
    fan = doc.layers.filter((l) => l.group === "m1");
  return register(doc, [
    ["启动", boot, { mode: "loop", loops: 2, gap: 180, next: "校验", after: "完成" }],
    ["自检", signal, { mode: "parallel", waitAll: true, next: gears[0].id, parallel: [fan[0].id] }],
    ["齿轮组", gears, { write: "转动轮数" }],
    ["涡轮", fan, {}],
    ["完成", done, { toState: "已完成" }],
  ]);
}
