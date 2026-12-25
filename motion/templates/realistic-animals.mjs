import { getRealisticSpecies } from "../realistic-art.mjs";

function loop(from, ...stops) {
  return {
    from,
    to: from,
    keyframes: stops.map(([at, value]) => ({ at, value })),
  };
}

function buildTemplateDoc(speciesId, behavior, background) {
  const sp = getRealisticSpecies(speciesId);
  const duration = 3600;
  const ox = 240;
  const oy = 40;
  const layers = sp.parts.map((p) => ({
    id: p.id,
    type: "rect",
    part: `real-${speciesId}-${p.key}`,
    fill: sp.palette[0],
    x: ox + p.x,
    y: oy + p.y,
    width: p.w,
    height: p.h,
    pivotX: p.px,
    pivotY: p.py,
    ...(p.group ? { group: p.group } : {}),
  }));

  const animations = [];
  const add = (id, targets, props, ease = "inOutSine") => {
    const existing = targets.filter((t) => layers.some((l) => l.id === t));
    if (existing.length) animations.push({ id, targets: existing, start: 0, duration, ease, props });
  };

  if (sp.archetype === "quadruped") {
    const headAll = sp.parts.filter((p) => p.group === "头部").map((p) => p.id);
    const headId = sp.parts.find((p) => p.key === "head")?.id;
    const bodyId = sp.parts.find((p) => p.key === "body")?.id;
    const tailId = sp.parts.find((p) => p.key === "tail")?.id;
    const frontLeg = sp.parts.find((p) => p.key === "frontLeg")?.id;
    const hindLeg = sp.parts.find((p) => p.key === "hindLeg")?.id;
    const earL = sp.parts.find((p) => p.key === "earL")?.id;
    const earR = sp.parts.find((p) => p.key === "earR")?.id;
    const eyelid = sp.parts.find((p) => p.isEyelid)?.id;

    if (behavior === "prowl") {
      add("躯干潜行起伏", [bodyId], {
        y: loop(0, [25, 7], [50, -3], [75, 7]),
        scale: loop(1, [45, 1.022], [85, 0.996]),
      });
      add("前肢迈步", [frontLeg], {
        rotate: loop(-10, [25, 14], [50, -8], [75, 14]),
        y: loop(0, [25, -8], [50, 2], [75, -8]),
      });
      add("后肢推进", [hindLeg], {
        rotate: loop(10, [25, -12], [50, 10], [75, -12]),
        y: loop(0, [25, 2], [50, -7], [75, 2]),
      });
      add("头部平衡位移", headAll, {
        y: loop(0, [25, 4], [50, -4], [75, 4]),
      });
      add("头部凝视微转", [headId, eyelid].filter(Boolean), {
        rotate: loop(-2, [35, 3], [72, -4]),
      });
      add("长尾平衡摆动", [tailId], {
        rotate: loop(-6, [28, 12], [58, -10], [84, 6]),
      });
    } else {
      add("胸腹呼吸", [bodyId], {
        scale: loop(1, [45, 1.024], [90, 1]),
        y: loop(0, [45, -3], [90, 0]),
      });
      add("头部起伏", headAll, {
        y: loop(0, [22, -6], [52, -4], [78, 2]),
      });
      add("警觉抬头环顾", [headId, eyelid].filter(Boolean), {
        rotate: loop(0, [22, -5], [52, -4], [78, 4]),
      });
      add("尾尖随动", [tailId], {
        rotate: loop(0, [30, 9], [65, -7]),
      });
    }
    if (earL) add("后耳微动", [earL], { rotate: loop(0, [18, -9], [26, 2], [68, -6], [76, 0]) });
    if (earR) add("前耳警觉", [earR], { rotate: loop(0, [20, 8], [28, -2], [70, 6], [78, 0]) });
    if (eyelid) {
      add("自然眨眼", [eyelid], {
        opacity: loop(0, [68, 0], [71, 1], [74, 1], [77, 0]),
      });
    }
  } else if (sp.archetype === "bird") {
    const byKey = (k) => sp.parts.find((p) => p.key === k)?.id;
    const wingFar = byKey("wingFar");
    const wingNear = byKey("wingNear");
    const tailId = byKey("tail");
    const bodyId = byKey("body");
    const headId = byKey("head");
    const eyelid = sp.parts.find((p) => p.isEyelid)?.id;
    if (wingFar) {
      add("远翼振翅", [wingFar], {
        rotate: loop(-18, [26, 22], [50, -18], [76, 22]),
        y: loop(0, [26, 12], [50, 0], [76, 12]),
      });
    }
    if (wingNear) {
      add("近翼主振", [wingNear], {
        rotate: loop(-14, [28, 26], [52, -14], [78, 26]),
        y: loop(0, [28, 16], [52, 0], [78, 16]),
      });
    }
    if (tailId) {
      add("尾羽稳流", [tailId], {
        rotate: loop(0, [25, -8], [50, 6], [75, -8]),
      });
    }
    if (bodyId) {
      add("躯干滑翔起伏", [bodyId], {
        y: loop(0, [26, -16], [50, 6], [76, -16]),
        rotate: loop(-2, [26, 3], [50, -3], [76, 3]),
      });
    }
    if (headId) {
      add("头部视野锁定", [headId], {
        y: loop(0, [26, -12], [50, 4], [76, -12]),
        rotate: loop(2, [40, -3], [75, 4]),
      });
    }
    if (eyelid) {
      add("瞬膜眨眼", [eyelid], {
        opacity: loop(0, [58, 0], [60, 1], [63, 0]),
      });
    }
  } else if (sp.archetype === "aquatic") {
    const byKey = (k) => sp.parts.find((p) => p.key === k)?.id;
    const tailId = byKey("tail");
    const bodyId = byKey("body");
    const dorsalId = byKey("dorsal");
    const headId = byKey("head");
    const pecL = byKey("pectoralL");
    const pecR = byKey("pectoralR");
    if (tailId) {
      add("尾鳍摆水推进", [tailId], {
        rotate: loop(-16, [25, 18], [50, -16], [75, 18]),
        y: loop(0, [25, -10], [50, 10], [75, -10]),
      });
    }
    add("鱼身波浪摆动", [bodyId, dorsalId].filter(Boolean), {
      rotate: loop(-4, [25, 5], [50, -4], [75, 5]),
      y: loop(0, [25, -8], [50, 8], [75, -8]),
    });
    if (headId) {
      add("头部前导游弋", [headId], {
        rotate: loop(3, [25, -4], [50, 3], [75, -4]),
        y: loop(0, [25, -5], [50, 5], [75, -5]),
      });
    }
    if (pecL) add("左胸鳍划水", [pecL], { rotate: loop(0, [30, -18], [60, 12]) });
    if (pecR) add("右胸鳍划水", [pecR], { rotate: loop(0, [30, 18], [60, -12]) });
  }

  return {
    canvas: { width: 1280, height: 720, fps: 30, background },
    duration,
    layers,
    animations,
  };
}

export const realisticAnimalTemplates = [
  {
    id: "real-leopard",
    name: "雪豹 · 高原潜行",
    englishName: "Snow Leopard Prowl",
    category: "写实动物",
    accent: "#9fb4a5",
    description: "玫瑰斑点、写实瞳孔高光与四肢长尾协调潜行，支持局部贴图与毛发笔刷二次绘制。",
    modules: ["关节骨骼", "次级尾摆", "自然眨眼"],
    defaultLayer: "头部",
    doc: buildTemplateDoc("leopard", "prowl", "#101822"),
  },
  {
    id: "real-eagle",
    name: "金雕 · 展翅翱翔",
    englishName: "Golden Eagle Soar",
    category: "写实动物",
    accent: "#e5b668",
    description: "多层飞羽渐变与左右翼错峰振翅，配合尾羽稳流与头部视野锁定。",
    modules: ["双翼错峰", "羽片分层", "滑翔起伏"],
    defaultLayer: "近侧翅膀",
    doc: buildTemplateDoc("eagle", "prowl", "#16212c"),
  },
  {
    id: "real-koi",
    name: "红白锦鲤 · 墨池游弋",
    englishName: "Kohaku Koi Swim",
    category: "写实动物",
    accent: "#e86442",
    description: "半透明鱼鳍与珍珠光感鱼身，尾鳍与胸鳍呈波浪相位差推进。",
    modules: ["波浪相位", "半透明鳍", "胸鳍划水"],
    defaultLayer: "鱼身鳞甲",
    doc: buildTemplateDoc("koi", "prowl", "#0c1b22"),
  },
  {
    id: "real-fox",
    name: "赤狐 · 林间警觉",
    englishName: "Red Fox Alert",
    category: "写实动物",
    accent: "#f28c45",
    description: "白尖蓬尾、黑袜四肢与双耳独立微动，刻画野生赤狐的警觉神态。",
    modules: ["双耳独立", "呼吸起伏", "琥珀眼神"],
    defaultLayer: "头部",
    doc: buildTemplateDoc("fox", "alert", "#191c18"),
  },
  {
    id: "real-tiger",
    name: "孟加拉虎 · 丛林巡游",
    englishName: "Bengal Tiger Prowl",
    category: "写实动物",
    accent: "#e88835",
    description: "烈焰琥珀虎纹、雪白颊鬃与沉稳四足交替潜行。",
    modules: ["四足迈步", "尾摆平衡", "自然眨眼"],
    defaultLayer: "虎首",
    doc: buildTemplateDoc("tiger", "prowl", "#1a1511"),
  },
  {
    id: "real-owl",
    name: "雪鸮 · 静夜振羽",
    englishName: "Snowy Owl Soar",
    category: "写实动物",
    accent: "#dbe2ec",
    description: "雪白墨纹飞羽双翼错峰振翅，配合金眸凝视与尾羽稳流。",
    modules: ["双翼错峰", "墨纹飞羽", "瞬膜眨眼"],
    defaultLayer: "面盘头部",
    doc: buildTemplateDoc("owl", "prowl", "#0f1724"),
  },
  {
    id: "real-horse",
    name: "骏马 · 疾驰奔腾",
    englishName: "Chestnut Horse Gallop",
    category: "写实动物",
    accent: "#c2693a",
    description: "枣红缎光肌肉、飞扬黑鬃与四肢大步幅节奏交替驰骋。",
    modules: ["四足疾驰", "长尾随风", "颈首昂扬"],
    defaultLayer: "颈鬃与马首",
    doc: buildTemplateDoc("horse", "prowl", "#1e1915"),
  },
  {
    id: "real-crane",
    name: "丹顶鹤 · 凌云展翅",
    englishName: "Red-crowned Crane Flight",
    category: "写实动物",
    accent: "#d63b2f",
    description: "朱红顶冠、素白墨羽宽翼舒展滑翔，配合修长鹤颈与双足滞后。",
    modules: ["羽翼舒展", "修长颈势", "自然眨眼"],
    defaultLayer: "修长鹤颈",
    doc: buildTemplateDoc("crane", "prowl", "#1c2630"),
  },
];
