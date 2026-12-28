import { faceLayer, expressions } from "./portrait-face.mjs";
export const bodies = [
  { name: "经典", width: 1, height: 1, pants: "#49456b" },
  { name: "男性", width: 1.1, height: 1, pants: "#304360" },
  { name: "女性", width: 0.93, height: 1, pants: "#683e64" },
  { name: "儿童", width: 0.88, height: 0.81, pants: "#4786ab" },
  { name: "老人", width: 1.03, height: 0.91, pants: "#534846" },
];
export const looks = [
  ["元气贴纸", "亮橙运动卫衣，握拳冲刺，身旁两颗四角星，明快赛璐璐上色", "#ff874b"],
  ["爆笑漫才", "笑到眯起眼，双手捧腹，眼角挂泪，夸张弹跳的动作线，粗黑墨线日常搞笑漫画", "#ffca47"],
  ["打工人", "眼神困倦，歪领带，端着一杯快洒出的咖啡，淡青色阴影，干净的都市条漫", "#63c8c2"],
  ["热血主角", "挑眉握拳，红色短披风向后飞扬，斜向速度线，强烈黑白分区和红色点缀", "#f45568"],
  ["软糖手办", "微笑挥手，薄荷色连帽衫，圆润软糖般的立体手办，柔和轮廓光，细腻哑光材质", "#99ce73"],
  ["复古波普", "惊讶挑眉，双手贴脸，洋红与湖蓝撞色，大颗粒半调网点和漫画爆炸符号", "#ba84ec"],
  ["校园学长", "藏蓝学院外套，白色翻领，红色领结，背着双肩书包", "#48679d"],
  ["白衣医生", "白大褂，蓝色内搭，胸前挂着听诊器，温和可靠", "#e9f5ff"],
  ["太空探险", "银白宇航服，胸前彩色控制面板，背着太空背包", "#becfe8"],
  ["功夫少年", "朱红色交领武术服，黑色腰带，抱拳行礼", "#e86541"],
  ["甜品师", "粉色衬衫和奶油色围裙，草莓胸章，手持打蛋器", "#ed95b0"],
  ["森林冒险", "橄榄色探险服，双口袋，斜挎皮包，棕色短靴", "#88a36f"],
  ["魔法学徒", "紫色魔法斗篷和金色月亮胸针，手持星星魔杖", "#7256ae"],
  ["篮球新星", "湖蓝色无袖球衣，白色滚边，抱着橙色篮球", "#41adce"],
  ["摇滚乐手", "黑色皮夹克，银色拉链和徽章，身背红色电吉他", "#51495e"],
  ["老师", "浅绿翻领上衣，怀抱一本橙色课本", "#84cdb5"],
  ["消防员", "橙红救援服，荧黄反光背带与银色腰带", "#ed5947"],
  ["摄影师", "沙色工装，胸前挂着蓝色镜头的照相机", "#d2ac78"],
  ["飞行员", "海军蓝制服，金色领带与飞翼胸章", "#405776"],
  ["咖啡师", "米色衬衫，咖啡色围裙和白色咖啡杯图案", "#e7d8bc"],
];
export function portraitPrompt({
  look,
  body = 0,
  head,
  ink,
  lines = 55,
  dots = 35,
  border,
  expression = 0,
  strength = 75,
  eyes = 0,
  nose = 0,
  brows = 0,
  mouth = 0,
}) {
  return `以参考照片中的主角为唯一人物，画一个有辨识度的真人大头漫画小人。保留脸型、发型发色、肤色、年龄感、眼镜等个人特征，五官神态像本人。
头部约占全身高度的 ${head}%，身体和四肢短小但结构清晰完整。采用${bodies[body].name}体型。${looks[look][1]}。
漫画化强度 ${ink}/100，${ink < 34 ? "保留真实肤质和柔和明暗，轻描边" : ink < 70 ? "简化肤色层次，清晰轮廓" : "突出表情，鲜明平涂色块"}。墨线强度 ${lines}/100，阴影网点浓度 ${dots}/100。${border ? "加白色外描边。" : "无贴纸白边。"}
五官调整（0 表示保留原貌）眼睛 ${eyes}，鼻子 ${nose}，嘴巴 ${mouth}，眉毛抬高 ${brows}。${expression ? "表情为" + expressions[expression] + "，强度" + strength + "%，优先于造型描述。" : ""}
单人全身居中，正方形透明背景，头顶和鞋底留空，适合放入漫画分镜。不要原照片背景、文字、气泡、水印、多余肢体或重复人物。`;
}

// Work on a softened copy so the gradient follows facial features instead of sensor noise.
export function comicInk(pixels, softened, width, amount, { look, lines, dots }) {
  if (!amount) return;
  const lum = new Uint8Array(pixels.length / 4);
  for (let i = 0, j = 0; i < lum.length; i++, j += 4)
    lum[i] = (softened[j] * 77 + softened[j + 1] * 150 + softened[j + 2] * 29) >> 8;
  const pop = look === 5;
  const steps = 255 / (12 - 8 * amount);
  for (let i = width + 1; i < lum.length - width - 1; i++) {
    const j = i * 4;
    if (!pixels[j + 3]) continue;
    const y = lum[i],
      edge = Math.abs(lum[i - 1] - lum[i + 1]) + Math.abs(lum[i - width] - lum[i + width]);
    const stroke = Math.min(1, (Math.max(0, (edge - 10) / 30) * lines) / 55) * amount;
    const flat = Math.round(y / steps) * steps;
    const dx = ((i % width) % 7) - 3,
      dy = (Math.floor(i / width) % 7) - 3;
    const dot = dx * dx + dy * dy < (pop ? 9 : 5) * (1 - y / 255) ? (pop ? 48 : 22) : 0;
    for (let c = 0; c < 3; c++) {
      const value = flat + (softened[j + c] - y) * 1.28 + 6 - (dot * dots) / 35;
      const color = pixels[j + c] * (1 - amount) + value * amount;
      pixels[j + c] = color * (1 - stroke) + [34, 26, 48][c] * stroke;
    }
  }
}

export function drawPortrait(
  canvas,
  image,
  options,
  full = false,
  faceData = null,
  capture = null,
) {
  const { look, head, ink, zoom, x, y, border, pose } = options;
  const ctx = canvas.getContext("2d");
  const side = canvas.width;
  ctx.clearRect(0, 0, side, side);
  const h = (440 * head) / 100,
    w = h * 0.97,
    cy = 36 + h / 2;
  const crop = document.createElement("canvas");
  crop.width = full ? side : Math.round((w * side) / 512);
  crop.height = full ? side : Math.round((h * side) / 512);
  const g = crop.getContext("2d", { willReadFrequently: true });
  const scale = full
    ? Math.min(side / image.width, side / image.height)
    : Math.max(crop.width / image.width, crop.height / image.height) * zoom;
  const iw = image.width * scale,
    ih = image.height * scale;
  if (!faceData || full)
    g.drawImage(
      image,
      (crop.width - iw) * (full ? 0.5 : x),
      (crop.height - ih) * (full ? 0.5 : y),
      iw,
      ih,
    );
  function process(g) {
    if (ink) {
      const raw = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
      g.filter = "blur(1.6px)";
      g.drawImage(g.canvas, 0, 0);
      const soft = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
      comicInk(raw.data, soft.data, g.canvas.width, ink / 100, options);
      g.putImageData(raw, 0, 0);
    }
  }
  const cut = faceData && !full ? faceLayer(faceData, options, process) : null;
  if (!cut) process(g);
  if (full) {
    ctx.drawImage(crop, 0, 0);
    return;
  }
  ctx.save();
  ctx.scale(side / 512, side / 512);
  ctx.lineJoin = ctx.lineCap = "round";
  const dark = "#302338",
    shirt = looks[look][2];
  function shape(d, color, weight = 6) {
    const path = new Path2D(d);
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.lineWidth = weight;
    ctx.strokeStyle = dark;
    ctx.stroke(path);
  }
  function spark(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    shape("M0 -26 Q3 -4 21 0 Q3 4 0 26 Q-3 4 -21 0 Q-3 -4 0 -26Z", "#ffdc54", 4);
    ctx.restore();
  }
  spark(236 - w / 2, cy - 28, 0.85);
  spark(277 + w / 2, cy + 12, 1);
  spark(258 + w / 2, cy + 52, 0.5);
  capture?.("星光");
  cut?.(ctx, false);
  if (cut) capture?.("后发");
  ctx.save();
  ctx.translate(256, 36 + h - 22);
  const body = bodies[options.body ?? 0];
  const factor = (462 - h) / 200,
    fx = factor * body.width,
    fy = factor * body.height;
  ctx.scale(fx, fy);
  if (look === 12 || look === 3)
    shape("M-41 18 L-106 160 Q0 119 106 160 L41 18Z", look === 12 ? "#433584" : "#cb214a");
  if ([6, 8, 11].includes(look))
    shape("M-76 93 L-76 11 Q0 -17 76 11 L76 93Z", look === 8 ? "#eff9ff" : "#8c583e");
  capture?.("背饰");

  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    shape("M0 91 L52 88 L56 168 L14 169 L0 124 Z", body.pants);
    shape("M11 159 Q32 152 55 155 Q84 162 76 184 L12 184 Z", "#fff8e8");
    shape("M10 178 L77 178 L76 190 L11 190Z", shirt, 4);
    capture?.(sign === 1 ? "右腿" : "左腿", 256 + sign * 29 * fx, 36 + h - 22 + fy * 100);
    ctx.translate(46, 42);
    ctx.rotate(pose === 2 ? -0.74 : pose === 1 && sign > 0 ? -0.68 : 0.33);
    shape("M55 -10 Q62 -32 74 -25 L76 -14 Q102 -17 96 7 Q93 28 56 19Z", "#ffdfba");
    shape("M-12 -21 Q15 -30 62 -18 L61 22 L-8 30Z", shirt);
    capture?.(sign === 1 ? "右臂" : "左臂", 256 + sign * 46 * fx, 36 + h - 22 + fy * 42);
    ctx.restore();
  }
  if (options.body === 2) {
    shape("M-50 77 L-78 135 Q0 155 78 135 L50 77Z", body.pants);
    shape("M-43 0 Q-69 25 -49 66 L-61 104 Q0 122 61 104 L49 66 Q69 25 43 0Z", shirt);
  } else if (options.body === 3) {
    shape("M-54 0 Q-91 50 -62 103 Q0 128 62 103 Q91 50 54 0Z", shirt);
    shape("M-55 111 Q0 130 55 111", "transparent", 4);
  } else if (options.body === 4) {
    shape("M-52 4 Q-83 24 -64 108 Q0 127 64 108 Q83 24 52 4Z", shirt);
    shape("M-57 24 L0 79 L57 24 L53 108 H-53Z", body.pants, 4);
  } else if (options.body === 1) {
    shape("M-49 0 Q-84 18 -60 104 Q0 115 60 104 Q84 18 49 0Z", shirt);
  } else shape("M-46 0 Q-70 32 -61 104 Q0 122 61 104 Q70 32 46 0Z", shirt);
  shape("M-60 92 Q0 104 60 92 L61 106 Q0 122 -61 106Z", "#ffffff88", 4);
  if (cut) shape("M-35 -9 Q-40 50 0 49 Q40 50 35 -9Z", "#ffc594", 5);
  if (look === 1) {
    shape("M-31 53 Q-5 66 31 53 Q27 99 0 99 Q-28 99 -31 53Z", "#593040", 4);
    shape("M-20 86 Q0 66 20 86 Q0 105 -20 86Z", "#fb7777", 3);
  } else if (look === 4) {
    shape("M0 92 C-70 51 -21 31 0 56 C21 31 70 51 0 92Z", "#fd8791", 4);
  } else if (look === 5) {
    shape("M4 27 L-36 70 L-9 70 L-18 99 L32 53 L7 53 L23 27Z", "#ffed59", 4);
  } else if (look === 6) {
    shape("M-51 20 L0 47 L51 20 L29 76 L0 51 L-29 76Z", "#fffcf4", 4);
    shape("M-27 41 L0 48 L27 41 L27 66 L0 55 L-27 66Z", "#ee5360", 4);
  } else if (look === 7) {
    shape("M-8 21 L0 99 L16 21Z", "#75c6f3", 3);
    shape("M-45 30 Q-51 80 -24 80 Q-2 80 -11 34", "transparent", 5);
    shape("M24 53 h10 v10 h10 v10 h-10 v10 h-10 v-10 h-10 v-10 h10Z", "#f05765", 2);
  } else if (look === 8) {
    shape("M-43 38 H43 V87 H-43Z", "#fafafa", 4);
    shape("M-32 50 H7 V72 H-32Z", "#56dddf", 4);
    shape("M17 50 H32 V72 H17Z", "#f45154", 3);
  } else if (look === 9) {
    shape("M-46 25 L17 79 L44 68 L-33 15Z", "#f6c750", 4);
    shape("M48 23 L-34 95 L-50 81 L37 13Z", "#ffdfa3", 4);
    shape("M-62 82 H62 V102 H-62Z", "#453444");
  } else if (look === 10) {
    shape("M-41 22 L-18 50 H18 L41 22 L52 101 H-52Z", "#fff0d2", 4);
    shape("M0 62 Q36 47 0 91 Q-36 47 0 62Z", "#fa576e", 3);
  } else if (look === 11) {
    shape("M-42 44 H-8 V75 H-42Z M8 44 H42 V75 H8Z", "#bcce89", 4);
    shape("M41 12 L-56 89 L-47 105 L53 24Z", "#9d613c", 4);
  } else if (look === 12) {
    shape("M15 40 A25 25 0 1 0 25 74 Q-10 80 15 40Z", "#ffda63", 4);
    shape("M116 19 L149 -61", "transparent", 9);
    spark(149, -61, 1);
  } else if (look === 13) {
    shape("M-42 17 Q0 87 42 17 Q0 109 -42 17Z", "#fff", 3);
    shape(
      "M-27 80 a36 36 0 1 0 72 0 a36 36 0 1 0 -72 0 M9 44 V116 M-27 80 H45 M-13 52 Q10 80 -13 108",
      "#f58b35",
      4,
    );
  } else if (look === 14) {
    shape("M-44 18 L0 92 L39 11 L0 42Z", "#eee", 4);
    shape(
      "M-46 62 Q-16 43 -5 75 L63 14 L74 28 L7 88 Q11 120 -32 118 Q-68 110 -46 62Z",
      "#ff5257",
      4,
    );
  } else if (look === 15) {
    shape("M-41 26 L0 49 L41 26 L24 71 L0 53 L-24 71Z", "#fff7f0", 4);
    shape("M-40 64 L-4 74 L35 55 L46 95 L2 110 L-40 100Z", "#faaf64", 4);
    shape("M-3 75 L2 109", "transparent", 3);
  } else if (look === 16) {
    shape("M-51 30 L-27 31 L-20 88 L20 88 L27 31 L51 30 L48 95 L-48 95Z", "#f7e655", 4);
    shape("M-60 69 H60 V83 H-60Z", "#edf7ff", 3);
    shape("M-20 34 L0 52 L20 34 V63 H-20Z", "#405367", 3);
  } else if (look === 17) {
    shape("M-40 22 L2 78 L37 21", "transparent", 5);
    shape("M-39 56 H-20 L-15 47 H13 L19 56 H39 V100 H-39Z", "#494760", 4);
    shape("M-19 77 A19 19 0 1 0 19 77 A19 19 0 1 0 -19 77", "#94e1ed", 4);
    shape("M-7 70 L0 65", "transparent", 4);
    shape("M23 64 H31 V70 H23Z", "#fff", 2);
  } else if (look === 18) {
    shape("M-47 22 L0 79 L47 22Z", "#fffbec", 4);
    shape("M-12 36 H12 L8 47 L16 63 L0 78 L-16 63 L-8 47Z", "#f5b34b", 3);
    shape("M19 53 L51 47 L45 59 L23 62Z", "#ffda78", 3);
    shape("M-42 80 H-24 V90 H-42Z M24 80 H42 V90 H24Z", "#eac477", 3);
  } else if (look === 19) {
    shape("M-43 25 L-24 27 L-20 57 H20 L24 27 L43 25 L47 105 Q0 115 -47 105Z", "#765342", 4);
    shape("M-21 71 H13 V83 Q-4 104 -21 83Z M14 74 Q35 70 15 85", "#fff5dd", 3);
    shape("M-11 65 Q-22 60 -10 54 M1 65 Q-9 58 3 54", "transparent", 3);
  } else if (look === 2) shape("M-14 16 L14 16 L7 39 L15 76 L0 91 L-15 76 L-7 39Z", "#eb5960", 4);
  else spark(0, 59, 0.8);
  ctx.restore();
  capture?.("身体");
  if (cut) {
    cut(ctx, true);
    ctx.restore();
    return;
  }
  const face = new Path2D();
  face.ellipse(256, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
  if (border) {
    ctx.strokeStyle = "white";
    ctx.lineWidth = 6 + border * 2;
    ctx.stroke(face);
  }
  ctx.save();
  ctx.clip(face);
  ctx.fillStyle = "#fff1dc";
  ctx.fillRect(256 - w / 2, 36, w, h);
  ctx.drawImage(crop, 256 - w / 2, 36, w, h);
  ctx.restore();
  ctx.lineWidth = 3 + ink * 0.055;
  ctx.strokeStyle = dark;
  ctx.stroke(face);
  ctx.restore();
}
