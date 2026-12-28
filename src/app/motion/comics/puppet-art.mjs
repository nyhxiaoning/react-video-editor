import { drawHead } from "../head-image.mjs";
import { photoData } from "./characters.mjs";
import { lengthOf, mapping } from "./binding.mjs";
const images = new Map();
export function skinImage(id) {
  if (!images.has(id)) {
    if (images.size >= 24) images.delete(images.keys().next().value);
    images.set(
      id,
      photoData(id)
        .then(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          return img;
        })
        .catch((e) => {
          images.delete(id);
          throw e;
        }),
    );
  }
  return images.get(id);
}
export async function loadSkins(c) {
  const ids = new Set(Object.values(c.rig.body.skins ?? {}).map((s) => s.photo));
  if (c.headSwap) ids.add(c.headSwap.photo);
  return new Map(await Promise.all([...ids].map(async (id) => [id, await skinImage(id)])));
}
import { order, names, skeleton, boneTracks } from "./skeleton.mjs";

// Every part is drawn relative to its joint, both in the editor and on exported layers.
function piece(g, c, key, art) {
  if (key === "head" && c.headSwap && art?.has(c.headSwap.photo)) {
    const size = 1.72 * c.rig.body.headSize;
    drawHead(
      g,
      art.get(c.headSwap.photo),
      c.headSwap,
      0,
      6 - (size * c.headSwap.zoom) / 200,
      size,
      c.skin,
    );
    return;
  }
  const skin = c.rig.body.skins?.[key];
  if (skin && art?.has(skin.photo)) {
    const { a, path } = skin,
      {
        u,
        v,
        box: [w, h, px, py],
      } = mapping(c.rig.body, key);
    g.beginPath();
    g.rect(-px, -py, w, h);
    g.clip();
    g.transform(u, v, -v, u, 0, 0);
    g.translate(-a[0], -a[1]);
    g.beginPath();
    for (const p of path) g.lineTo(...p);
    g.closePath();
    g.clip();
    g.drawImage(art.get(skin.photo), 0, 0, 512, 512);
    return;
  }
  const b = c.rig.body,
    ink = "#352a40",
    white = "#fff9ec",
    sign = key[0] === "l" ? -1 : 1;
  g.lineJoin = g.lineCap = "round";
  function fill(color, line) {
    g.fillStyle = color;
    g.fill();
    if (line) {
      g.lineWidth = line;
      g.strokeStyle = ink;
      g.stroke();
    }
  }
  function oval(x, y, w, h, color, line = 0) {
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    fill(color, line);
  }
  function box(x, y, w, h, r, color, line = 0) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    fill(color, line);
  }
  function curve(x, y, u, v, a, d, color = ink, width = 4) {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(u, v, a, d);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  if (key === "head") {
    g.scale(b.headSize / 100, b.headSize / 100);
    g.translate(0, -82);
    if (b.kind === "小孩") g.scale(1, 0.94);
    const square = b.face === "方脸",
      w = b.face === "鹅蛋脸" ? 70 : b.face === "宽脸" ? 90 : 80;
    if (c.cut === "丸子头") {
      oval(35, -89, 40, 28, c.hair, 5);
      curve(11, -92, 31, -111, 51, -99, "#ffffff45", 6);
      curve(5, -80, 38, -91, 63, -69, c.shirt, 9);
    }
    box(-w - 7, -89, 2 * w + 14, c.cut === "长发" ? 181 : 137, 64, c.hair, 5);
    if (c.cut === "长发") {
      for (const s of [-1, 1]) {
        box(s * 76 - 17, -35, 34, 135, 17, c.hair, 5);
        curve(s * 82, 13, s * 84, 56, s * 77, 78, "#ffffff30", 4);
      }
    }
    for (const s of [-1, 1]) {
      if (c.cut === "双髻") {
        oval(s * 68, -64, 31, 31, c.hair, 5);
        curve(s * 54, -78, s * 72, -94, s * 83, -70, "#ffffff38", 6);
      }
      oval(s * w, 17, 14, 19, c.skin, 5);
    }
    if (b.face === "心形脸") {
      g.beginPath();
      g.moveTo(0, 79);
      g.bezierCurveTo(-105, 60, -115, -72, 0, -70);
      g.bezierCurveTo(115, -72, 105, 60, 0, 79);
      fill(c.skin, 5);
    } else box(-w, -69, 2 * w, 145, square ? 32 : 69, c.skin, 5);
    if (c.cut === "寸头") {
      g.beginPath();
      g.moveTo(-w, 0);
      g.bezierCurveTo(-w, -113, w, -113, w, 0);
      g.lineTo(w - 22, -40);
      g.quadraticCurveTo(0, -50, -w + 22, -40);
      g.closePath();
      fill(c.hair, 4);
      for (let i = -4; i <= 4; i++)
        curve(i * 12, -57, i * 12 - 2, -60, i * 12 - 2, -63, "#ffffff45", 3);
    } else if (c.cut === "齐刘海") {
      box(-w, -78, w * 2, 60, 24, c.hair, 4);
      for (let i = -2; i <= 2; i++)
        curve(i * 23, -53, i * 23 + 2, -35, i * 23 - 2, -19, "#ffffff32", 4);
    } else if (c.cut === "卷发") {
      for (let i = -3; i <= 3; i++) {
        const x = (i * (w - 10)) / 3,
          y = -61 + Math.abs(i) ** 2 * 3;
        oval(x, y, 25, 26, c.hair, 3);
        curve(x - 10, y - 5, x, y - 18, x + 10, y - 11, "#ffffff38", 5);
      }
    } else {
      g.beginPath();
      g.moveTo(-w + 1, 0);
      g.bezierCurveTo(-w - 12, -92, w + 9, -115, w, 0);
      g.quadraticCurveTo(w - 28, -11, 36, -43);
      g.quadraticCurveTo(13, -12, -24, -16);
      g.lineTo(-12, -34);
      g.quadraticCurveTo(-42, -12, -w + 1, 0);
      fill(c.hair, 4);
      curve(-52, -48, -32, -68, -9, -67, "#ffffff38", 7);
    }
    for (const s of [-1, 1]) {
      const x = s * 33;
      if (b.kind === "老人") {
        curve(s * 51, 26, s * 58, 28, s * 61, 24, "#a56c5b", 2);
        curve(s * 25, 36, s * 32, 43, s * 34, 51, "#b8816b", 2);
      }
      if (b.kind === "小孩")
        for (const d of [-5, 0, 5]) oval(x * 1.39 + d, 32 + Math.abs(d) * 0.6, 1.6, 1.6, "#a85738");
      oval(x * 1.41, 34, 14, 7, "#f0717677");
      const brow = c.mood === 3 ? -9 : c.mood === 4 ? 9 : 0;
      curve(x - 10 * s, -6 - brow / 2, x, -10, x + 10 * s, -6 + brow / 2);
      if (c.mood === 5 || (c.mood === 7 && s === 1) || b.eye === "弯眼")
        curve(x - 10, 16, x, c.mood === 5 ? 25 : -1, x + 10, 16, ink, 5);
      else if (c.mood === 1) {
        g.beginPath();
        g.moveTo(x, 27);
        g.bezierCurveTo(x - 30, 8, x - 6, -1, x, 9);
        g.bezierCurveTo(x + 6, -1, x + 30, 8, x, 27);
        fill("#ec4968");
      } else {
        const r = b.eye === "豆豆眼" ? 5 : c.mood === 6 ? 13 : 9;
        oval(x, 15, r, r * 1.24, ink);
        oval(x + 2, 12, r * 0.35, r * 0.35, white);
      }
      if (b.accessory === "眼镜") {
        oval(x, 14, 26, 23, "#d4f5ff38", 4);
        curve(-7, 12, 0, 9, 7, 12);
      }
    }
    if ([2, 6].includes(c.mood)) oval(0, 44, 7, c.mood === 6 ? 12 : 7, "#a94b5b", 4);
    else
      curve(
        -13,
        43,
        0,
        [3, 4].includes(c.mood) ? 31 : c.mood === 5 ? 43 : 58,
        13,
        c.mood === 7 ? 38 : 43,
      );
    if ((b.beard ?? b.kind === "老人") && c.mood !== 6) {
      for (const s of [-1, 1]) oval(s * 10, 36, 13, 5, c.hair, 2);
    }
    if (b.accessory === "发夹") {
      curve(53, -36, 62, -27, 69, -23, "#ffd65c", 8);
      curve(48, -24, 54, -18, 62, -14, "#ff9167", 7);
    }
    return;
  }
  if (key === "body") {
    g.scale(b.width / 100, lengthOf(b, "body") / 108);
    box(-57, -101, 114, 114, 29, c.shirt, 5);
    box(-53, -9, 106, 18, 9, "#00000022");
    oval(0, -97, 24, 17, c.skin, 4);
    if (c.headSwap?.comic) {
      // A small contact shadow stays on the neck when the head tilts.
      const strength = Math.max(0, 1 - Math.abs(c.headSwap.y) / 30 - Math.abs(c.headSwap.x) / 65);
      const shadow = g.createLinearGradient(0, -106, 0, -84);
      shadow.addColorStop(0, "rgba(62,28,43," + strength * 0.44 + ")");
      shadow.addColorStop(1, "rgba(62,28,43,0)");
      oval(0, -97, 22, 15, shadow);
    }
    if (b.coat === "卫衣") {
      curve(-40, -92, 0, -53, 40, -92, ink, 6);
      for (const s of [-1, 1]) curve(s * 12, -74, s * 12, -63, s * 14, -50, white, 4);
      box(-31, -35, 62, 24, 11, "#ffffff40", 3);
    } else if (b.coat === "衬衫") {
      curve(0, -78, 0, -35, 0, 9, ink, 3);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, -80);
        g.lineTo(22 * s, -62);
        g.lineTo(35 * s, -95);
        fill(white, 3);
      }
      for (const y of [-53, -31, -9]) oval(7, y, 3, 3, white);
    } else if (b.coat === "西装") {
      g.beginPath();
      g.moveTo(-29, -96);
      g.lineTo(0, -10);
      g.lineTo(29, -96);
      fill(white, 3);
      g.beginPath();
      g.moveTo(-9, -93);
      g.lineTo(9, -93);
      g.lineTo(6, -80);
      g.lineTo(12, -54);
      g.lineTo(0, -28);
      g.lineTo(-12, -54);
      g.lineTo(-6, -80);
      g.closePath();
      fill("#dd6558", 3);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(s * 25, -97);
        g.lineTo(s * 42, -71);
        g.lineTo(s * 29, -66);
        g.lineTo(s * 37, -59);
        g.lineTo(0, -10);
        g.closePath();
        fill("#ffffff33", 3);
      }
      oval(0, 0, 4, 4, white, 2);
    } else if (b.coat === "棒球服") {
      curve(0, -74, 0, -39, 0, 9, white, 6);
      curve(-30, -96, 0, -54, 30, -96, white, 7);
      for (const y of [-55, -31, -7]) oval(7, y, 3, 3, ink);
      oval(29, -50, 13, 13, white, 2);
      oval(29, -50, 6, 6, c.shirt);
      box(-51, -7, 102, 8, 4, white);
    } else if (b.coat === "针织衫") {
      box(-34, -100, 68, 25, 10, c.shirt, 4);
      for (let i = -2; i <= 2; i++) curve(i * 11, -97, i * 11, -90, i * 11, -79, "#00000040", 3);
      for (let j = -1; j <= 1; j++) {
        const x = j * 33;
        g.beginPath();
        g.moveTo(x, -63);
        g.lineTo(x + 17, -39);
        g.lineTo(x, -15);
        g.lineTo(x - 17, -39);
        g.closePath();
        fill(j ? "#ffffff77" : "#fff3d8", 2);
      }
    } else for (const y of [-53, -27]) box(-54, y, 108, 12, 3, white);
    return;
  }
  if (key.endsWith("foot")) {
    g.scale(sign, 1);
    box(-20, -13, 57, 34, 14, b.shoes, 5);
    if (b.shoe === "短靴") box(-19, -36, 38, 41, 8, b.shoes, 5);
    else for (const x of [4, 14]) curve(x, -9, x - 3, -6, x - 5, -2, white, 4);
    box(-21, 11, 60, 12, 6, white, 4);
    return;
  }
  if (key.endsWith("hand")) {
    const fist = b.hand === "握拳";
    box(-16, -10, 32, fist ? 32 : 41, 15, c.skin, 4);
    oval(-sign * 14, 7, 7, 10, c.skin, 3);
    if (fist) curve(-8, 9, 0, 6, 9, 9);
    else for (const x of [-5, 5]) curve(x, 23, x, 26, x, 29, ink, 2);
    return;
  }
  const arm = "ab".includes(key[1]),
    upper = "at".includes(key[1]);
  const length = lengthOf(b, key);
  const cloth = arm ? (b.coat === "棒球服" ? white : c.shirt) : b.trousers;
  const short = arm ? b.coat === "条纹衫" : b.pants === "短裤";
  const r = arm ? 16 : 20;
  box(-r, -r, r * 2, length + r * 2, r, short && !upper ? c.skin : cloth, 5);
  if (!upper && !short) box(-r, length - 14, 2 * r, 14, 4, arm ? "#ffffff66" : "#00000033", 3);
  if (upper && short) box(-r, length - 17, 2 * r, 17, 4, cloth, 4);
  curve(-r + 7, 0, -r + 7, 12, -r + 7, length / 2, "#ffffff36", 5);
}

export function paintPuppet(canvas, c, frame, art) {
  const g = canvas.getContext("2d");
  g.setTransform(canvas.width / 512, 0, 0, canvas.height / 512, 0, 0);
  g.clearRect(0, 0, 512, 512);
  const { bones } = skeleton(c.rig.body, frame);
  for (const key of order) {
    const { p, d } = bones[key];
    g.save();
    g.translate(...p);
    g.rotate((d * Math.PI) / 180);
    piece(g, c, key, art);
    g.restore();
  }
}
export async function puppetThumb(c) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  paintPuppet(canvas, c, c.rig.clip.frames[0], await loadSkins(c));
  return canvas.toDataURL();
}
export async function puppetSource(c, ms) {
  const art = await loadSkins(c);
  const { bones } = skeleton(c.rig.body, c.rig.clip.frames[0]);
  const layers = order.map((key) => {
    const [width, height, pivotX, pivotY] =
      key === "head" && c.headSwap
        ? [544, 560, 272, 470]
        : c.rig.body.skins?.[key]
          ? mapping(c.rig.body, key).box
          : key === "head"
            ? [310, 340, 155, 279]
            : key === "body"
              ? [190, 206, 95, 175]
              : [94, 254, 47, 44];
    const [x, y] = bones[key].p;
    const canvas = document.createElement("canvas");
    const density = Math.min(2, 800 / Math.max(width, height));
    canvas.width = Math.ceil(width * density);
    canvas.height = Math.ceil(height * density);
    const g = canvas.getContext("2d");
    g.scale(canvas.width / width, canvas.height / height);
    g.translate(pivotX, pivotY);
    piece(g, c, key, art);
    return {
      id: names[key],
      type: "rect",
      part: "trace",
      fill: "#fff",
      bitmap: canvas.toDataURL(),
      x: x - pivotX,
      y: y - pivotY,
      width,
      height,
      pivotX,
      pivotY,
    };
  });
  return {
    canvas: { width: 512, height: 512 },
    duration: ms,
    layers,
    animations: boneTracks(c.rig, ms),
  };
}
