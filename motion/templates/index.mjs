import { tabbyTemplates } from "./tabby.mjs";
import { realisticAnimalTemplates } from "./realistic-animals.mjs";
import { primitiveBench } from "../primitives.mjs";
import demo from "../demo.json" with { type: "json" };
import aircraft from "./aircraft.json" with { type: "json" };
import engine from "./engine.json" with { type: "json" };
import desk from "./desk.json" with { type: "json" };
import bicycle from "./bicycle.json" with { type: "json" };
import motorcycle from "./motorcycle.json" with { type: "json" };

import { composeModulesDoc } from "../modules.mjs";

function transmissionBench() {
  // Keep the rod eye concentric with the carriage through both strokes.
  const cylinderX = 499;
  const stroke = 140;
  const coupling = cylinderX + Math.max(180, stroke + 90) + 39;
  const bench = composeModulesDoc([
    { type: "BlueprintFrame", params: { title: "机电传动试验台" } },
    { type: "SectionBox", params: { x: 74, y: 100, width: 1132, height: 494 } },
    { type: "GridMatrixModule", params: { x: 89, y: 115, width: 1102, height: 464 } },
    { type: "DualGearMeshModule", params: { x: 325, y: 345, radius: 194 } },
    { type: "BearingModule", params: { x: 325, y: 345, radius: 56 } },
    { type: "TurbineModule", params: { x: 966, y: 301, radius: 158 } },
    { type: "SliderModule", params: { x: coupling - 45, y: 496, width: stroke + 90, cycles: 2 } },
    { type: "PistonModule", params: { x: cylinderX, y: 475, stroke } },
    { type: "StatusBadgeModule", params: { x: 76, y: 48, text: "DRIVE  /  ONLINE" } },
    { type: "ProgressBarModule", params: { x: 968, y: 43, label: "LOAD    78%" } },
    { type: "CalloutModule", params: { x: 575, y: 200, text: "24 : 16  /  GEAR SET" } },
    {
      type: "DimensionLineModule",
      params: { x: coupling, y: 617, width: stroke, text: stroke + " mm" },
    },
    { type: "ValveSwitchModule", params: { x: 991, y: 490 } },
  ]);
  const valve = bench.layers.findIndex((l) => l.moduleType === "ValveSwitchModule");
  bench.layers.splice(valve, 0, {
    id: "pressure_line",
    type: "rect",
    part: "supplyLine",
    x: 499,
    y: 502,
    width: 674,
    height: 74,
    fill: "#a87343",
  });
  return bench;
}

// Keep the drawing border and captions in the original blueprint files.
// All working assemblies are built from the same public parts as the library.
function assemble(base, placements, guides = {}) {
  const background = base.layers.filter((l) => l.id.startsWith("L0-"));
  const labels = base.layers
    .filter((l) => l.id.startsWith("L3-"))
    .map((l) => ({ ...l, ...guides[l.id] }));
  const ids = new Set([...background, ...labels].map((l) => l.id));
  const parts = composeModulesDoc(placements, [], { duration: base.duration });
  const animations = [
    ...base.animations.filter((a) => a.targets.every((t) => ids.has(t))),
    ...parts.animations.filter((a) => !a.id.endsWith("_enter")),
  ];
  const fading = new Set(animations.filter((a) => a.props.opacity).flatMap((a) => a.targets));
  placements.forEach((_, i) => {
    const targets = parts.layers
      .filter((l) => l.group === "m" + i && !fading.has(l.id))
      .map((l) => l.id);
    if (targets.length)
      animations.push({
        id: "assemble_" + i,
        targets,
        start: 80 + i * 124,
        duration: 570,
        ease: "outCubic",
        props: { opacity: { from: 0.18, to: 1 } },
      });
  });
  return { ...base, layers: [...background, ...parts.layers, ...labels], animations };
}

export const MOTION_TEMPLATES = [
  ...realisticAnimalTemplates,
  ...tabbyTemplates,
  {
    id: "drive",
    name: "机电传动试验台",
    englishName: "Transmission test bench",
    category: "动力机械",
    accent: "#8ac6d1",
    description: "透过剖面观察双齿轮反向啮合、涡轮升速及液压缸驱动的滑台往复运动。",
    modules: ["3∶2 齿轮副", "双行程滑台", "风冷转子"],
    defaultLayer: "m3_g1_rim",
    doc: transmissionBench(),
  },
  {
    id: "aircraft",
    name: "双发涡扇客机制造图",
    englishName: "Aircraft Blueprint",
    category: "航空航天",
    accent: "#5fb4ff",
    description: "后掠翼左右合拢，双侧涡扇加速运转，襟翼和翼尖航行灯依次动作。",
    modules: ["后掠翼组", "双涡扇", "活动襟翼"],
    defaultLayer: "L3-主标题",
    doc: assemble(
      aircraft,
      [
        { type: "WingSet" },
        { type: "TurbineModule", params: { x: 425, y: 292, radius: 58 } },
        { type: "TurbineModule", params: { x: 855, y: 292, radius: 58 } },
        { type: "Fuselage" },
      ],
      {
        "L3-翼展尺寸线": { x: 208, width: 864 },
        "L3-翼展左界线": { x: 208, height: 244 },
        "L3-翼展右界线": { x: 1072, height: 244 },
      },
    ),
  },
  {
    id: "engine",
    name: "四缸内燃机剖面制造图",
    englishName: "I4 Engine Section",
    category: "动力机械",
    accent: "#ff9e64",
    description: "观察曲柄、连杆和活塞往复运动，以及按 1-3-4-2 顺序点火的四个气缸。",
    modules: ["曲柄连杆", "进排气门", "正时带轮"],
    defaultLayer: "L3-主标题",
    doc: assemble(engine, [
      { type: "SectionBox", params: { x: 235, y: 114, width: 608, height: 459 } },
      { type: "EngineBlock" },
      ...[0, 3, 1, 2].map((ignition, i) => ({
        type: "CrankCylinder",
        params: { x: 341 + i * 132, phase: (ignition % 2) * 180, ignition },
      })),
      { type: "TimingDrive" },
    ]),
  },
  {
    id: "desk",
    name: "双电机三节升降桌制造图",
    englishName: "Ergonomic Desk CAD",
    category: "工业家具",
    accent: "#c8f47a",
    description: "木纹台面、显示器和同步传动轴随两侧三节立柱差速升降。",
    modules: ["三级伸缩立柱", "电动台面", "行程控制"],
    defaultLayer: "L3-主标题",
    doc: assemble(
      desk,
      [{ type: "LiftLeg" }, { type: "LiftLeg", params: { x: 930 } }, { type: "Worktop" }],
      {
        "L3-高度标尺线": { y: 138, height: 92 },
        "L3-标尺上限刻度": { y: 138 },
        "L3-标尺下限刻度": { y: 230 },
        "L3-高度标注文字": { y: 163 },
      },
    ),
  },
  {
    id: "bicycle",
    name: "公路竞速自行车制造图",
    englishName: "Aero Road Bike",
    category: "运动载具",
    accent: "#64dfdf",
    description: "双三角车架配合弯把、交叉辐条和碟刹轮组，曲柄与车轮按固定速比运动。",
    modules: ["公路车架", "辐条轮组", "链条与曲柄"],
    defaultLayer: "L3-主标题",
    doc: assemble(bicycle, [
      { type: "RoadWheel" },
      { type: "RoadWheel", params: { x: 905 } },
      { type: "RoadFrame" },
      { type: "ChainDrive" },
    ]),
  },
  {
    id: "motorcycle",
    name: "重型街车摩托车制造图",
    englishName: "Superbike Chassis",
    category: "重型机车",
    accent: "#ff7a66",
    description: "从侧面观察编织车架、前叉、风冷缸体和排气管，双轮与离合器同步启动。",
    modules: ["铸造轮辐", "街车车架", "动力总成"],
    defaultLayer: "L3-主标题",
    doc: assemble(motorcycle, [
      { type: "MotorWheel" },
      { type: "MotorWheel", params: { x: 915 } },
      { type: "MotorEngine" },
      { type: "MotorChassis" },
    ]),
  },
  {
    id: "primitives",
    name: "基础图形机械实验",
    englishName: "Shape studies",
    category: "基础搭建",
    accent: "#52d4c1",
    description: "只用圆形、矩形和文字搭出齿轮、涡轮及活塞。选择图层即可检查每个零件与转轴。",
    modules: ["环形阵列","共轴旋转","同步往复"],
    defaultLayer: "m0_齿_1",
    doc: primitiveBench(composeModulesDoc),
  },
  {
    id: "orbital",
    name: "Orbital studies (基础示例)",
    englishName: "Orbital Studies",
    category: "几何动效",
    accent: "#c5ed94",
    description: "Motion Studio 默认示例：同心圆环的错峰漂移与复位，适合快速上手时间轴编辑。",
    modules: ["stagger(center/last)", "对称往返轨道"],
    defaultLayer: "Title",
    doc: demo,
  },
];

export function getTemplateById(id) {
  return MOTION_TEMPLATES.find((t) => t.id === id) ?? null;
}
