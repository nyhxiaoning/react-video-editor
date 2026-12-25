import { primitiveKits } from "./primitives.mjs";
import { machineKits } from "./machine-kits.mjs";
import { normalize } from "./schema.mjs";

export const MODULE_CATEGORIES = [
  "结构与图框",
  "传动与旋转",
  "往复与执行",
  "标注与指示",
  "车轮与车架",
  "航空结构",
  "发动机与正时",
  "基础图形搭建",
  "升降与工作台",
  "连接与支撑",
];

const steel = "#889fad";
const casting = "#477181";
const copper = "#d88744";
const ink = "#85b5cd";

function preset(type, category, name, description, defaultParams, draw) {
  return {
    type,
    name,
    category: MODULE_CATEGORIES[category],
    description,
    builtin: true,
    defaultParams,
    build(params = {}, prefix = type) {
      const settings = { ...defaultParams, ...params };
      for (const [key, value] of Object.entries(defaultParams)) {
        if (typeof value === "number") settings[key] = Number(settings[key]);
      }
      const layers = [],
        animations = [];
      const { x, y } = settings;
      function add(id, part, left, top, width, height, fill = steel) {
        const layer = {
          id: prefix + "_" + id,
          group: prefix,
          type: "rect",
          ...(part && { part }),
          x: x + left,
          y: y + top,
          width,
          height,
          fill,
        };
        layers.push(layer);
        return layer;
      }
      function disc(id, part, cx, cy, radius, fill) {
        const layer = add(id, part, cx - radius, cy - radius, 2 * radius, 2 * radius, fill);
        layer.type = "circle";
        return layer;
      }
      function label(id, text, left, top, width, fontSize = 13, color = "#c9dce3") {
        layers.push({
          id: prefix + "_" + id,
          group: prefix,
          type: "text",
          text: String(text),
          x: x + left,
          y: y + top,
          width,
          height: Math.ceil(fontSize * 1.2),
          fontSize,
          color,
        });
      }
      function animate(id, parts, props, start, duration, ease = "linear", stagger) {
        animations.push({
          id: prefix + "_" + id,
          targets: parts.map((l) => l.id),
          start,
          duration,
          ease,
          props,
          ...(stagger && { stagger }),
        });
      }
      draw(settings, { add, disc, label, animate, layers });
      if (!animations.length)
        animate("enter", layers, { opacity: { from: 0.8, to: 1 } }, 0, 420, "outCubic");
      for (const layer of layers) layer.moduleType = type;
      return { layers, animations };
    },
  };
}

// Place each part on the positive X axis. CSS rotates around a common shaft,
// preserving the exact orbit even between keyframes.
function onShaft(layer, centerX, phase) {
  layer.pivotX = centerX - layer.x;
  layer.phase = phase;
  return layer;
}

function reciprocate(distance) {
  return {
    from: 0,
    to: 0,
    keyframes: [
      { at: 25, value: distance },
      { at: 50, value: 0 },
      { at: 75, value: distance },
    ],
  };
}

export const PRESET_MODULES = [
  ...primitiveKits(preset),
  ...machineKits(preset),
  preset(
    "BlueprintFrame",
    0,
    "工程图框与图签",
    "双线图框、分格刻度和可编辑的工程图签",
    { x: 0, y: 0, title: "机械总成" },
    ({ title }, { add, label }) => {
      add("outer", "drawingFrame", 20, 20, 1240, 680, "#618fa6");
      label("sign_title", title, 970, 636, 270, 16);
      label("sign_sub", "ASSEMBLY   /   REV. 01                       A3", 970, 670, 270, 11, ink);
    },
  ),
  preset(
    "GearModule",
    1,
    "精密齿轮模组",
    "独立齿块、轮辐与键槽轮毂沿同一转轴传动",
    { x: 640, y: 360, radius: 80, angle: 360 },
    ({ radius, angle }, { add, disc, layers, animate }) => {
      const r = Math.max(24, radius);
      const rim = disc("rim", "gearRim", 0, 0, r * 0.84);
      const center = rim.x + rim.width / 2;
      for (let i = 0; i < 16; i++)
        onShaft(
          add("tooth_" + i, "tooth", 0.795 * r, -0.094 * r, 0.205 * r, 0.188 * r),
          center,
          i * 22.5,
        );
      for (let i = 0; i < 6; i++)
        onShaft(add("spoke_" + i, "spoke", 0.19 * r, -0.1 * r, 0.49 * r, 0.2 * r), center, i * 60);
      disc("hub", "shaft", 0, 0, r * 0.31, copper);
      animate("spin", layers, { rotate: { from: 0, to: angle } }, 200, 4200);
    },
  ),
  preset(
    "DualGearMeshModule",
    1,
    "双齿轮啮合组",
    "24 齿主动轮与 16 齿从动轮，反向传动比 3∶2",
    { x: 560, y: 360, radius: 78, angle: 360 },
    ({ radius, angle }, { disc, animate }) => {
      const r = Math.max(30, radius);
      const pitch = r / 13;
      const centerDistance = 20 * pitch;
      const big = disc("g1_rim", "wheel24", 0, 0, r);
      const small = disc("g2_rim", "wheel16", centerDistance, 0, pitch * 9, "#c38c55");
      const main = disc("g1_hub", "shaft", 0, 0, r * 0.305);
      const output = disc("g2_hub", "shaft", centerDistance, 0, pitch * 2.8);
      animate("spin1", [big, main], { rotate: { from: 0, to: angle } }, 200, 4200);
      animate(
        "spin2",
        [small, output],
        { rotate: { from: 11.25, to: 11.25 - angle * 1.5 } },
        200,
        4200,
      );
    },
  ),
  preset(
    "BearingModule",
    1,
    "滚珠轴承模组",
    "固定外圈、随轴转动的内圈和公转的滚珠",
    { x: 640, y: 360, radius: 56 },
    ({ radius }, { disc, animate }) => {
      const r = Math.max(18, radius);
      const outer = disc("out", "race", 0, 0, r);
      const center = outer.x + r;
      const balls = Array.from({ length: 12 }, (_, i) =>
        onShaft(disc("ball_" + i, "ball", 0.615 * r, 0, 0.136 * r), center, 30 * i),
      );
      const inner = disc("in", "innerRace", 0, 0, r * 0.472);
      animate("shaft", [inner], { rotate: { from: 0, to: 360 } }, 200, 4200);
      animate("cage", balls, { rotate: { from: 0, to: 140 } }, 200, 4200);
    },
  ),
  preset(
    "TurbineModule",
    1,
    "涡轮叶片模组",
    "螺栓法兰、十二片弧形叶片与锥形轴头，启动后升速再滑停",
    { x: 640, y: 360, radius: 72, angle: 900 },
    ({ radius, angle }, { disc, add, animate }) => {
      const r = Math.max(30, radius);
      const shell = disc("casing", "casing", 0, 0, r, casting);
      const center = shell.x + r;
      const rotor = Array.from({ length: 12 }, (_, i) =>
        onShaft(
          add(
            "blade_" + i,
            "blade",
            r * 0.095,
            -r * 0.156,
            r * 0.63,
            r * 0.312,
            i % 2 ? steel : "#b1c6d1",
          ),
          center,
          i * 30,
        ),
      );
      rotor.push(disc("center", "spinner", 0, 0, r * 0.235));
      animate(
        "spin",
        rotor,
        {
          rotate: {
            from: 0,
            to: angle,
            keyframes: [
              { at: 20, value: angle * 0.125, ease: "inQuad" },
              { at: 80, value: angle * 0.875, ease: "linear" },
            ],
          },
        },
        100,
        4500,
        "outQuad",
      );
    },
  ),
  preset(
    "PistonModule",
    2,
    "往复活塞模组",
    "剖开缸筒展示双密封活塞、镀铬杆和端盖导套",
    { x: 420, y: 320, stroke: 70 },
    ({ stroke }, { add, disc, animate }) => {
      const travel = Math.max(0, stroke);
      const width = Math.max(180, travel + 90);
      add("cyl_out", "barrel", 0, 0, width, 80, casting);
      const moving = [
        add("rod", "chrome", 43, 34, width - 20, 12),
        add("head", "chrome", 14, 10, 35, 60),
        add("seal_1", "collar", 17, 10, 9, 60, "#435059"),
        add("seal_2", "collar", 36, 10, 9, 60, "#435059"),
        add("tip", "collar", width + 16, 28, 19, 24, copper),
        disc("clevis", "shaft", width + 39, 40, 16),
      ];
      add("cap", "port", width - 15, 0, 22, 80, casting);
      animate("stroke", moving, { x: reciprocate(travel) }, 200, 4200, "inOutSine");
    },
  ),
  preset(
    "SliderModule",
    2,
    "直线滑块导轨",
    "沉孔直线导轨、双端限位和带四点安装孔的滑台",
    { x: 440, y: 480, width: 320, cycles: 1 },
    ({ width, cycles }, { add, animate }) => {
      const w = Math.max(120, width);
      add("rail", "rail", 0, 8, w, 22);
      add("stop_l", "collar", 0, 4, 10, 30);
      add("stop_r", "collar", w - 10, 4, 10, 30);
      const carriage = add("block", "carriage", 12, -4, 66, 46, "#247485");
      animate(
        "move",
        [carriage],
        {
          x:
            cycles === 2
              ? reciprocate(w - 90)
              : { from: 0, to: 0, keyframes: [{ at: 50, value: w - 90 }] },
        },
        200,
        4200,
        "inOutSine",
      );
    },
  ),
  preset(
    "ValveSwitchModule",
    2,
    "气动阀门开关",
    "带法兰的气路与剖面阀座，阀芯上提开启、下压复位",
    { x: 300, y: 260 },
    (_, { add, animate }) => {
      add("pipe", "chrome", 0, 12, 160, 26);
      for (const x of [5, 32, 110, 137]) add("coupling_" + x, "collar", x, 5, 18, 40, copper);
      add("body", "valve", 44, -10, 72, 68, casting);
      const gate = add("gate", "gate", 58, -9, 44, 46, "#df7749");
      animate(
        "toggle",
        [gate],
        {
          y: {
            from: 0,
            to: 0,
            keyframes: [
              { at: 30, value: -20 },
              { at: 70, value: -20 },
            ],
          },
        },
        400,
        3600,
        "inOutCubic",
      );
    },
  ),
  preset(
    "SpringDamperModule",
    2,
    "弹簧减震器",
    "上下吊耳、阻尼筒与逐圈同步压缩的弹簧",
    { x: 840, y: 260, stroke: 26 },
    ({ stroke }, { add, animate }) => {
      const travel = Math.max(0, Math.min(stroke, 44));
      const coils = 9;
      const returns = Array.from({ length: coils - 1 }, (_, i) =>
        add("return_" + i, "returnCoil", 3, 35 + i * 12, 66, 18, "#855126"),
      );
      const rod = add("rod", "sleeve", 26, 25, 20, 102);
      const head = add("top", "eye", 0, 0, 72, 36);
      add("base", "sleeve", 14, 86, 44, 62, casting);
      const bottom = add("bottom", "eye", 0, 144, 72, 36);
      bottom.phase = 180;
      for (let i = 0; i < coils; i++) {
        const turn = add("turn_" + i, "coil", 3, 30 + i * 12, 66, 18, copper);
        if (i < coils - 1)
          animate(
            "spring_" + i,
            [turn, returns[i]],
            { y: reciprocate(travel * (1 - i / (coils - 1))) },
            200,
            4200,
            "inOutSine",
          );
      }
      animate("bounce", [rod, head], { y: reciprocate(travel) }, 200, 4200, "inOutSine");
    },
  ),
  preset(
    "BracketMountModule",
    9,
    "固定安装支架",
    "铸造加强筋、轴座、沉头安装孔和锁紧螺栓",
    { x: 260, y: 460 },
    (_, { add }) => {
      add("base", "mount", 0, -22, 160, 82, casting);
    },
  ),
  preset(
    "SectionBox",
    0,
    "线框剖面壳体",
    "铣边外壳、内凹安装面与四角紧固件",
    { x: 340, y: 180, width: 600, height: 360 },
    ({ width, height }, { add }) => {
      add("outer", "panel", 0, 0, Math.max(48, width), Math.max(48, height), casting);
    },
  ),
  preset(
    "GridMatrixModule",
    0,
    "精密参考网格",
    "带交叉标记的两级基准网格",
    { x: 160, y: 120, width: 960, height: 480 },
    ({ width, height }, { add }) => {
      add("grid", "grid", 0, 0, width, height, "#496577");
    },
  ),
  preset(
    "CalloutModule",
    3,
    "工程标注模组",
    "引出线、定位圆点与可编辑文字",
    { x: 760, y: 240, text: "Ø160 mm" },
    ({ text }, { add, disc, label }) => {
      add("line", "leader", 0, -30, 96, 32, ink);
      disc("dot", "led", 0, 0, 5, "#69cbde");
      label("label", text, 100, -36, 220);
    },
  ),
  preset(
    "StatusBadgeModule",
    3,
    "状态指示灯牌",
    "金属面板、带透镜的呼吸指示灯与工况文字",
    { x: 64, y: 64, text: "SYSTEM ONLINE" },
    ({ text }, { add, disc, label, animate }) => {
      add("plate", "badge", 0, 0, 224, 34, "#314c5b");
      const led = disc("light", "led", 26, 17, 8, "#42e6a8");
      label("label", text, 44, 11, 165, 12);
      animate(
        "pulse",
        [led],
        {
          opacity: {
            from: 1,
            to: 1,
            keyframes: [
              { at: 25, value: 0.55 },
              { at: 50, value: 1 },
              { at: 75, value: 0.55 },
            ],
          },
        },
        0,
        4400,
        "inOutSine",
      );
    },
  ),
  preset(
    "ProgressBarModule",
    3,
    "动态参数进度条",
    "分段刻度按负载百分比依次点亮",
    { x: 64, y: 110, label: "LOAD 78%" },
    ({ label: text }, { add, label, animate }) => {
      const amount = Math.min(
        100,
        Math.max(0, Number(String(text).match(/(-?[\d.]+)\s*%/)?.[1] ?? 78)),
      );
      add("track", "badge", 0, 0, 224, 48, "#2b424f");
      label("txt", text, 18, 7, 188, 11);
      const active = [];
      for (let i = 0; i < 25; i++) {
        const lit = i < Math.round(amount / 4);
        const part = add(
          "segment_" + i,
          "segment",
          18 + i * 7.6,
          24,
          6,
          14,
          lit ? (i >= 21 ? "#efa960" : "#48c5cf") : "#1c303b",
        );
        if (lit) active.push(part);
      }
      if (active.length)
        animate("grow", active, { opacity: { from: 0.1, to: 1 } }, 100, 180, "outCubic", {
          step: 48,
          from: "first",
        });
    },
  ),
  preset(
    "DimensionLineModule",
    3,
    "工程尺寸标注线",
    "尺寸界线、双向箭头和可编辑的尺寸值",
    { x: 480, y: 580, width: 320, text: "320.0 mm" },
    ({ width, text }, { add, label }) => {
      const w = Math.max(30, width);
      add("line", "dimension", 0, -14, w, 28, ink);
      label("txt", text, w / 2 - 32, -21, 130, 12, ink);
    },
  ),
];

function instantiateCustomModule(mod, params = {}, prefix = "custom") {
  const ox = Number(params.x ?? 0);
  const oy = Number(params.y ?? 0);
  const idMap = new Map();

  const layers = (mod.layers || []).map((l, idx) => {
    const newId = `${prefix}_${l.id || idx}`;
    idMap.set(l.id, newId);
    return {
      ...l,
      id: newId,
      group: prefix,
      x: Number(l.x ?? 0) + ox,
      y: Number(l.y ?? 0) + oy,
    };
  });

  const animations = (mod.animations || []).map((a, idx) => ({
    ...a,
    id: `${prefix}_${a.id || idx}`,
    targets: (a.targets || []).map((t) => idMap.get(t) || `${prefix}_${t}`),
  }));

  return { layers, animations };
}

export function moduleDepth(type) {
  const backdrops = ["BlueprintFrame", "SectionBox", "GridMatrixModule"];
  const index = backdrops.indexOf(type);
  return index < 0 ? backdrops.length : index;
}

export function composeModulesDoc(placements = [], customModules = [], options = {}) {
  const allLayers = [];
  const allAnimations = [];

  // Background components must remain behind the working parts, regardless of insertion order.

  const ordered = placements
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      return moduleDepth(a.item.type) - moduleDepth(b.item.type);
    });
  ordered.forEach(({ item, index }) => {
    const prefix = `m${index}`;
    const preset = PRESET_MODULES.find((m) => m.type === item.type);
    if (preset) {
      const built = preset.build(item.params || {}, prefix);
      allLayers.push(...built.layers);
      allAnimations.push(...built.animations);
      return;
    }
    const custom = customModules.find((m) => m.type === item.type);
    if (!custom) throw new Error("找不到模组：" + item.type);
    const built = instantiateCustomModule(
      custom,
      item.params || custom.defaultParams || {},
      prefix,
    );
    allLayers.push(...built.layers);
    allAnimations.push(...built.animations);
  });

  const doc = {
    canvas: { width: 1280, height: 720, fps: 30, background: "#0b1420" },
    duration: Number(options.duration || 4800),
    layers: allLayers,
    animations: allAnimations,
  };
  normalize(doc);
  return doc;
}
