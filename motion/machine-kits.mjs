// A slider-crank viewed from the side. Both ends of the rod follow the
// same crank angle, so the wrist pin stays inside the piston through a cycle.
function crankMotion(phase) {
  const length = 170,
    radius = 40;
  const samples = Array.from({ length: 97 }, (_, i) => {
    const angle = (phase * Math.PI) / 180 + (i * Math.PI) / 24;
    const x = radius * Math.sin(angle),
      y = -radius * Math.cos(angle);
    const piston = y + length - Math.sqrt(length ** 2 - x ** 2);
    return {
      piston,
      x: x / 2,
      y: (piston + y) / 2,
      rotate: (-Math.asin(x / length) * 180) / Math.PI,
    };
  });
  return Object.fromEntries(
    ["piston", "x", "y", "rotate"].map((k) => [
      k,
      {
        from: samples[0][k],
        to: samples.at(-1)[k],
        keyframes: samples
          .slice(1, -1)
          .map((s, i) => ({ at: ((i + 1) * 100) / 96, value: +s[k].toFixed(5) })),
      },
    ]),
  );
}

function wheel(motor) {
  return ({ radius, angle }, { disc, animate }) => {
    const r = Math.max(20, radius);
    const tire = disc(
      "tyre",
      motor ? "motorWheel" : "roadWheel",
      0,
      0,
      r,
      motor ? "#c56840" : "#54bdbc",
    );
    const brake = disc("disc", "brakeDisc", 0, 0, r * (motor ? 0.45 : 0.235));
    disc("hub", "shaft", 0, 0, r * 0.11);
    animate(
      "rolling",
      [tire, brake],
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
      1760,
      2920,
      "outQuad",
    );
  };
}

export function machineKits(preset) {
  return [
    preset(
      "LinkBar",
      9,
      "双孔连接杆",
      "可调整孔距的连杆，两个轴孔可分别定位",
      { x: 490, y: 360, width: 300 },
      ({ width }, { add, disc }) => {
        const span = Math.max(48, width);
        add("bar", "chrome", 0, -13, span, 26);
        for (const x of [0, span]) disc(x ? "end" : "start", "shaft", x, 0, 23);
      },
    ),
    preset(
      "EngineBlock",
      6,
      "四缸缸体",
      "缸盖、主轴和底部油底壳",
      { x: 539, y: 484 },
      (_, { add }) => {
        add("sump", "driveCase", -259, 36, 518, 43, "#334856");
        add("cap", "badge", -265, -350, 530, 38, "#44596a");
        add("shaft", "chrome", -271, -12, 542, 24);
        for (const i of [-2, -1, 0, 1, 2]) add("journal" + i, "collar", i * 132 - 13, -19, 26, 38);
      },
    ),
    preset(
      "RoadWheel",
      4,
      "公路车轮组",
      "细胎、交叉辐条和通风碟盘",
      { x: 365, y: 419, radius: 135, angle: 1080 },
      wheel(false),
    ),
    preset(
      "MotorWheel",
      4,
      "摩托车轮组",
      "宽胎、铸造轮辐与打孔刹车盘",
      { x: 345, y: 435, radius: 125, angle: 1080 },
      wheel(true),
    ),
    preset(
      "RoadFrame",
      4,
      "公路车架",
      "前叉与双三角车架、坐垫和弯把",
      { x: 365, y: 419 },
      (_, { add }) => {
        add("frame", "bikeFrame", -12, -231, 572, 252, "#35bcb9");
        add("seat", "bikeSeat", 61, -289, 130, 104, "#2c878b");
        add("handle", "dropBar", 357, -277, 138, 118, "#233e4b");
      },
    ),
    preset(
      "ChainDrive",
      4,
      "链条与曲柄",
      "后飞轮、链条、牙盘与脚踏",
      { x: 365, y: 419 },
      (_, { add, disc, animate }) => {
        const gear = disc("chainring", "wheel24", 203, 7, 43);
        add("chain", "chain", -23, -40, 280, 97);
        const crank = add("crank", "crankArm", 191, -47, 24, 108);
        animate(
          "drive",
          [gear, crank],
          {
            rotate: {
              from: 0,
              to: 540,
              keyframes: [
                { at: 20, value: 67.5, ease: "inQuad" },
                { at: 80, value: 472.5, ease: "linear" },
              ],
            },
          },
          1760,
          2920,
          "outQuad",
        );
      },
    ),
    preset(
      "MotorChassis",
      4,
      "街车车架",
      "编织车架、油箱、尾座与前叉",
      { x: 345, y: 435 },
      (_, { add, animate }) => {
        const frame = add("frame", "motorFrame", -9, -255, 610, 274, "#e14830");
        const fork = add("fork", "motorFork", 404, -270, 222, 290, "#e7a64b");
        animate("settle", [frame, fork], { opacity: { from: 0.4, to: 1 } }, 250, 680, "outCubic");
      },
    ),
    preset(
      "MotorEngine",
      4,
      "摩托动力总成",
      "风冷散热片、离合器与排气管",
      { x: 345, y: 435 },
      (_, { add, disc, animate }) => {
        add("power", "motorPower", 4, -136, 394, 200, "#596774");
        const clutch = disc("clutch", "wheel16", 264, -12, 45, "#af7442");
        disc("cover", "shaft", 264, -12, 20);
        animate("clutch", [clutch], { rotate: { from: 0, to: 720 } }, 1760, 2920, "inOutSine");
      },
    ),
    preset(
      "Fuselage",
      5,
      "机身与尾翼",
      "金属蒙皮、舷窗、驾驶舱与尾翼",
      { x: 640, y: 72 },
      (_, { add }) => {
        add("tail", "tailplane", -160, 438, 320, 112);
        add("body", "airframe", -52, 0, 104, 568, "#bacee0");
      },
    ),
    preset(
      "WingSet",
      5,
      "后掠翼组",
      "双侧机翼、活动襟翼和航行灯",
      { x: 640, y: 232 },
      (_, { add, disc, animate }) => {
        for (const side of [-1, 1]) {
          const left = side < 0;
          const wing = add(
            left ? "left" : "right",
            left ? "wingL" : "wingR",
            left ? -432 : 32,
            0,
            400,
            240,
            "#829eb2",
          );
          const flap = add("flap" + side, "chrome", left ? -239 : 45, 138, 194, 14);
          flap.phase = side * 10;
          const light = disc(
            "lamp" + side,
            "led",
            side * 426,
            166,
            6,
            left ? "#ff5437" : "#3fedac",
          );
          animate(
            "dock" + side,
            [wing, light],
            { x: { from: side * 54, to: 0 }, opacity: { from: 0.3, to: 1 } },
            200,
            860,
            "outCubic",
          );
          animate(
            "flap" + side,
            [flap],
            {
              y: {
                from: 0,
                to: 0,
                keyframes: [
                  { at: 45, value: 10 },
                  { at: 70, value: 10 },
                ],
              },
            },
            2100,
            2100,
            "inOutSine",
          );
          animate(
            "pulse" + side,
            [light],
            {
              opacity: {
                from: 1,
                to: 1,
                keyframes: [
                  { at: 25, value: 0.15 },
                  { at: 50, value: 1 },
                  { at: 75, value: 0.15 },
                ],
              },
            },
            1200,
            3700,
            "inOutSine",
          );
        }
      },
    ),
    preset(
      "CrankCylinder",
      6,
      "曲柄活塞总成",
      "曲轴、连杆、活塞、气门和按相位点火的火花塞",
      { x: 640, y: 484, phase: 0, ignition: 0 },
      ({ phase, ignition }, { add, disc, animate }) => {
        const { piston, ...rodMotion } = crankMotion(phase);
        add("liner", "barrel", -56, -283, 112, 245, "#465665");
        const counterweight = disc("counterweight", "counterweight", 0, 0, 56);
        const rod = add("rod", "crankArm", -22, -191, 44, 212);
        const head = add("piston", "pistonHead", -45, -213, 90, 72);
        const intake = add("intake", "gate", -40, -324, 22, 55, "#4dbcdd");
        const exhaust = add("exhaust", "gate", 18, -324, 22, 55, "#ec7948");
        add("plug", "plug", -12, -333, 24, 66);
        const fire = add("ignition", "flame", -44, -278, 88, 52);
        animate("crank", [counterweight], { rotate: { from: phase, to: phase + 720 } }, 1680, 2900);
        animate("rod", [rod], rodMotion, 1680, 2900);
        animate("stroke", [head], { y: piston }, 1680, 2900);
        const order = ((Math.round(ignition) % 4) + 4) % 4;
        const lift = { y: { from: 0, to: 0, keyframes: [{ at: 50, value: 13 }] } };
        animate("intake", [intake], lift, 1680 + ((order + 2) % 4) * 725, 725, "inOutSine");
        animate("exhaust", [exhaust], lift, 1680 + ((order + 1) % 4) * 725, 725, "inOutSine");
        animate(
          "spark",
          [fire],
          { opacity: { from: 0, to: 0, keyframes: [{ at: 24, value: 1 }] } },
          1680 + order * 725,
          560,
          "outCubic",
        );
      },
    ),
    preset(
      "TimingDrive",
      6,
      "正时带轮组",
      "曲轴和凸轮轴按两转比一转同步",
      { x: 922, y: 484 },
      (_, { add, disc, animate }) => {
        add("belt", "belt", -90, -420, 180, 470, "#243542");
        const cam = disc("cam", "wheel24", 0, -330, 80);
        const crank = disc("crank", "wheel16", 0, 0, 40, "#b57f49");
        disc("hub", "shaft", 0, -330, 26);
        disc("shaft", "shaft", 0, 0, 14);
        animate("camshaft", [cam], { rotate: { from: 0, to: 360 } }, 1680, 2900);
        animate("crankshaft", [crank], { rotate: { from: 0, to: 720 } }, 1680, 2900);
      },
    ),
    preset(
      "LiftLeg",
      8,
      "三级伸缩立柱",
      "钢制嵌套套筒、导向环及防滑底脚",
      { x: 350, y: 580, stroke: 92 },
      ({ stroke }, { add, animate }) => {
        const travel = Math.max(0, Math.min(110, stroke));
        const inner = add("inner", "sleeve", -16, -293, 32, 132);
        const middle = add("middle", "sleeve", -22, -238, 44, 140, "#637887");
        add("outer", "sleeve", -28, -170, 56, 155, "#394f60");
        add("foot", "deskFoot", -90, -26, 180, 28, "#304955");
        for (const [i, section] of [middle, inner].entries()) {
          const distance = (travel * (i + 1)) / 2;
          animate("lift" + i, [section], liftCurve(distance), 2220, 2300, "inOutCubic");
        }
      },
    ),
    preset(
      "Worktop",
      8,
      "电动工作台面",
      "木质桌板、同步传动轴、电机、控制器和显示屏",
      { x: 640, y: 230, stroke: 92 },
      ({ stroke }, { add, label, layers, animate }) => {
        add("desktop", "wood", -425, 0, 850, 43, "#bb8957");
        add("frame", "badge", -352, 42, 704, 26, "#223742");
        add("drive", "chrome", -290, 51, 580, 9);
        for (const side of [-1, 1]) add("joint" + side, "collar", side * 290 - 18, 40, 36, 32);
        add("motor", "driveCase", -68, 40, 136, 40, "#405663");
        add("controller", "badge", 283, 42, 90, 24, "#182932");
        label("panel", "▲   ▼   1   2", 301, 49, 68, 10, "#a6efdb");
        add("mast", "sleeve", -11, -51, 22, 55);
        add("monitor", "monitor", -87, -105, 174, 94, "#485767");
        animate(
          "lift",
          layers,
          liftCurve(Math.max(0, Math.min(110, stroke))),
          2220,
          2300,
          "inOutCubic",
        );
      },
    ),
  ];
}

function liftCurve(distance) {
  return {
    y: {
      from: 0,
      to: -distance * 0.45,
      keyframes: [
        { at: 42, value: -distance },
        { at: 64, value: -distance },
      ],
    },
  };
}
