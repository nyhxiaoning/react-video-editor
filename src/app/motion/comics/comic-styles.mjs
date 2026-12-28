// All artwork uses the panel's 1120 × 720 coordinate space, including the picker thumbnails.
export const comicStyles = [
  {
    id: "classic",
    name: "经典漫画",
    hint: "放射线与星芒",
    ink: "#30243a",
    paper: "#fffdf6",
    note: "#fff0a8",
    radius: 38,
    line: 6,
    shadow: 6,
  },
  {
    id: "rush",
    name: "热血爆发",
    hint: "集中速度线、硬切角和粗墨边",
    colors: ["#ffcd55", "#ff713f", "#a32636"],
    ink: "#241927",
    paper: "#fffdf1",
    note: "#ffdf40",
    radius: 0,
    line: 8,
    shadow: 6,
  },
  {
    id: "office",
    name: "职场冷幽默",
    hint: "办公室隔板、低饱和配色和细线对白",
    colors: ["#f1eee3", "#d2dedb", "#93a8a8"],
    ink: "#27343a",
    paper: "#ffffff",
    note: "#f9ebbf",
    radius: 18,
    line: 3,
    shadow: 0,
  },
  {
    id: "dream",
    name: "云端梦境",
    hint: "月光、星屑和层叠云海",
    colors: ["#7364bd", "#debbee", "#897bd1"],
    ink: "#493576",
    paper: "#fffbff",
    note: "#e5e0ff",
    radius: 70,
    line: 4,
    shadow: 4,
  },
  {
    id: "pop",
    name: "复古波普",
    hint: "撞色拼贴、印刷网点和错位投影",
    colors: ["#ffdc55", "#ec5779", "#237eac"],
    ink: "#211d43",
    paper: "#fffcea",
    note: "#7ce6da",
    radius: 26,
    line: 6,
    shadow: 7,
  },
  {
    id: "journal",
    name: "手账日常",
    hint: "方格纸、手撕胶带和便签",
    colors: ["#fff9e6", "#efdfba", "#b8a685"],
    ink: "#604235",
    paper: "#fffff6",
    note: "#ffe493",
    radius: 7,
    line: 4,
    shadow: 3,
  },
];
export const styleOf = (id) => comicStyles.find((t) => t.id === id) ?? comicStyles[0];
export function panelColors(theme, palette) {
  if (!theme.colors) return palette;
  // Tint the paper with the selected palette, leaving the original selection reversible.
  return theme.colors.map((hex, i) => {
    const rgb = [1, 3, 5].map((j) =>
      Math.round(
        parseInt(hex.slice(j, j + 2), 16) * 0.78 + parseInt(palette[i].slice(j, j + 2), 16) * 0.22,
      ),
    );
    return "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
  });
}

export function styleArt(g, t, [sky, light, deep], scene, caption = "") {
  const plain = !scene || scene === "漫画放射线";
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  function disc(x, y, r, c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  function poly(points, color) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }
  function star(x, y, r, c) {
    poly(
      Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4,
          d = i % 2 ? r * 0.23 : r;
        return [x + Math.cos(a) * d, y + Math.sin(a) * d * 1.35];
      }),
      c,
    );
  }
  g.save();
  if (t.id === "rush") {
    g.translate(560, 402);
    for (let i = 0; i < 155; i++) {
      const a = (i * 2 * Math.PI) / 155;
      g.save();
      g.rotate(a);
      const length = 130 + ((i * 137) % 268);
      const w = i % 5 ? 5 : 25;
      poly(
        [
          [length, 0],
          [870, -w],
          [870, w],
        ],
        i % 5 === 0 ? t.ink : i % 3 === 0 ? "#fff4bd" : deep,
      );
      g.restore();
    }
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      poly(
        [
          [620, -365],
          [286, -120],
          [390, -153],
          [107, 38],
          [430, -98],
          [364, -91],
        ],
        "#fffddc",
      );
      g.restore();
    }
  } else if (t.id === "office" && plain) {
    rect(0, 0, 1120, 604, sky);
    rect(28, 32, 818, 336, "#566b70");
    for (let i = 0; i < 4; i++) {
      const x = 40 + i * 202;
      rect(x, 43, 190, 312, "#d9ebed");
      for (let j = 0; j < 3; j++) {
        const y = 163 + ((i * 93 + j * 61) % 121);
        rect(x + j * 63, y, 60, 355 - y, "#b4cdd3");
        for (let k = y + 9; k < 340; k += 26) rect(x + j * 63 + 9, k, 39, 9, "#edf3ed");
      }
      rect(x, 95, 190, 7, "#849ca0");
    }
    g.save();
    g.translate(1026, 72);
    g.scale(0.74, 0.74);
    g.translate(-985, -116);
    disc(985, 116, 66, t.ink);
    disc(985, 116, 60, "#fffef6");
    for (let i = 0; i < 12; i++)
      disc(
        985 + 49 * Math.cos((i * Math.PI) / 6),
        116 + 49 * Math.sin((i * Math.PI) / 6),
        3,
        t.ink,
      );
    g.strokeStyle = t.ink;
    g.lineWidth = 5;
    g.beginPath();
    const time = caption.match(/(?:^|[^0-9])([01]?\d|2[0-3])[:：]([0-5]\d)(?!\d)/);
    const hour = Number(time?.[1] ?? 9),
      minute = Number(time?.[2] ?? 0);
    for (const [fraction, length] of [
      [(hour + minute / 60) / 12, 32],
      [minute / 60, 44],
    ]) {
      const a = fraction * 2 * Math.PI;
      g.moveTo(985, 116);
      g.lineTo(985 + length * Math.sin(a), 116 - length * Math.cos(a));
    }
    g.stroke();
    g.restore();
    rect(0, 363, 1120, 240, light);
    rect(0, 355, 1120, 9, "#586772");
    for (let i = 0; i < 3; i++) {
      rect(132 + i * 383, 359, 6, 243, deep);
      rect(51 + i * 383, 400, 52, 55, "#fff7bf");
      rect(58 + i * 383, 413, 36, 3, deep);
      rect(58 + i * 383, 423, 26, 3, deep);
    }
    rect(0, 553, 1120, 18, "#a47c60");
    rect(451, 393, 218, 130, t.ink);
    rect(462, 404, 196, 105, "#c5dbe1");
    rect(547, 523, 26, 24, t.ink);
    rect(510, 546, 100, 7, t.ink);
    for (let i = 0; i < 4; i++) rect(484, 423 + 18 * i, 120 - i * 20, 6, "#739299");
  } else if (t.id === "dream") {
    if (plain) {
      const grad = g.createLinearGradient(0, 0, 0, 720);
      grad.addColorStop(0, sky);
      grad.addColorStop(0.78, light);
      grad.addColorStop(1, "#f1e3fa");
      rect(0, 0, 1120, 720, grad);
      const moon = new Path2D("M951 43 A91 91 0 1 0 1052 174 A98 98 0 0 1 951 43Z");
      g.fillStyle = "#fff3be";
      g.fill(moon);
    }
    for (let i = 0; i < 65; i++)
      star((i * 283) % 1111, 20 + ((i * 107) % 514), i % 7 === 0 ? 11 : 3, "#fff8d9");
    for (let row = 0; row < 2; row++) {
      const y = plain ? 525 + row * 87 : 607 + row * 56;
      for (let i = 0; i < 13; i++)
        disc(
          i * 96,
          y + ((i * 71 + row * 31) % 70),
          88 + ((i * 67) % 36),
          row ? "#f6edff" : "#d7d1fa",
        );
      rect(0, y + 66, 1120, 110, row ? "#f6edff" : "#d7d1fa");
    }
  } else if (t.id === "journal") {
    for (let x = 0; x < 1120; x += 38) rect(x, 0, 1.5, 720, "#708c993c");
    for (let y = 0; y < 720; y += 38) rect(0, y, 1120, 1.5, "#708c993c");
    rect(76, 0, 3, 720, "#d77f7f80");
    for (let y = 44; y < 720; y += 69) disc(31, y, 9, "#94775a88");
    for (const [x, y, a, c] of [
      [990, 42, -0.28, "#eca3a7"],
      [106, 668, 0.22, "#92c6b2"],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      rect(-103, -24, 206, 48, c);
      for (let i = -90; i < 98; i += 24) rect(i, -24, 8, 48, "#ffffff4e");
      g.restore();
    }
    star(1008, 258, 33, "#f5be64");
    star(955, 299, 14, "#f5be64");
  } else if (t.id === "pop") {
    if (plain) {
      poly(
        [
          [0, 0],
          [950, 0],
          [0, 642],
        ],
        light,
      );
      poly(
        [
          [1120, 48],
          [1120, 720],
          [122, 720],
        ],
        deep,
      );
    }
    for (let x = 0; x < 1120; x += 22)
      for (let y = 0; y < 720; y += 22)
        if (plain || x < 119 || x > 1000) disc(x, y, 3.8, "#23183743");
    for (const [x, y, r] of [
      [1000, 160, 82],
      [108, 552, 70],
    ]) {
      disc(x + 10, y + 9, r, t.ink);
      disc(x, y, r, "#fff8db");
      star(x, y, r * 0.64, light);
    }
  }
  g.restore();
}
