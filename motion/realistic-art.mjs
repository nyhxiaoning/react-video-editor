// Pure-JS realistic animal SVG part generator and species rig metadata.
// Used by built-in templates (Node & browser) and as the anatomical foundation
// for the Canvas 2D realistic fur/feather/texture synthesis engine.

const SPECIES_DEFS = {
  leopard: {
    id: "leopard",
    name: "雪豹",
    englishName: "Snow Leopard",
    archetype: "quadruped",
    description: "高原岩壁上的银灰幽灵，绒毛丰厚、玫瑰斑纹与长尾平衡。",
    backdrop: "snow-night",
    palette: ["#eef0f2", "#c8cdd2", "#8e969e", "#3d4249", "#21252b", "#d9b98c", "#9db4a5"],
    texturePreset: "snow-leopard",
    defaultBehavior: "prowl",
    parts: [
      { id: "尾巴", key: "tail", x: 58, y: 245, w: 320, h: 250, px: 288, py: 52, angle: 0 },
      { id: "后肢", key: "hindLeg", x: 185, y: 270, w: 220, h: 260, px: 112, py: 42, angle: 0 },
      { id: "躯干", key: "body", x: 195, y: 175, w: 380, h: 245, px: 195, py: 122, angle: 0 },
      { id: "前肢", key: "frontLeg", x: 405, y: 265, w: 195, h: 270, px: 88, py: 44, angle: 0 },
      { id: "后耳", key: "earL", x: 532, y: 72, w: 86, h: 96, px: 42, py: 76, angle: 0, group: "头部" },
      { id: "头部", key: "head", x: 472, y: 86, w: 235, h: 210, px: 76, py: 138, angle: 0, group: "头部" },
      { id: "前耳", key: "earR", x: 500, y: 82, w: 88, h: 98, px: 46, py: 78, angle: 0, group: "头部" },
      { id: "眼睑", key: "eyelid", x: 472, y: 86, w: 235, h: 210, px: 76, py: 138, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  fox: {
    id: "fox",
    name: "赤狐",
    englishName: "Red Fox",
    archetype: "quadruped",
    description: "蓬松白尖大尾、黑袜四肢与琥珀色锐利目光。",
    backdrop: "autumn-woods",
    palette: ["#f28c45", "#c95824", "#7b2c13", "#261d1c", "#fbf7f2", "#e8b365", "#4c392e"],
    texturePreset: "red-fox",
    defaultBehavior: "alert",
    parts: [
      { id: "蓬松尾巴", key: "tail", x: 35, y: 215, w: 320, h: 245, px: 286, py: 74, angle: 0 },
      { id: "后肢", key: "hindLeg", x: 205, y: 270, w: 195, h: 255, px: 98, py: 42, angle: 0 },
      { id: "躯干", key: "body", x: 210, y: 185, w: 355, h: 225, px: 185, py: 112, angle: 0 },
      { id: "前肢", key: "frontLeg", x: 410, y: 270, w: 175, h: 260, px: 76, py: 44, angle: 0 },
      { id: "后耳", key: "earL", x: 525, y: 58, w: 96, h: 120, px: 48, py: 102, angle: 0, group: "头部" },
      { id: "头部", key: "head", x: 468, y: 92, w: 255, h: 205, px: 80, py: 136, angle: 0, group: "头部" },
      { id: "前耳", key: "earR", x: 492, y: 66, w: 98, h: 124, px: 50, py: 106, angle: 0, group: "头部" },
      { id: "眼睑", key: "eyelid", x: 468, y: 92, w: 255, h: 205, px: 80, py: 136, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  eagle: {
    id: "eagle",
    name: "金雕",
    englishName: "Golden Eagle",
    archetype: "bird",
    description: "多层飞羽展开、金棕色颈羽与犀利钩喙的高空猛禽。",
    backdrop: "mist-peaks",
    palette: ["#5a3f2d", "#332218", "#c99752", "#f0c857", "#1a1412", "#8e735b", "#e7dfd5"],
    texturePreset: "raptor-feather",
    defaultBehavior: "prowl",
    parts: [
      { id: "远侧翅膀", key: "wingFar", x: 255, y: 46, w: 390, h: 275, px: 72, py: 215, angle: 0 },
      { id: "尾羽", key: "tail", x: 90, y: 275, w: 250, h: 195, px: 215, py: 66, angle: 0 },
      { id: "胸腹躯干", key: "body", x: 245, y: 210, w: 310, h: 225, px: 165, py: 112, angle: 0 },
      { id: "头部与钩喙", key: "head", x: 468, y: 158, w: 215, h: 175, px: 64, py: 112, angle: 0, group: "头部" },
      { id: "近侧翅膀", key: "wingNear", x: 205, y: 120, w: 420, h: 295, px: 145, py: 145, angle: 0 },
      { id: "眼睑", key: "eyelid", x: 468, y: 158, w: 215, h: 175, px: 64, py: 112, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  koi: {
    id: "koi",
    name: "红白锦鲤",
    englishName: "Kohaku Koi",
    archetype: "aquatic",
    description: "金属光泽鳞片、朱红墨斑与半透明飘逸鳍尾的池中锦鲤。",
    backdrop: "deep-pond",
    palette: ["#faf7f2", "#e84a27", "#b52814", "#1d1d21", "#d9a96c", "#8fa4ad", "#f7d5c8"],
    texturePreset: "koi-scales",
    defaultBehavior: "prowl",
    parts: [
      { id: "左胸鳍", key: "pectoralL", x: 355, y: 145, w: 175, h: 165, px: 88, py: 138, angle: 0 },
      { id: "右胸鳍", key: "pectoralR", x: 355, y: 310, w: 175, h: 165, px: 88, py: 28, angle: 0 },
      { id: "尾鳍", key: "tail", x: 52, y: 178, w: 245, h: 275, px: 215, py: 138, angle: 0 },
      { id: "鱼身鳞甲", key: "body", x: 210, y: 205, w: 380, h: 220, px: 225, py: 110, angle: 0 },
      { id: "背鳍", key: "dorsal", x: 268, y: 256, w: 190, h: 108, px: 110, py: 54, angle: 0 },
      { id: "头部与鱼须", key: "head", x: 485, y: 218, w: 215, h: 194, px: 42, py: 97, angle: 0, group: "头部" },
    ],
  },
  deer: {
    id: "deer",
    name: "梅花鹿",
    englishName: "Sika Deer",
    archetype: "quadruped",
    description: "栗棕毛皮星点白斑、绒毛鹿角与修长优雅的颈项。",
    backdrop: "autumn-woods",
    palette: ["#b86b3a", "#8c4a24", "#542a15", "#f7efe4", "#271b16", "#d89c68", "#7d6854"],
    texturePreset: "sika-deer",
    defaultBehavior: "calm",
    parts: [
      { id: "短尾", key: "tail", x: 145, y: 235, w: 115, h: 110, px: 96, py: 55, angle: 0 },
      { id: "后肢", key: "hindLeg", x: 190, y: 270, w: 175, h: 275, px: 88, py: 36, angle: 0 },
      { id: "躯干", key: "body", x: 210, y: 205, w: 330, h: 200, px: 175, py: 100, angle: 0 },
      { id: "前肢", key: "frontLeg", x: 410, y: 272, w: 155, h: 275, px: 68, py: 38, angle: 0 },
      { id: "颈部与头部", key: "head", x: 448, y: 52, w: 255, h: 275, px: 76, py: 218, angle: 0, group: "头部" },
      { id: "耳朵", key: "earR", x: 472, y: 112, w: 92, h: 86, px: 74, py: 56, angle: 0, group: "头部" },
      { id: "眼睑", key: "eyelid", x: 448, y: 52, w: 255, h: 275, px: 76, py: 218, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  wolf: {
    id: "wolf",
    name: "苔原灰狼",
    englishName: "Timber Wolf",
    archetype: "quadruped",
    description: "厚实颈鬃、银褐杂色针毛与凛冽的琥珀双眸。",
    backdrop: "snow-night",
    palette: ["#8a8e94", "#5c6066", "#2f3338", "#e5e3dc", "#1a1c1f", "#b69872", "#d8ab4c"],
    texturePreset: "timber-wolf",
    defaultBehavior: "alert",
    parts: [
      { id: "蓬尾", key: "tail", x: 56, y: 245, w: 275, h: 225, px: 248, py: 56, angle: 0 },
      { id: "后肢", key: "hindLeg", x: 185, y: 268, w: 205, h: 265, px: 102, py: 42, angle: 0 },
      { id: "胸腹躯干", key: "body", x: 200, y: 172, w: 365, h: 235, px: 195, py: 115, angle: 0 },
      { id: "前肢", key: "frontLeg", x: 412, y: 264, w: 175, h: 270, px: 76, py: 42, angle: 0 },
      { id: "后耳", key: "earL", x: 526, y: 66, w: 88, h: 108, px: 44, py: 90, angle: 0, group: "头部" },
      { id: "头部", key: "head", x: 468, y: 90, w: 248, h: 208, px: 78, py: 136, angle: 0, group: "头部" },
      { id: "前耳", key: "earR", x: 492, y: 74, w: 92, h: 112, px: 48, py: 94, angle: 0, group: "头部" },
      { id: "眼睑", key: "eyelid", x: 468, y: 90, w: 248, h: 208, px: 78, py: 136, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  tiger: {
    id: "tiger",
    name: "孟加拉虎",
    englishName: "Bengal Tiger",
    archetype: "quadruped",
    description: "烈焰琥珀皮毛、锐利黑色纵斑与厚实雪白颊鬃。",
    backdrop: "autumn-woods",
    palette: ["#e88835", "#bf5b18", "#201b1a", "#fbf6ef", "#6c2c0d", "#f5be62", "#8e4a20"],
    texturePreset: "tiger-stripes",
    defaultBehavior: "prowl",
    parts: [
      { id: "虎尾", key: "tail", x: 52, y: 248, w: 300, h: 225, px: 274, py: 54, angle: 0 },
      { id: "后肢", key: "hindLeg", x: 180, y: 266, w: 220, h: 265, px: 110, py: 42, angle: 0 },
      { id: "虎躯", key: "body", x: 192, y: 170, w: 386, h: 246, px: 195, py: 120, angle: 0 },
      { id: "前肢", key: "frontLeg", x: 405, y: 262, w: 200, h: 270, px: 88, py: 44, angle: 0 },
      { id: "后耳", key: "earL", x: 534, y: 74, w: 84, h: 92, px: 42, py: 72, angle: 0, group: "头部" },
      { id: "虎首", key: "head", x: 468, y: 84, w: 244, h: 215, px: 76, py: 136, angle: 0, group: "头部" },
      { id: "前耳", key: "earR", x: 500, y: 82, w: 86, h: 94, px: 46, py: 74, angle: 0, group: "头部" },
      { id: "眼睑", key: "eyelid", x: 468, y: 84, w: 244, h: 215, px: 76, py: 136, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  owl: {
    id: "owl",
    name: "雪鸮",
    englishName: "Snowy Owl",
    archetype: "bird",
    description: "雪白蓬松面盘、金黄双眸与带墨纹的宽阔羽翼。",
    backdrop: "snow-night",
    palette: ["#f6f7f9", "#d5dae2", "#525864", "#f4c238", "#1d1e22", "#9ea6b2", "#fffdf8"],
    texturePreset: "raptor-feather",
    defaultBehavior: "calm",
    parts: [
      { id: "远侧翅膀", key: "wingFar", x: 255, y: 58, w: 380, h: 260, px: 72, py: 200, angle: 0 },
      { id: "尾羽", key: "tail", x: 105, y: 278, w: 230, h: 185, px: 200, py: 62, angle: 0 },
      { id: "雪羽躯干", key: "body", x: 248, y: 202, w: 300, h: 235, px: 160, py: 118, angle: 0 },
      { id: "面盘头部", key: "head", x: 455, y: 145, w: 205, h: 182, px: 72, py: 122, angle: 0, group: "头部" },
      { id: "近侧翅膀", key: "wingNear", x: 200, y: 124, w: 410, h: 285, px: 145, py: 140, angle: 0 },
      { id: "眼睑", key: "eyelid", x: 455, y: 145, w: 205, h: 182, px: 72, py: 122, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  horse: {
    id: "horse",
    name: "栗色骏马",
    englishName: "Chestnut Horse",
    archetype: "quadruped",
    description: "丝绸光泽肌肉线条、飘逸黑鬃长尾与矫健奔腾的蹄步。",
    backdrop: "autumn-woods",
    palette: ["#a4522a", "#783416", "#3d180a", "#1d1817", "#e2b287", "#f5ede2", "#522512"],
    texturePreset: "horse-coat",
    defaultBehavior: "prowl",
    parts: [
      { id: "马尾", key: "tail", x: 48, y: 210, w: 235, h: 255, px: 206, py: 48, angle: 0 },
      { id: "后肢", key: "hindLeg", x: 175, y: 258, w: 195, h: 282, px: 96, py: 38, angle: 0 },
      { id: "马躯", key: "body", x: 192, y: 168, w: 360, h: 222, px: 190, py: 112, angle: 0 },
      { id: "前肢", key: "frontLeg", x: 416, y: 258, w: 178, h: 282, px: 76, py: 38, angle: 0 },
      { id: "颈鬃与马首", key: "head", x: 438, y: 48, w: 270, h: 270, px: 76, py: 210, angle: 0, group: "头部" },
      { id: "马耳", key: "earR", x: 520, y: 44, w: 72, h: 82, px: 38, py: 66, angle: 0, group: "头部" },
      { id: "眼睑", key: "eyelid", x: 438, y: 48, w: 270, h: 270, px: 76, py: 210, angle: 0, group: "头部", isEyelid: true },
    ],
  },
  crane: {
    id: "crane",
    name: "丹顶鹤",
    englishName: "Red-crowned Crane",
    archetype: "bird",
    description: "修长鹤颈与朱红顶冠、雪羽墨翼与优雅舒展的凌云飞姿。",
    backdrop: "mist-peaks",
    palette: ["#fbfcfd", "#d8dfe8", "#1e2228", "#d63b2f", "#5e6a56", "#8d96a3", "#f7e8d4"],
    texturePreset: "crane-plumage",
    defaultBehavior: "prowl",
    parts: [
      { id: "远侧鹤翼", key: "wingFar", x: 245, y: 54, w: 400, h: 265, px: 74, py: 205, angle: 0 },
      { id: "后垂双足", key: "tail", x: 35, y: 258, w: 280, h: 175, px: 252, py: 62, angle: 0 },
      { id: "鹤身", key: "body", x: 245, y: 210, w: 300, h: 205, px: 162, py: 102, angle: 0 },
      { id: "修长鹤颈", key: "head", x: 472, y: 122, w: 270, h: 205, px: 42, py: 166, angle: 0, group: "头部" },
      { id: "近侧鹤翼", key: "wingNear", x: 198, y: 126, w: 428, h: 288, px: 145, py: 138, angle: 0 },
      { id: "眼睑", key: "eyelid", x: 472, y: 122, w: 270, h: 205, px: 42, py: 166, angle: 0, group: "头部", isEyelid: true },
    ],
  },
};

export const REALISTIC_SPECIES = Object.values(SPECIES_DEFS);

export function getRealisticSpecies(id) {
  return SPECIES_DEFS[id] || SPECIES_DEFS.leopard;
}

function grad(id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops
    .map(([offset, color, opacity]) =>
      `<stop offset="${offset}" stop-color="${color}"${opacity !== undefined ? ` stop-opacity="${opacity}"` : ""}/>`,
    )
    .join("")}</linearGradient>`;
}

function rgrad(id, cx, cy, r, stops) {
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops
    .map(([offset, color, opacity]) =>
      `<stop offset="${offset}" stop-color="${color}"${opacity !== undefined ? ` stop-opacity="${opacity}"` : ""}/>`,
    )
    .join("")}</radialGradient>`;
}

function rosette(x, y, rx, ry, rot, dark, core) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <path d="M${-rx} -2 Q${-rx * 0.6} ${-ry} 0 ${-ry * 0.88} Q${rx * 0.9} ${-ry * 0.8} ${rx} 0 Q${rx * 0.8} ${ry * 0.9} -2 ${ry * 0.9} Q${-rx * 0.9} ${ry * 0.7} ${-rx} 3" fill="none" stroke="${dark}" stroke-width="5.5" stroke-linecap="round" opacity=".78"/>
    <ellipse cx="1" cy="1" rx="${rx * 0.48}" ry="${ry * 0.48}" fill="${core}" opacity=".55"/>
  </g>`;
}

function furTuft(d, color, width = 2.2, opacity = 0.7) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`;
}

function realisticEye(cx, cy, irisTop, irisBottom, pupilRx = 4.5, pupilRy = 10.5) {
  return `<g>
    <ellipse cx="${cx}" cy="${cy}" rx="17" ry="12.5" fill="#18171c"/>
    <ellipse cx="${cx}" cy="${cy}" rx="14" ry="10.2" fill="url(#eye-iris)"/>
    <ellipse cx="${cx}" cy="${cy}" rx="14" ry="10.2" fill="none" stroke="${irisTop}" stroke-width="1.2" opacity=".7"/>
    <ellipse cx="${cx + 0.5}" cy="${cy}" rx="${pupilRx}" ry="${pupilRy}" fill="#0a0a0d"/>
    <ellipse cx="${cx - 4}" cy="${cy - 4}" rx="4.2" ry="3.1" fill="#ffffff" opacity=".92"/>
    <circle cx="${cx + 4.5}" cy="${cy + 3.2}" r="1.6" fill="#fff7e6" opacity=".65"/>
  </g>`;
}

function leopardSvg(part) {
  const defs =
    grad("coat", [
      [0, "#f3f4f6"],
      [0.42, "#cfd3d8"],
      [0.82, "#8e949d"],
      [1, "#585e67"],
    ], 0, 0, 0.2, 1) +
    grad("belly", [
      [0, "#ffffff"],
      [0.6, "#ebedf0"],
      [1, "#b4bac2"],
    ]) +
    grad("shadow", [
      [0, "#242830", 0],
      [1, "#1c2026", 0.58],
    ]) +
    grad("eye-iris", [
      [0, "#8fa899"],
      [0.55, "#c5cfa4"],
      [1, "#7b8a72"],
    ]);

  if (part === "tail") {
    return {
      w: 320,
      h: 250,
      defs,
      content: `
        <path d="M292 42 Q212 36 168 106 Q124 176 74 198 Q36 212 24 186 Q18 164 46 154 Q94 140 132 82 Q182 14 294 20 Q312 24 292 42 Z" fill="url(#coat)" stroke="#5b616a" stroke-width="2"/>
        <path d="M286 58 Q214 54 174 114 Q128 184 74 206 Q42 216 32 195 Q68 202 108 162 Q158 108 198 60 Z" fill="url(#shadow)"/>
        ${rosette(232, 38, 12, 9, -12, "#2f3339", "#9da3ac")}
        ${rosette(185, 68, 13, 10, -25, "#2f3339", "#9da3ac")}
        ${rosette(144, 118, 12, 9, -35, "#2a2d33", "#8e949d")}
        ${rosette(100, 166, 13, 9, -18, "#262a30", "#7d838c")}
        <path d="M58 188 Q36 196 30 176 Q44 164 68 168 Z" fill="#2c3037" opacity=".88"/>
        ${furTuft("M282 22 L294 18 M235 28 L244 21 M165 62 L156 54 M102 135 L92 128 M50 162 L38 158", "#f6f8fa", 2, 0.85)}`,
    };
  }
  if (part === "hindLeg") {
    return {
      w: 220,
      h: 260,
      defs,
      content: `
        <path d="M78 24 Q138 14 164 66 Q178 108 146 154 Q128 184 146 218 Q154 236 126 244 Q82 252 68 232 Q58 214 88 202 Q96 174 84 140 Q52 84 78 24 Z" fill="url(#coat)" stroke="#626871" stroke-width="2"/>
        <path d="M74 114 Q112 138 108 236 Q78 244 70 228 Q84 202 88 162 Z" fill="url(#shadow)"/>
        ${rosette(115, 68, 13, 11, 14, "#31353c", "#9da3ac")}
        ${rosette(128, 122, 11, 9, -8, "#31353c", "#9da3ac")}
        <ellipse cx="108" cy="184" rx="7" ry="5" fill="#2d3138" opacity=".82"/>
        <ellipse cx="122" cy="216" rx="5.5" ry="4" fill="#2d3138" opacity=".78"/>
        <path d="M100 242 v-12 M116 243 v-13 M132 241 v-11" stroke="#464b54" stroke-width="2.4" stroke-linecap="round"/>`,
    };
  }
  if (part === "body") {
    return {
      w: 380,
      h: 245,
      defs,
      content: `
        <path d="M36 106 Q78 36 186 30 Q296 24 344 74 Q370 112 344 166 Q304 214 214 218 Q112 222 52 178 Q18 144 36 106 Z" fill="url(#coat)" stroke="#626871" stroke-width="2"/>
        <path d="M68 166 Q164 198 296 178 Q336 168 342 150 Q314 212 214 216 Q116 220 68 166 Z" fill="url(#belly)"/>
        <path d="M72 56 Q188 32 318 68" fill="none" stroke="#ffffff" stroke-width="7" opacity=".42" stroke-linecap="round"/>
        ${rosette(102, 92, 16, 13, -15, "#2f333a", "#9ba2ac")}
        ${rosette(158, 76, 18, 13, 8, "#2c3037", "#9ba2ac")}
        ${rosette(220, 74, 17, 13, -10, "#2f333a", "#9ba2ac")}
        ${rosette(278, 86, 16, 12, 18, "#2c3037", "#9ba2ac")}
        ${rosette(134, 132, 15, 11, 12, "#353941", "#a7adb6")}
        ${rosette(196, 128, 17, 12, -8, "#353941", "#a7adb6")}
        ${rosette(258, 134, 15, 11, 20, "#353941", "#a7adb6")}
        ${rosette(308, 126, 13, 10, -14, "#353941", "#a7adb6")}
        ${furTuft("M296 184 L318 192 M278 190 L298 198 M88 46 L104 40 M184 30 L204 26", "#f4f6f8", 2.2, 0.78)}`,
    };
  }
  if (part === "frontLeg") {
    return {
      w: 195,
      h: 270,
      defs,
      content: `
        <path d="M58 26 Q116 14 134 56 Q142 104 126 168 Q122 204 146 226 Q160 242 136 254 Q92 262 72 246 Q56 232 76 212 Q78 164 62 110 Q42 56 58 26 Z" fill="url(#coat)" stroke="#626871" stroke-width="2"/>
        <path d="M58 104 Q88 128 84 238 Q68 242 74 214 Q74 162 58 104 Z" fill="url(#shadow)"/>
        ${rosette(96, 68, 12, 10, 12, "#2f333a", "#9da3ac")}
        ${rosette(102, 124, 10, 8, -10, "#2f333a", "#9da3ac")}
        <ellipse cx="98" cy="176" rx="6.5" ry="5" fill="#2c3037" opacity=".82"/>
        <ellipse cx="108" cy="210" rx="5.5" ry="4" fill="#2c3037" opacity=".78"/>
        <path d="M98 253 v-13 M114 254 v-14 M130 251 v-12" stroke="#464b54" stroke-width="2.4" stroke-linecap="round"/>`,
    };
  }
  if (part === "earL" || part === "earR") {
    return {
      w: 88,
      h: 98,
      defs,
      content: `
        <path d="M18 82 Q10 34 38 14 Q66 12 74 72 Q52 90 18 82 Z" fill="url(#coat)" stroke="#4c5159" stroke-width="2"/>
        <path d="M26 70 Q24 38 42 26 Q58 28 62 66 Z" fill="#3a3d44"/>
        <path d="M32 66 Q32 46 44 36 Q52 40 54 62 Z" fill="#d9c6c0" opacity=".75"/>
        ${furTuft("M28 62 L38 48 M36 66 L45 52 M44 66 L51 54", "#f4f5f7", 2.2, 0.85)}`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 235,
      h: 210,
      defs,
      content: `
        <path d="M104 94 Q122 80 140 94 Q122 100 104 94 Z" fill="#b7bcc4" stroke="#4c525c" stroke-width="2.4"/>
        <path d="M168 94 Q186 80 202 94 Q186 100 168 94 Z" fill="#b7bcc4" stroke="#4c525c" stroke-width="2.4"/>`,
    };
  }
  return {
    w: 235,
    h: 210,
    defs,
    content: `
      <path d="M24 140 Q18 68 82 34 Q146 16 196 54 Q224 88 214 138 Q204 182 152 192 Q86 196 42 170 Z" fill="url(#coat)" stroke="#5b616a" stroke-width="2"/>
      <path d="M116 132 Q156 122 194 136 Q204 166 168 184 Q128 190 112 162 Z" fill="url(#belly)"/>
      <path d="M36 116 L22 126 L38 134 L25 145 L44 152" fill="#dcdfe3" stroke="#7d838d" stroke-width="1.5"/>
      <ellipse cx="96" cy="52" rx="6" ry="4" fill="#2c3037" opacity=".82"/>
      <ellipse cx="122" cy="48" rx="6" ry="4" fill="#2c3037" opacity=".82"/>
      <ellipse cx="148" cy="54" rx="5.5" ry="4" fill="#2c3037" opacity=".82"/>
      <ellipse cx="170" cy="64" rx="5" ry="3.5" fill="#2c3037" opacity=".78"/>
      ${rosette(68, 92, 11, 9, -18, "#31353c", "#9da3ac")}
      ${rosette(62, 134, 12, 9, 10, "#31353c", "#9da3ac")}
      ${realisticEye(122, 94, "#9fb4a5", "#5f6e62", 4.5, 9.5)}
      ${realisticEye(184, 94, "#9fb4a5", "#5f6e62", 4.2, 9.2)}
      <path d="M144 128 Q162 122 176 128 Q168 144 160 146 Q150 144 144 128 Z" fill="#3a3336" stroke="#1c181a" stroke-width="1.5"/>
      <path d="M149 131 Q160 127 170 130" fill="none" stroke="#9b8d90" stroke-width="2" stroke-linecap="round"/>
      <path d="M160 146 v12 Q146 168 134 158 M160 158 Q174 168 184 158" fill="none" stroke="#2c2b30" stroke-width="2.4" stroke-linecap="round"/>
      ${furTuft("M126 144 Q74 140 24 156 M124 152 Q72 156 26 176 M184 144 Q212 146 228 158 M182 152 Q210 158 226 172", "#ffffff", 1.6, 0.85)}`,
  };
}

function foxSvg(part) {
  const defs =
    grad("fur", [
      [0, "#f59247"],
      [0.48, "#d45c26"],
      [0.88, "#8e3114"],
      [1, "#5c1f0d"],
    ], 0, 0, 0.2, 1) +
    grad("cream", [
      [0, "#ffffff"],
      [0.7, "#f5ebe0"],
      [1, "#d6c3b0"],
    ]) +
    grad("eye-iris", [
      [0, "#f0b443"],
      [0.6, "#c26c19"],
      [1, "#6b3208"],
    ]);

  if (part === "tail") {
    return {
      w: 320,
      h: 245,
      defs,
      content: `
        <path d="M292 64 Q226 24 146 66 Q70 108 26 176 Q18 198 46 206 Q116 218 198 168 Q266 126 300 84 Z" fill="url(#fur)" stroke="#68240e" stroke-width="2"/>
        <path d="M88 124 Q50 152 26 176 Q18 198 46 206 Q86 212 122 190 Q100 162 88 124 Z" fill="url(#cream)"/>
        ${furTuft("M212 48 L194 40 M152 68 L134 60 M96 108 L80 102 M162 184 L182 188 M104 202 L120 208", "#ffd4a8", 2.2, 0.72)}`,
    };
  }
  if (part === "hindLeg" || part === "frontLeg") {
    const front = part === "frontLeg";
    return {
      w: front ? 175 : 195,
      h: front ? 260 : 255,
      defs,
      content: `
        <path d="M64 26 Q118 16 132 60 Q140 108 118 176 Q116 216 134 234 Q142 248 114 252 Q82 254 74 236 Q78 192 74 146 Q46 84 64 26 Z" fill="url(#fur)" stroke="#5b220f" stroke-width="2"/>
        <path d="M76 154 Q96 156 118 160 Q116 214 134 234 Q142 248 114 252 Q82 254 74 236 Z" fill="#231c1b"/>`,
    };
  }
  if (part === "body") {
    return {
      w: 355,
      h: 225,
      defs,
      content: `
        <path d="M36 96 Q84 36 184 34 Q282 32 324 78 Q346 116 322 162 Q284 202 198 202 Q104 202 52 162 Q22 130 36 96 Z" fill="url(#fur)" stroke="#68240e" stroke-width="2"/>
        <path d="M230 108 Q294 98 326 118 Q326 168 276 190 Q232 198 212 160 Z" fill="url(#cream)"/>
        ${furTuft("M110 52 Q180 42 276 58", "#ffb37a", 5, 0.45)}`,
    };
  }
  if (part === "earL" || part === "earR") {
    return {
      w: 98,
      h: 124,
      defs,
      content: `
        <path d="M20 106 Q16 42 46 10 Q74 26 82 98 Q50 116 20 106 Z" fill="url(#fur)" stroke="#4c1c0d" stroke-width="2"/>
        <path d="M32 46 Q46 10 64 42 Q48 50 32 46 Z" fill="#1e1717"/>
        <path d="M30 92 Q32 58 48 40 Q62 56 64 90 Z" fill="url(#cream)"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 255,
      h: 205,
      defs,
      content: `
        <path d="M108 98 Q124 84 140 98 Q124 103 108 98 Z" fill="#b4491d" stroke="#3c180c" stroke-width="2.4"/>
        <path d="M168 98 Q184 84 198 98 Q184 103 168 98 Z" fill="#b4491d" stroke="#3c180c" stroke-width="2.4"/>`,
    };
  }
  return {
    w: 255,
    h: 205,
    defs,
    content: `
      <path d="M34 134 Q24 68 88 38 Q144 20 184 56 Q216 92 246 122 Q248 142 216 154 Q176 176 118 180 Q54 178 34 134 Z" fill="url(#fur)" stroke="#68240e" stroke-width="2"/>
      <path d="M52 138 Q106 122 152 132 Q196 138 234 136 Q218 164 166 176 Q96 184 52 138 Z" fill="url(#cream)"/>
      <path d="M138 110 Q168 118 192 128" fill="none" stroke="#321b14" stroke-width="3.2" opacity=".55" stroke-linecap="round"/>
      ${realisticEye(124, 98, "#f0b443", "#8a420c", 3.4, 9.4)}
      ${realisticEye(182, 98, "#f0b443", "#8a420c", 3.2, 9.0)}
      <ellipse cx="238" cy="126" rx="10" ry="7.5" fill="#1e1717"/>
      <ellipse cx="236" cy="123" rx="3.5" ry="2" fill="#8b7d7c" opacity=".7"/>`,
  };
}

function eagleSvg(part) {
  const defs =
    grad("plumage", [
      [0, "#6d4c37"],
      [0.45, "#422c1e"],
      [1, "#22160f"],
    ], 0, 0, 0.3, 1) +
    grad("gold-nape", [
      [0, "#e5b668"],
      [0.55, "#b37c36"],
      [1, "#5c3b1e"],
    ]) +
    grad("beak", [
      [0, "#5a636a"],
      [0.6, "#2c3136"],
      [1, "#14171a"],
    ]) +
    grad("eye-iris", [
      [0, "#f5cf58"],
      [0.65, "#ca881a"],
      [1, "#6f4209"],
    ]);

  if (part === "wingFar" || part === "wingNear") {
    const near = part === "wingNear";
    const feathers = Array.from({ length: 9 }, (_, i) => {
      const a = -24 + i * 7.2;
      const len = 250 - i * 14;
      return `<g transform="translate(120 140) rotate(${a})">
        <path d="M0 -14 Q${len * 0.6} -22 ${len} -4 Q${len * 0.65} 14 0 12 Z" fill="url(#plumage)" stroke="#1e140f" stroke-width="1.4"/>
        <path d="M8 -2 L${len * 0.88} -3" stroke="#b99364" stroke-width="1.4" opacity=".55"/>
      </g>`;
    }).join("");
    return {
      w: near ? 420 : 390,
      h: near ? 295 : 275,
      defs,
      content: `
        <g transform="${near ? "" : "scale(.93)"}">${feathers}</g>
        <path d="M34 146 Q116 68 238 82 Q278 106 236 154 Q138 186 42 168 Z" fill="url(#gold-nape)" stroke="#241710" stroke-width="2"/>`,
    };
  }
  if (part === "tail") {
    return {
      w: 250,
      h: 195,
      defs,
      content: Array.from({ length: 6 }, (_, i) => {
        const a = -26 + i * 10;
        return `<g transform="translate(212 66) rotate(${a})">
          <path d="M0 -12 L-172 -18 Q-192 0 -172 18 L0 12 Z" fill="url(#plumage)" stroke="#1d130e" stroke-width="1.5"/>
          <path d="M-126 -14 L-114 14 M-152 -16 L-142 16" stroke="#c8b39a" stroke-width="4" opacity=".35"/>
        </g>`;
      }).join(""),
    };
  }
  if (part === "body") {
    return {
      w: 310,
      h: 225,
      defs,
      content: `
        <path d="M34 116 Q72 44 174 36 Q268 38 286 96 Q292 152 226 184 Q134 202 58 164 Z" fill="url(#plumage)" stroke="#1c120d" stroke-width="2"/>
        <path d="M98 112 Q178 134 264 114" fill="none" stroke="#a67a48" stroke-width="6" opacity=".35" stroke-linecap="round"/>
        <path d="M116 176 L132 204 L112 208 M168 176 L186 206 L164 210" fill="none" stroke="#e4b342" stroke-width="6" stroke-linecap="round"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 215,
      h: 175,
      defs,
      content: `<path d="M108 66 Q126 54 142 66 Q126 74 108 66 Z" fill="#825a34" stroke="#26180f" stroke-width="2"/>`,
    };
  }
  return {
    w: 215,
    h: 175,
    defs,
    content: `
      <path d="M22 128 Q26 48 86 26 Q138 22 154 64 Q158 106 122 134 Q68 148 22 128 Z" fill="url(#gold-nape)" stroke="#2c1d13" stroke-width="2"/>
      <path d="M142 56 Q192 56 202 92 Q196 108 184 96 Q174 84 140 84 Z" fill="url(#beak)" stroke="#131618" stroke-width="1.5"/>
      <path d="M138 56 Q158 54 162 72 Q150 78 138 74 Z" fill="#efc846"/>
      <path d="M100 50 Q124 44 144 56" fill="none" stroke="#2a1a10" stroke-width="4.5" stroke-linecap="round"/>
      ${realisticEye(124, 66, "#f5cf58", "#8b5609", 4.5, 5.5)}`,
  };
}

function koiSvg(part) {
  const defs =
    grad("koi-white", [
      [0, "#ffffff"],
      [0.55, "#f3efe8"],
      [1, "#c4c9cf"],
    ]) +
    grad("koi-red", [
      [0, "#ff683b"],
      [0.5, "#dc3b1a"],
      [1, "#8c1d0c"],
    ]) +
    grad("fin", [
      [0, "#fffbf5", 0.92],
      [0.7, "#f6d7c4", 0.65],
      [1, "#ffffff", 0.25],
    ]);

  if (part === "pectoralL" || part === "pectoralR") {
    const flip = part === "pectoralR" ? `transform="translate(0 165) scale(1 -1)"` : "";
    return {
      w: 175,
      h: 165,
      defs,
      content: `<g ${flip}>
        <path d="M88 138 Q32 96 28 38 Q76 16 146 62 Q132 114 88 138 Z" fill="url(#fin)" stroke="#cbb9aa" stroke-width="1.6"/>
        <path d="M88 134 L48 54 M88 134 L72 42 M88 134 L104 48 M88 134 L132 68" stroke="#e4cec0" stroke-width="1.3" opacity=".75"/>
      </g>`,
    };
  }
  if (part === "tail") {
    return {
      w: 245,
      h: 275,
      defs,
      content: `
        <path d="M216 138 Q132 82 32 34 Q54 96 92 138 Q54 180 32 242 Q132 194 216 138 Z" fill="url(#fin)" stroke="#c8b7a8" stroke-width="1.8"/>
        <path d="M210 138 L66 64 M210 138 L88 104 M210 138 L88 172 M210 138 L66 212" stroke="#e5cfc0" stroke-width="1.6" opacity=".75"/>`,
    };
  }
  if (part === "dorsal") {
    return {
      w: 190,
      h: 108,
      defs,
      content: `
        <path d="M22 54 Q76 12 166 26 Q142 68 88 86 Q44 90 22 54 Z" fill="url(#fin)" stroke="#cbb9aa" stroke-width="1.5"/>
        <path d="M36 56 L146 34 M52 68 L128 52" stroke="#e8cfc0" stroke-width="1.4" opacity=".8"/>`,
    };
  }
  if (part === "body") {
    return {
      w: 380,
      h: 220,
      defs,
      content: `
        <path d="M28 110 Q96 48 228 24 Q334 22 360 110 Q334 198 228 196 Q96 172 28 110 Z" fill="url(#koi-white)" stroke="#a3a8ae" stroke-width="1.8"/>
        <path d="M98 72 Q166 28 242 48 Q266 94 214 134 Q152 146 98 72 Z" fill="url(#koi-red)"/>
        <path d="M266 116 Q326 98 344 148 Q314 184 256 172 Q242 144 266 116 Z" fill="url(#koi-red)"/>
        <path d="M126 118 Q154 102 166 128 Q144 152 118 138 Z" fill="#232227" opacity=".88"/>
        <path d="M74 68 Q198 42 326 76" fill="none" stroke="#ffffff" stroke-width="8" opacity=".55" stroke-linecap="round"/>`,
    };
  }
  return {
    w: 215,
    h: 194,
    defs,
    content: `
      <path d="M30 40 Q108 16 178 66 Q196 97 178 128 Q108 178 30 154 Q14 97 30 40 Z" fill="url(#koi-white)" stroke="#a3a8ae" stroke-width="1.8"/>
      <path d="M58 46 Q128 38 158 78 Q134 114 78 104 Q44 82 58 46 Z" fill="url(#koi-red)"/>
      <path d="M174 82 Q204 72 208 52 M174 112 Q204 122 208 142" fill="none" stroke="#e4b8a4" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="132" cy="54" r="9.5" fill="#18191e"/><circle cx="130" cy="51" r="3" fill="#fff"/>
      <circle cx="132" cy="140" r="9.5" fill="#18191e"/><circle cx="130" cy="137" r="3" fill="#fff"/>`,
  };
}

function deerSvg(part) {
  const defs =
    grad("deer-coat", [
      [0, "#c87743"],
      [0.52, "#9a5026"],
      [1, "#5c2d14"],
    ], 0, 0, 0.2, 1) +
    grad("cream", [
      [0, "#fffbf5"],
      [1, "#dac7b0"],
    ]) +
    grad("eye-iris", [
      [0, "#5c3b24"],
      [1, "#1e120a"],
    ]);

  if (part === "tail") {
    return {
      w: 115,
      h: 110,
      defs,
      content: `<path d="M88 32 Q40 24 24 62 Q42 88 86 78 Z" fill="url(#cream)" stroke="#6a371a" stroke-width="1.8"/>
        <path d="M88 34 Q54 34 34 56 Q62 56 88 48 Z" fill="#462412"/>`,
    };
  }
  if (part === "hindLeg" || part === "frontLeg") {
    return {
      w: 175,
      h: 275,
      defs,
      content: `<path d="M68 22 Q112 18 118 68 Q112 134 104 202 Q104 238 118 252 L92 256 Q78 232 82 174 Q64 96 68 22 Z" fill="url(#deer-coat)" stroke="#502612" stroke-width="1.8"/>
        <path d="M90 244 L118 244 L120 258 L92 258 Z" fill="#231c1a"/>`,
    };
  }
  if (part === "body") {
    const spots = [
      [96, 86], [134, 72], [174, 84], [218, 72], [254, 92],
      [118, 118], [162, 114], [208, 116], [252, 128], [148, 148], [198, 146],
    ]
      .map(([sx, sy]) => `<ellipse cx="${sx}" cy="${sy}" rx="9" ry="6.5" fill="#f7ebd9" opacity=".82"/>`)
      .join("");
    return {
      w: 330,
      h: 200,
      defs,
      content: `<path d="M36 96 Q84 36 176 34 Q266 32 304 72 Q322 114 294 152 Q248 184 166 184 Q88 184 48 148 Z" fill="url(#deer-coat)" stroke="#562812" stroke-width="2"/>
        <path d="M74 152 Q166 176 276 154 Q244 184 166 184 Q96 184 74 152 Z" fill="url(#cream)"/>
        ${spots}`,
    };
  }
  if (part === "earR") {
    return {
      w: 92,
      h: 86,
      defs,
      content: `<path d="M76 58 Q38 14 14 28 Q22 66 68 68 Z" fill="url(#deer-coat)" stroke="#502612" stroke-width="1.8"/>
        <path d="M64 54 Q40 28 24 34 Q32 54 60 58 Z" fill="#efd2bf"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 255,
      h: 275,
      defs,
      content: `<path d="M138 122 Q154 108 170 122 Q154 128 138 122 Z" fill="#8f4a24" stroke="#3c1b0c" stroke-width="2.2"/>`,
    };
  }
  return {
    w: 255,
    h: 275,
    defs,
    content: `
      <path d="M108 82 Q102 36 78 12 M100 54 L76 42 M132 82 Q144 34 176 14 M144 52 L172 44" fill="none" stroke="#c8ab87" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M44 252 Q52 174 86 116 Q114 78 158 84 Q198 92 224 124 Q230 144 202 152 Q162 162 136 176 Q116 218 112 258 Z" fill="url(#deer-coat)" stroke="#562812" stroke-width="2"/>
      <path d="M168 142 Q198 142 216 142 Q198 160 156 158 Z" fill="url(#cream)"/>
      <ellipse cx="218" cy="128" rx="9" ry="7" fill="#1e1717"/>
      ${realisticEye(154, 120, "#5c3b24", "#1e120a", 6.5, 6.5)}`,
  };
}

function wolfSvg(part) {
  const defs =
    grad("wolf", [
      [0, "#a4a8ae"],
      [0.48, "#6a6e75"],
      [0.88, "#383c42"],
      [1, "#1e2126"],
    ], 0, 0, 0.2, 1) +
    grad("cream", [
      [0, "#f2efe9"],
      [1, "#b4b0a8"],
    ]) +
    grad("eye-iris", [
      [0, "#f0c254"],
      [0.65, "#c58623"],
      [1, "#6a410b"],
    ]);

  if (part === "tail") {
    return {
      w: 275,
      h: 225,
      defs,
      content: `<path d="M248 48 Q174 42 124 98 Q78 150 34 176 Q22 192 48 198 Q112 204 176 146 Q226 102 256 68 Z" fill="url(#wolf)" stroke="#2a2d33" stroke-width="2"/>
        <path d="M68 148 Q42 168 34 176 Q22 192 48 198 Q74 198 92 184 Z" fill="#1f2227"/>`,
    };
  }
  if (part === "hindLeg" || part === "frontLeg") {
    return {
      w: 195,
      h: 268,
      defs,
      content: `<path d="M60 24 Q118 16 134 62 Q140 118 122 184 Q122 224 140 242 Q148 254 114 258 Q78 260 68 242 Q76 196 72 142 Q46 82 60 24 Z" fill="url(#wolf)" stroke="#2c3036" stroke-width="2"/>`,
    };
  }
  if (part === "body") {
    return {
      w: 365,
      h: 235,
      defs,
      content: `<path d="M34 104 Q78 36 184 32 Q284 30 332 76 Q356 118 330 166 Q290 206 196 208 Q98 208 46 168 Z" fill="url(#wolf)" stroke="#2a2d33" stroke-width="2"/>
        <path d="M108 168 Q208 192 318 158 Q292 204 196 206 Q116 204 108 168 Z" fill="url(#cream)"/>
        ${furTuft("M244 48 L264 62 M268 48 L286 64 M288 56 L306 74", "#282b30", 3.5, 0.55)}`,
    };
  }
  if (part === "earL" || part === "earR") {
    return {
      w: 92,
      h: 112,
      defs,
      content: `<path d="M22 96 Q16 38 46 12 Q72 24 78 88 Q48 106 22 96 Z" fill="url(#wolf)" stroke="#2c3036" stroke-width="2"/>
        <path d="M32 84 Q32 48 48 34 Q60 48 62 80 Z" fill="#d8cfc4"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 248,
      h: 208,
      defs,
      content: `<path d="M106 94 Q124 80 140 94 Q124 100 106 94 Z" fill="#63676e" stroke="#22252a" stroke-width="2.4"/>
        <path d="M164 94 Q182 80 198 94 Q182 100 164 94 Z" fill="#63676e" stroke="#22252a" stroke-width="2.4"/>`,
    };
  }
  return {
    w: 248,
    h: 208,
    defs,
    content: `<path d="M30 132 Q24 64 88 34 Q146 18 188 54 Q218 88 238 118 Q242 138 214 152 Q170 176 112 180 Q50 178 30 132 Z" fill="url(#wolf)" stroke="#2a2d33" stroke-width="2"/>
      <path d="M58 138 Q114 122 162 134 Q202 138 230 134 Q214 164 164 176 Q96 182 58 138 Z" fill="url(#cream)"/>
      ${realisticEye(124, 94, "#f0c254", "#6a410b", 4.6, 5.2)}
      ${realisticEye(180, 94, "#f0c254", "#6a410b", 4.4, 5.0)}
      <ellipse cx="232" cy="122" rx="10" ry="7.5" fill="#18191d"/>`,
  };
}

function tigerSvg(part) {
  const defs =
    grad("tcoat", [
      [0, "#f59d42"],
      [0.45, "#d86b1d"],
      [0.88, "#8c370b"],
      [1, "#4e1e06"],
    ], 0, 0, 0.2, 1) +
    grad("belly", [
      [0, "#ffffff"],
      [0.65, "#f5ede2"],
      [1, "#cab9a6"],
    ]) +
    grad("eye-iris", [
      [0, "#f7c752"],
      [0.6, "#cf8a1a"],
      [1, "#6f4109"],
    ]);
  const stripe = (d) => `<path d="${d}" fill="#1e1817" opacity=".88"/>`;

  if (part === "tail") {
    return {
      w: 300,
      h: 225,
      defs,
      content: `
        <path d="M276 46 Q204 40 156 106 Q114 166 64 184 Q34 192 26 170 Q24 148 52 142 Q98 132 134 78 Q178 16 278 24 Z" fill="url(#tcoat)" stroke="#5c2409" stroke-width="2"/>
        ${stripe("M226 28 Q216 42 224 58 Q232 42 226 28 Z M182 44 Q174 62 184 78 Q192 62 182 44 Z M140 84 Q138 104 150 118 Q154 100 140 84 Z M98 132 Q100 154 112 166 Q114 146 98 132 Z")}
        <path d="M52 174 Q32 180 28 162 Q40 152 62 158 Z" fill="#1e1817"/>`,
    };
  }
  if (part === "hindLeg" || part === "frontLeg") {
    const front = part === "frontLeg";
    return {
      w: front ? 200 : 220,
      h: front ? 270 : 265,
      defs,
      content: `
        <path d="M64 26 Q124 14 144 62 Q152 114 134 178 Q132 214 152 232 Q162 248 130 256 Q86 262 68 244 Q64 200 72 146 Q46 84 64 26 Z" fill="url(#tcoat)" stroke="#5c2409" stroke-width="2"/>
        <path d="M84 188 Q106 184 128 194 Q138 228 152 234 Q158 248 130 256 Q88 262 70 244 Z" fill="url(#belly)"/>
        ${stripe("M74 66 Q106 72 134 62 Q108 84 72 78 Z M72 112 Q104 118 134 108 Q104 130 70 124 Z M74 158 Q104 162 130 154 Q102 174 74 168 Z")}`,
    };
  }
  if (part === "body") {
    return {
      w: 386,
      h: 246,
      defs,
      content: `
        <path d="M34 104 Q78 34 190 28 Q304 24 352 74 Q376 116 346 168 Q304 216 212 220 Q108 222 48 176 Z" fill="url(#tcoat)" stroke="#5c2409" stroke-width="2"/>
        <path d="M76 166 Q178 198 302 174 Q338 162 344 148 Q314 212 212 218 Q114 218 76 166 Z" fill="url(#belly)"/>
        ${stripe("M92 56 Q116 106 98 154 Q126 112 110 52 Z M144 38 Q166 96 150 154 Q178 102 162 36 Z M202 34 Q224 94 208 156 Q236 102 220 34 Z M260 40 Q282 96 266 152 Q294 98 278 44 Z M312 62 Q330 106 318 144 Q338 106 326 68 Z")}`,
    };
  }
  if (part === "earL" || part === "earR") {
    return {
      w: 86,
      h: 94,
      defs,
      content: `
        <path d="M18 80 Q12 32 38 14 Q64 14 72 70 Q48 86 18 80 Z" fill="#1e1817" stroke="#3c2214" stroke-width="2"/>
        <ellipse cx="42" cy="40" rx="11" ry="8" fill="#f7f4ee" opacity=".9"/>
        <path d="M28 70 Q30 44 44 34 Q56 42 58 66 Z" fill="#e6b09a" opacity=".8"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 244,
      h: 215,
      defs,
      content: `
        <path d="M106 96 Q124 82 142 96 Q124 102 106 96 Z" fill="#c9651f" stroke="#241916" stroke-width="2.4"/>
        <path d="M170 96 Q188 82 204 96 Q188 102 170 96 Z" fill="#c9651f" stroke="#241916" stroke-width="2.4"/>`,
    };
  }
  return {
    w: 244,
    h: 215,
    defs,
    content: `
      <path d="M26 142 Q18 68 84 32 Q152 14 202 52 Q230 88 220 142 Q208 186 154 196 Q84 200 40 172 Z" fill="url(#tcoat)" stroke="#5c2409" stroke-width="2"/>
      <path d="M36 124 L20 136 L36 146 L22 158 L46 166 Q104 194 166 190 Q206 180 202 142 Q166 124 118 134 Z" fill="url(#belly)"/>
      ${stripe("M132 34 L166 42 L148 52 L172 60 L138 66 Z M54 88 Q76 80 94 94 Q74 96 54 104 Z M50 116 Q72 110 90 124 Q70 124 52 132 Z")}
      ${realisticEye(124, 96, "#f7c752", "#6f4109", 4.8, 7.6)}
      ${realisticEye(186, 96, "#f7c752", "#6f4109", 4.5, 7.4)}
      <path d="M146 130 Q162 124 176 130 Q168 146 160 148 Q150 146 146 130 Z" fill="#d87570" stroke="#2c1d1b" stroke-width="1.5"/>
      <path d="M160 148 v12 Q146 170 134 160 M160 160 Q174 170 186 160" fill="none" stroke="#241c1a" stroke-width="2.4" stroke-linecap="round"/>
      ${furTuft("M126 146 Q74 142 22 158 M124 156 Q72 162 24 180 M186 146 Q216 148 232 160", "#ffffff", 1.7, 0.88)}`,
  };
}

function owlSvg(part) {
  const defs =
    grad("snow", [
      [0, "#ffffff"],
      [0.55, "#eef1f6"],
      [1, "#b4bcc8"],
    ]) +
    grad("owl-wing", [
      [0, "#ffffff"],
      [0.6, "#dfe4ec"],
      [1, "#9aa3b2"],
    ]) +
    grad("eye-iris", [
      [0, "#ffe066"],
      [0.6, "#e8a814"],
      [1, "#855606"],
    ]);

  if (part === "wingFar" || part === "wingNear") {
    const near = part === "wingNear";
    const feathers = Array.from({ length: 8 }, (_, i) => {
      const a = -22 + i * 7.5;
      const len = 240 - i * 13;
      return `<g transform="translate(120 136) rotate(${a})">
        <path d="M0 -14 Q${len * 0.6} -20 ${len} -4 Q${len * 0.65} 14 0 12 Z" fill="url(#owl-wing)" stroke="#7c8594" stroke-width="1.4"/>
        <path d="M${len * 0.45} -9 L${len * 0.48} 9 M${len * 0.72} -8 L${len * 0.75} 7" stroke="#454c58" stroke-width="4" opacity=".55" stroke-linecap="round"/>
      </g>`;
    }).join("");
    return {
      w: near ? 410 : 380,
      h: near ? 285 : 260,
      defs,
      content: `<g transform="${near ? "" : "scale(.93)"}">${feathers}</g>
        <path d="M36 140 Q116 68 232 82 Q268 106 228 150 Q134 180 44 162 Z" fill="url(#snow)" stroke="#8e97a6" stroke-width="1.8"/>`,
    };
  }
  if (part === "tail") {
    return {
      w: 230,
      h: 185,
      defs,
      content: Array.from({ length: 5 }, (_, i) => {
        const a = -22 + i * 11;
        return `<g transform="translate(198 62) rotate(${a})">
          <path d="M0 -11 L-156 -16 Q-174 0 -156 16 L0 11 Z" fill="url(#owl-wing)" stroke="#7d8694" stroke-width="1.4"/>
          <path d="M-118 -11 L-110 11 M-142 -13 L-134 13" stroke="#4a505c" stroke-width="3.5" opacity=".5"/>
        </g>`;
      }).join(""),
    };
  }
  if (part === "body") {
    return {
      w: 300,
      h: 235,
      defs,
      content: `
        <path d="M36 114 Q74 42 168 34 Q256 38 274 102 Q280 164 218 196 Q130 212 58 172 Z" fill="url(#snow)" stroke="#8c95a3" stroke-width="1.8"/>
        <path d="M96 106 L120 110 M138 120 L164 122 M116 144 L144 148 M180 138 L206 140" stroke="#4c525e" stroke-width="3.2" stroke-linecap="round" opacity=".55"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 205,
      h: 182,
      defs,
      content: `
        <path d="M92 78 Q108 66 124 78 Q108 86 92 78 Z" fill="#dfe4ec" stroke="#4e5561" stroke-width="2.2"/>
        <path d="M144 78 Q160 66 176 78 Q160 86 144 78 Z" fill="#dfe4ec" stroke="#4e5561" stroke-width="2.2"/>`,
    };
  }
  return {
    w: 205,
    h: 182,
    defs,
    content: `
      <path d="M28 118 Q24 44 98 26 Q172 28 184 96 Q188 152 114 162 Q48 164 28 118 Z" fill="url(#snow)" stroke="#848d9b" stroke-width="1.8"/>
      <ellipse cx="132" cy="86" rx="52" ry="44" fill="#ffffff" stroke="#cbd2dc" stroke-width="1.5"/>
      <path d="M126 96 L154 96 Q148 122 138 126 Q130 114 126 96 Z" fill="#23262c"/>
      ${realisticEye(108, 78, "#ffe066", "#855606", 7.2, 7.2)}
      ${realisticEye(160, 78, "#ffe066", "#855606", 7.0, 7.0)}`,
  };
}

function horseSvg(part) {
  const defs =
    grad("hcoat", [
      [0, "#c2693a"],
      [0.45, "#94431e"],
      [0.88, "#5e250e"],
      [1, "#381406"],
    ], 0, 0, 0.2, 1) +
    grad("mane", [
      [0, "#2c2422"],
      [0.6, "#171312"],
      [1, "#0d0b0a"],
    ]) +
    grad("eye-iris", [
      [0, "#5c361f"],
      [1, "#180d07"],
    ]);

  if (part === "tail") {
    return {
      w: 235,
      h: 255,
      defs,
      content: `
        <path d="M208 42 Q154 34 112 96 Q76 152 44 218 Q76 238 118 206 Q158 164 188 106 Q204 72 216 54 Z" fill="url(#mane)" stroke="#0f0c0b" stroke-width="2"/>
        ${furTuft("M188 54 Q138 104 96 196 M174 72 Q128 128 80 212 M162 90 Q116 146 66 222", "#524642", 2.2, 0.55)}`,
    };
  }
  if (part === "hindLeg" || part === "frontLeg") {
    const front = part === "frontLeg";
    return {
      w: front ? 178 : 195,
      h: 282,
      defs,
      content: `
        <path d="M68 22 Q120 18 128 66 Q120 132 108 202 Q106 236 120 256 L88 262 Q76 234 82 174 Q56 96 68 22 Z" fill="url(#hcoat)" stroke="#3e1909" stroke-width="2"/>
        <path d="M84 202 Q100 198 110 206 Q108 238 118 256 L90 262 Z" fill="#f2ece4"/>
        <path d="M88 252 L120 252 L124 270 L86 270 Z" fill="#1b1817"/>`,
    };
  }
  if (part === "body") {
    return {
      w: 360,
      h: 222,
      defs,
      content: `
        <path d="M34 94 Q88 32 192 34 Q292 36 332 76 Q350 116 324 162 Q278 198 188 198 Q96 196 46 154 Z" fill="url(#hcoat)" stroke="#3e1909" stroke-width="2"/>
        <path d="M86 64 Q188 42 302 68" fill="none" stroke="#e49b6c" stroke-width="7" opacity=".36" stroke-linecap="round"/>
        <path d="M104 162 Q196 184 294 154" fill="none" stroke="#2d1106" stroke-width="10" opacity=".28" stroke-linecap="round"/>`,
    };
  }
  if (part === "earR") {
    return {
      w: 72,
      h: 82,
      defs,
      content: `
        <path d="M24 68 Q22 24 44 12 Q58 26 54 66 Z" fill="url(#hcoat)" stroke="#3e1909" stroke-width="1.8"/>
        <path d="M34 60 Q34 34 44 24 Q50 34 48 58 Z" fill="#dba98a" opacity=".75"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 270,
      h: 270,
      defs,
      content: `<path d="M150 96 Q166 84 182 96 Q166 102 150 96 Z" fill="#823919" stroke="#2c1207" stroke-width="2.2"/>`,
    };
  }
  return {
    w: 270,
    h: 270,
    defs,
    content: `
      <path d="M44 236 Q52 152 94 94 Q128 54 166 64 Q214 82 246 122 Q256 142 230 154 Q188 164 154 176 Q128 214 122 252 Z" fill="url(#hcoat)" stroke="#3e1909" stroke-width="2"/>
      <path d="M84 114 Q102 74 148 56 Q128 42 98 62 Q68 94 46 168 Q62 154 84 114 Z" fill="url(#mane)"/>
      <path d="M174 68 Q206 90 236 124 Q226 128 206 112 Q186 92 174 68 Z" fill="#f7f2eb" opacity=".88"/>
      <ellipse cx="236" cy="136" rx="8" ry="5.5" fill="#1e120d"/>
      ${realisticEye(166, 96, "#5c361f", "#180d07", 5.5, 5.5)}`,
  };
}

function craneSvg(part) {
  const defs =
    grad("cwhite", [
      [0, "#ffffff"],
      [0.65, "#edf1f6"],
      [1, "#c2cad6"],
    ]) +
    grad("cblack", [
      [0, "#2f343c"],
      [0.6, "#1b1e24"],
      [1, "#0d0f12"],
    ]) +
    grad("beak", [
      [0, "#a6aa7e"],
      [0.7, "#6c734e"],
      [1, "#3f452d"],
    ]);

  if (part === "wingFar" || part === "wingNear") {
    const near = part === "wingNear";
    const feathers = Array.from({ length: 10 }, (_, i) => {
      const a = -24 + i * 6.8;
      const len = 258 - i * 13;
      const isBlack = i >= 6;
      return `<g transform="translate(120 138) rotate(${a})">
        <path d="M0 -13 Q${len * 0.6} -18 ${len} -3 Q${len * 0.65} 13 0 11 Z" fill="${isBlack ? "url(#cblack)" : "url(#cwhite)"}" stroke="${isBlack ? "#111317" : "#9aa4b2"}" stroke-width="1.3"/>
      </g>`;
    }).join("");
    return {
      w: near ? 428 : 400,
      h: near ? 288 : 265,
      defs,
      content: `<g transform="${near ? "" : "scale(.93)"}">${feathers}</g>
        <path d="M36 142 Q122 72 246 86 Q284 108 242 150 Q144 178 44 162 Z" fill="url(#cwhite)" stroke="#98a2b0" stroke-width="1.7"/>`,
    };
  }
  if (part === "tail") {
    return {
      w: 280,
      h: 175,
      defs,
      content: `
        <path d="M250 56 L26 112 M252 68 L20 134" stroke="#222529" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M254 54 Q188 32 148 56 Q178 88 248 76 Z" fill="url(#cblack)"/>`,
    };
  }
  if (part === "body") {
    return {
      w: 300,
      h: 205,
      defs,
      content: `<path d="M34 102 Q74 44 168 38 Q254 40 278 94 Q282 144 218 168 Q126 182 54 148 Z" fill="url(#cwhite)" stroke="#9ba5b3" stroke-width="1.8"/>`,
    };
  }
  if (part === "eyelid") {
    return {
      w: 270,
      h: 205,
      defs,
      content: `<path d="M168 50 Q180 42 190 50 Q180 56 168 50 Z" fill="#2c3037" stroke="#0d0f12" stroke-width="1.8"/>`,
    };
  }
  return {
    w: 270,
    h: 205,
    defs,
    content: `
      <path d="M28 166 Q76 144 114 96 Q142 52 178 40 Q204 38 210 62 Q196 84 164 104 Q122 152 66 184 Z" fill="url(#cwhite)" stroke="#9ba5b3" stroke-width="1.7"/>
      <path d="M108 104 Q142 66 174 46 Q196 46 198 66 Q168 88 128 122 Z" fill="url(#cblack)"/>
      <path d="M160 40 Q178 28 196 40 Q184 48 160 46 Z" fill="#d93b2e"/>
      <path d="M204 52 L262 66 L204 68 Z" fill="url(#beak)" stroke="#3e442c" stroke-width="1.2"/>
      <circle cx="180" cy="50" r="5.5" fill="#181414"/><circle cx="178.5" cy="48.5" r="1.8" fill="#fff"/>`,
  };
}

export function realisticArt(key) {
  const dash = key.indexOf("-");
  if (dash < 0) return;
  const species = key.slice(0, dash);
  const part = key.slice(dash + 1);
  let res;
  if (species === "leopard") res = leopardSvg(part);
  else if (species === "fox") res = foxSvg(part);
  else if (species === "eagle") res = eagleSvg(part);
  else if (species === "koi") res = koiSvg(part);
  else if (species === "deer") res = deerSvg(part);
  else if (species === "wolf") res = wolfSvg(part);
  else if (species === "tiger") res = tigerSvg(part);
  else if (species === "owl") res = owlSvg(part);
  else if (species === "horse") res = horseSvg(part);
  else if (species === "crane") res = craneSvg(part);
  if (!res) return;
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${res.w} ${res.h}" preserveAspectRatio="none"><defs>${res.defs}</defs>${res.content}</svg>`,
    )
  );
}
