// Only flat, solid shapes. All placement and motion are ordinary layer properties.
const ink = "#0b1825",
  edge = "#415766",
  steel = "#98b0bf",
  light = "#dceaf0",
  gold = "#f4ad58",
  aqua = "#52d4c1";

export function radialCopies(source, prefix, count, radius) {
  if (!Number.isInteger(count) || count < 2 || count > 64 || !Number.isFinite(radius) || radius < 1)
    throw new Error("阵列数量须为 2–64 的整数，半径至少为 1");
  return Array.from({ length: count }, (_, i) => ({
    ...source,
    id: prefix + "_" + (i + 1),
    group: prefix,
    x: source.x + radius,
    phase: (i * 360) / count,
    pivotX: source.width / 2 - radius,
    pivotY: source.height / 2,
  }));
}

function tools({ add, disc, animate, layers }) {
  const plate = (id, x, y, w, h, c) => add(id, undefined, x, y, w, h, c);
  const dot = (id, r, c, x = 0, y = 0) => disc(id, undefined, x, y, r, c);
  function ring(id, n, r, w, h, c, round = false) {
    const seed = round ? dot(id, w / 2, c) : plate(id, -w / 2, -h / 2, w, h, c);
    const copies = radialCopies(seed, seed.id, n, r);
    layers.pop();
    for (const l of copies) {
      l.group = seed.group;
      layers.push(l);
    }
    return copies;
  }
  const spin = (items, angle) =>
    animate("spin", items, { rotate: { from: 0, to: angle } }, 0, 4800);
  return { plate, dot, ring, spin };
}

export function primitiveKits(preset) {
  return [
    preset(
      "BasicGear",
      7,
      "齿轮 · 环形阵列",
      "圆盘叠层，矩形排成轮齿，所有零件共用转轴",
      { x: 640, y: 360, radius: 135, angle: 360 },
      ({ radius, angle }, ctx) => {
        const { dot, ring, spin } = tools(ctx),
          r = Math.max(36, radius);
        ring("齿", 16, r * 0.89, r * 0.22, r * 0.17, steel);
        dot("轮缘", r * 0.858, light);
        dot("轮盘", r * 0.83, steel);
        dot("凹槽", r * 0.688, edge);
        dot("内圈", r * 0.65, ink);
        ring("轮辐", 6, 0.445 * r, 0.5 * r, 0.135 * r, steel);
        ring("铆钉", 12, 0.752 * r, 0.061 * r, 0, edge, true);
        dot("轮毂", 0.305 * r, gold);
        dot("轴套", 0.239 * r, edge);
        dot("轴孔", 0.14 * r, ink);
        spin(ctx.layers, angle);
      },
    ),
    preset(
      "BasicFan",
      7,
      "涡轮 · 双层叶片",
      "两组错相矩形围绕轮毂加速转动，外壳保持固定",
      { x: 640, y: 360, radius: 135, angle: 1080 },
      ({ radius, angle }, ctx) => {
        const { dot, ring } = tools(ctx),
          r = Math.max(36, radius);
        dot("外壳", r, steel);
        dot("压圈", 0.97 * r, edge);
        dot("内缘", 0.86 * r, light);
        dot("风道", 0.83 * r, ink);
        ring("螺栓", 12, 0.92 * r, 0.055 * r, 0, light, true);
        const blades = ring("叶根", 12, 0.385 * r, 0.4 * r, 0.124 * r, edge);
        const tips = ring("叶尖", 12, 0.642 * r, 0.315 * r, 0.185 * r, aqua);
        tips.forEach((l) => (l.phase += 9));
        dot("轮毂", 0.25 * r, light);
        dot("轴套", 0.203 * r, edge);
        dot("中心", 0.115 * r, steel);
        ctx.animate(
          "spin",
          [...blades, ...tips],
          {
            rotate: {
              from: 0,
              to: angle,
              keyframes: [
                { at: 25, value: angle / 7, ease: "inQuad" },
                { at: 75, value: (angle * 6) / 7, ease: "linear" },
              ],
            },
          },
          0,
          4800,
          "outQuad",
        );
      },
    ),
    preset(
      "BasicPiston",
      7,
      "活塞 · 同步往复",
      "矩形拼出缸体和推杆，圆形叠出铰接孔，共用位移轨道",
      { x: 640, y: 360, stroke: 100 },
      ({ stroke }, ctx) => {
        const { plate, dot } = tools(ctx),
          d = Math.max(0, Math.min(130, stroke));
        plate("缸套", -162, -55, 214, 110, steel);
        plate("上沿", -162, -54, 214, 5, light);
        plate("下沿", -162, 45, 214, 10, edge);
        plate("腔体", -146, -37, 194, 74, ink);
        const moving = [
          plate("推杆", -105, -11, 185, 22, steel),
          plate("高光", -105, -9, 185, 5, light),
          plate("活塞", -140, -36, 38, 72, gold),
          plate("密封环", -132, -36, 6, 72, edge),
          dot("耳环", 24, gold, 92),
          dot("销孔", 12, ink, 92),
        ];
        plate("导套", 31, -60, 24, 120, edge);
        plate("端盖", 36, -60, 5, 120, light);
        for (const y of [-46, 46]) dot("螺丝" + y, 5, ink, -152, y);
        ctx.animate(
          "stroke",
          moving,
          {
            x: {
              from: 0,
              to: 0,
              keyframes: [
                { at: 25, value: d },
                { at: 50, value: 0 },
                { at: 75, value: d },
              ],
            },
          },
          0,
          4800,
          "inOutSine",
        );
      },
    ),
    preset(
      "BasicDial",
      7,
      "仪表 · 指针摆动",
      "同心圆、矩形刻度和文字表盘，偏心旋转指针",
      { x: 640, y: 360 },
      (_, ctx) => {
        const { dot, plate, ring } = tools(ctx);
        dot("表圈", 118, steel);
        dot("衬圈", 112, edge);
        dot("表盘", 103, ink);
        ring("刻度", 32, 92, 12, 3, steel).forEach((l, i) => {
          if (i % 4 === 0) l.fill = aqua;
        });
        ctx.label("单位", "RPM", -17, 41, 52, 15, light);
        const hand = plate("表针", -14, -3, 99, 6, gold);
        hand.pivotX = 14;
        dot("轴帽", 13, light);
        dot("轴心", 7, edge);
        ctx.animate(
          "read",
          [hand],
          {
            rotate: {
              from: 150,
              to: 150,
              keyframes: [
                { at: 30, value: 315 },
                { at: 55, value: 284 },
                { at: 75, value: 360 },
              ],
            },
          },
          0,
          4800,
          "inOutSine",
        );
      },
    ),
  ];
}

export function primitiveBench(compose) {
  const doc = compose([
    { type: "BasicGear", params: { x: 220, y: 345 } },
    { type: "BasicFan", params: { x: 612, y: 345 } },
    { type: "BasicPiston", params: { x: 996, y: 344, stroke: 88 } },
  ]);
  function text(id, value, x, y, size, color = light) {
    doc.layers.push({
      id,
      type: "text",
      text: value,
      x,
      y,
      width: Math.min(550, 1280 - x),
      height: size * 1.3,
      fontSize: size,
      color,
    });
  }
  function line(id, x, y, width, height, fill = edge) {
    doc.layers.push({ id, type: "rect", x, y, width, height, fill });
  }
  text("标题", "三种基础图形的机械实验", 68, 64, 35);
  text("副标题", "MOTION LAB    /    01        +        SHAPE STUDIES", 71, 117, 14, aqua);
  text("索引", "CIRCLE     +     RECTANGLE     +     TEXT", 892, 84, 15, steel);
  line("分隔", 68, 160, 1144, 2);
  for (const [i, title] of [
    "齿轮  /  共轴旋转",
    "涡轮  /  分段加速",
    "活塞  /  直线往复",
  ].entries()) {
    const x = 70 + 390 * i;
    line("色标" + i, x, 540, 42, 4, [gold, aqua, steel][i]);
    text("名称" + i, "0" + (i + 1) + "     " + title, x, 566, 22);
    text(
      "方法" + i,
      ["16 齿矩形阵列  +  同心圆", "两圈叶片错开 9°  +  固定外壳", "推杆、密封环与耳环共用位移"][i],
      x,
      608,
      16,
      steel,
    );
  }
  return doc;
}
