// Every track returns to its starting pose. Head layers share the same neck pivot.
function scene(i) {
  const nap = i === 2,
    pet = i === 3;
  const layers = [],
    animations = [];
  const duration = [2800, 2600, 3600, 3000][i];
  function add(id, key, x, y, width, height, pivotX = width / 2, pivotY = height / 2) {
    layers.push({
      id,
      type: "rect",
      part: "tabby-" + key,
      fill: "#ba8967",
      x,
      y,
      width,
      height,
      pivotX,
      pivotY,
    });
    return id;
  }
  function move(id, targets, props) {
    animations.push({ id, targets, start: 0, duration, ease: "inOutSine", props });
  }
  const loop = (from, ...stops) => ({
    from,
    to: from,
    keyframes: stops.map(([at, value]) => ({ at, value })),
  });
  add("窗边书桌", nap ? "evening" : "room", 0, 0, 800, 800);
  if (nap) {
    add("蜷起身体", "curl", 40, 146, 700, 570, 360, 530);
    move("睡梦呼吸", ["蜷起身体"], { scale: loop(1, [45, 1.028], [86, 1]) });
  } else {
    add("环纹尾巴", "tail", 12, 456, 300, 210, 264, 62);
    move("尾尖轻摆", ["环纹尾巴"], { rotate: loop(0, [26, 12], [55, -4], [78, 7]) });
    add("胸口与前爪", pet ? "stand" : "body", pet ? 33 : 82, pet ? 269 : 303, 600, 400, 300, 355);
    move("呼吸", ["胸口与前爪"], { scale: loop(1, [45, 1.027], [93, 1]) });
  }
  if (pet) {
    add("抚摸的手", "hand", 514, 223, 380, 260, 315, 168);
    move("轻挠脸颊", ["抚摸的手"], {
      x: loop(0, [24, -24], [70, -23]),
      y: loop(0, [24, -20], [39, 9], [53, -18], [68, 10], [83, -13]),
      rotate: loop(0, [30, 5], [48, -3], [63, 5]),
    });
  }
  const [x, y, s] = [
    [135, 72, 1.12],
    [102, 46, 1.22],
    [118, 164, 0.85],
    [82, 63, 1.05],
  ][i];
  const head = ["face", "eyes", "squint", "doze"].map((key, n) =>
    add(["虎斑与胡须", "睁眼", "半眯", "闭眼"][n], key, x, y, s * 500, s * 440, s * 250, s * 350),
  );
  for (const l of layers.slice(-4)) l.group = "猫头";
  const nod = [
    {
      y: loop(0, [12, 4], [30, -31], [62, -25], [84, 3]),
      rotate: loop(0, [28, -10], [52, -9], [72, 5]),
      x: loop(0, [29, -15], [58, -12], [80, 4]),
    },
    { y: loop(0, [21, -4], [42, 20], [59, 18], [85, -4]), rotate: loop(0, [40, 4], [70, -2]) },
    { y: loop(0, [42, -8], [85, 1]), rotate: loop(-31, [36, -39], [76, -35]) },
    {
      x: loop(0, [27, 44], [49, 37], [65, 49], [86, 18]),
      rotate: loop(-3, [26, 13], [45, 9], [65, 16], [82, 9]),
      y: loop(0, [26, 16], [42, 29], [56, 9], [71, 26]),
    },
  ];
  move("头部动作", head, nod[i]);
  // Exposure sheets use one shared set of times to keep the eyelids complementary.
  const poses = [
    [
      [0, 0],
      [61, 0],
      [64, 1],
      [66, 2],
      [68, 1],
      [71, 0],
    ],
    [
      [0, 0],
      [25, 0],
      [28, 1],
      [35, 1],
      [38, 2],
      [56, 2],
      [59, 1],
      [67, 1],
      [70, 0],
    ],
    [
      [0, 1],
      [13, 1],
      [16, 2],
      [92, 2],
      [95, 1],
    ],
    [
      [0, 0],
      [13, 0],
      [15, 1],
      [19, 1],
      [21, 2],
      [78, 2],
      [80, 1],
      [85, 1],
      [87, 0],
    ],
  ][i];
  head
    .slice(1)
    .forEach((target, n) =>
      move(target + "时机", [target], {
        opacity: loop(
          Number(poses[0][1] === n),
          ...poses.slice(1).map(([at, state]) => [at, Number(n === state)]),
        ),
      }),
    );
  if (nap) {
    add("抱脸前爪", "mitten", 293, 376, 222, 133, 192, 59);
    move("爪子遮脸", ["抱脸前爪"], {
      rotate: loop(9, [26, 39], [53, 33], [72, 37]),
      x: loop(0, [32, -18], [64, -12]),
    });
    add("卷尾", "tail", 187, 485, 335, 211, 285, 62);
    move("尾巴抽动", ["卷尾"], { rotate: loop(0, [59, 0], [65, 7], [72, -2], [84, 0]) });
  }
  const glints = [
    [
      [104, 266],
      [643, 163],
    ],
    [
      [128, 436],
      [670, 406],
    ],
    [
      [474, 213],
      [540, 154],
    ],
    [
      [546, 153],
      [615, 83],
    ],
  ][i];
  glints.forEach(([x, y], n) => {
    const size = pet ? 74 : nap ? 34 : 52;
    const id = add("点缀" + (n + 1), pet ? "heart" : "spark", x, y, size, size);
    const t = 12 + n * 13;
    move("浮起" + n, [id], {
      opacity: loop(0, [t, 0], [t + 10, 1], [t + 39, 1], [t + 54, 0]),
      scale: loop(0.35, [t, 0.35], [t + 14, 1.12], [t + 25, 0.9], [t + 40, 1]),
      y: loop(0, [t, 0], [t + 54, -53]),
      rotate: loop(-10, [t + 32, 12]),
    });
  });
  return {
    canvas: { width: 800, height: 800, background: "#fae3be", fps: 30 },
    duration,
    layers,
    animations,
  };
}
export const tabbyTemplates = [
  ["look", "抬头听声", "耳朵竖起，歪头看向窗边。"],
  ["blink", "慢慢眨眼", "轻轻低头，闭上眼再慢慢睁开。"],
  ["nap", "抱爪打盹", "侧卧蜷身，抬前爪遮脸，尾尖轻摆。"],
  ["nuzzle", "蹭蹭手心", "侧脸贴近手掌，闭眼享受轻抚。"],
].map(([key, title, description], i) => ({
  id: "tabby-" + key,
  name: "虎斑猫 · " + title,
  englishName: "Tabby " + key,
  category: "动物短动画",
  accent: "#ffbd90",
  description,
  modules: ["角色分层", "无缝循环"],
  defaultLayer: "虎斑与胡须",
  doc: scene(i),
}));
