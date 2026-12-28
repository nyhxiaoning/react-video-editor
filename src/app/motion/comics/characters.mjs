import { moods } from "../animals/stickers.mjs";

let connection;
function database() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open("motion-comic-art", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("photos");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  return connection;
}
export async function photoData(id) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const r = db.transaction("photos").objectStore("photos").get(id);
    r.onsuccess = () =>
      r.result ? resolve(r.result) : reject(Error("找不到角色照片，请重新导入系列备份"));
    r.onerror = () => reject(r.error);
  });
}
export async function storeImage(data) {
  const db = await database(),
    id = crypto.randomUUID();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("photos", "readwrite");
    tx.objectStore("photos").add(data, id);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  return id;
}
function bitmap(paint) {
  const c = document.createElement("canvas");
  c.width = c.height = 768;
  const ctx = c.getContext("2d");
  ctx.scale(1.5, 1.5);
  paint(ctx);
  return c.toDataURL("image/png");
}
export async function importImage(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw Error("请上传 PNG、JPG 或 WebP 图片");
  const image = await createImageBitmap(file);
  try {
    const scale = 512 / Math.max(image.width, image.height);
    const w = image.width * scale,
      h = image.height * scale;
    const data = bitmap((g) => g.drawImage(image, (512 - w) / 2, (512 - h) / 2, w, h));
    return data;
  } finally {
    image.close();
  }
}
function castIn(book) {
  return book.episodes.flatMap((s) =>
    s.panels.flatMap((p) => [
      ...(p.props ?? []),
      ...p.cast.flatMap((c) => [
        c,
        ...(c.headSwap ? [c.headSwap] : []),
        ...(c.parts ?? []),
        ...Object.values(c.rig?.body?.skins ?? {}),
      ]),
    ]),
  );
}
export async function backupBook(book) {
  const photos = {};
  for (const c of castIn(book))
    if (c.photo && !Object.hasOwn(photos, c.photo)) photos[c.photo] = await photoData(c.photo);
  return { ...book, photos };
}
export async function restorePhotos(book) {
  const restored = new Map();
  for (const c of castIn(book)) {
    if (!c.photo) continue;
    if (!restored.has(c.photo)) {
      const data = book.photos?.[c.photo];
      if (
        typeof data !== "string" ||
        data.length >= 3000000 ||
        !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data)
      )
        throw Error("无效照片");
      const img = new Image();
      img.src = data;
      await img.decode();
      restored.set(c.photo, await storeImage(data));
    }
    c.photo = restored.get(c.photo);
  }
  delete book.photos;
}

export const person = {
  name: "小满",
  skin: "#ffcfac",
  hair: "#453344",
  shirt: "#63bca9",
  cut: "短发",
  mood: 0,
  power: 100,
  motion: "",
  animal: 0,
};
function portrait(c, head) {
  return bitmap((g) => {
    const ink = "#35293c";
    g.lineWidth = 8;
    g.strokeStyle = ink;
    g.lineCap = "round";
    g.lineJoin = "round";
    function fill(color) {
      g.fillStyle = color;
      g.fill();
      g.stroke();
    }
    function oval(x, y, w, h, color, outline = true) {
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      g.fillStyle = color;
      g.fill();
      if (outline) g.stroke();
    }
    function path(d, color) {
      const p = new Path2D(d);
      if (color) {
        g.fillStyle = color;
        g.fill(p);
      }
      g.stroke(p);
    }
    if (!head) {
      for (const x of [208, 304]) oval(x, 447, 42, 23, ink);
      path(
        "M168 370 L171 437 Q205 450 242 440 L256 401 L270 440 Q310 450 342 437 L344 370Z",
        "#525675",
      );
      const left = c.pose === "欢呼",
        right = left || c.pose === "挥手";
      oval(left ? 88 : 137, left ? 244 : 359, 24, 27, c.skin);
      oval(right ? 424 : 375, right ? 244 : 359, 24, 27, c.skin);
      const armL = left
        ? "Q148 303 106 254 L69 289 Q120 350 179 337"
        : "Q132 295 106 347 L157 365 L179 337";
      const armR = right
        ? "Q392 350 443 289 L406 254 Q364 303 322 274"
        : "L355 365 L406 347 Q380 295 322 274";
      path("M190 274 " + armL + " L164 395 Q256 420 348 395 L333 337 " + armR + "Z", c.shirt);
      path(
        "M227 340 L246 341 L256 322 L266 341 L286 340 L271 357 L276 376 L256 365 L236 376 L241 357Z",
        "#ffea9b",
      );
      return;
    }
    if (c.cut === "双髻") for (const x of [113, 399]) oval(x, 100, 55, 54, c.hair);
    if (c.cut === "长发") {
      g.beginPath();
      g.roundRect(83, 77, 346, 273, 77);
      fill(c.hair);
    }
    oval(256, 155, 170, 130, c.hair);
    for (const x of [101, 411]) oval(x, 214, 31, 32, c.skin);
    oval(256, 194, 154, 120, c.skin);
    path(
      "M92 182 Q67 37 239 24 Q417 11 424 186 Q363 171 329 100 Q290 153 220 156 L239 119 Q166 179 92 182Z",
      c.hair,
    );
    g.strokeStyle = "#ffffff55";
    path("M159 87 Q183 61 219 60");
    g.strokeStyle = ink;
    for (const x of [186, 326]) {
      oval(x, 247, 27, 12, "#ef859577", false);
      if (c.mood === 5 || c.mood === 0 || (c.mood === 7 && x === 326))
        path(`M${x - 20} 219 q20 ${c.mood === 5 ? 20 : -31} 40 0`);
      else {
        oval(x, 211, 13, c.mood === 6 ? 24 : 18, ink, false);
        oval(x - 4, 204, 4, 5, "#fff", false);
      }
      if (c.mood === 3 || c.mood === 4)
        path(`M${x - 20} 177 l40 ${(x === 186 ? 1 : -1) * (c.mood === 3 ? 13 : -13)}`);
      if (c.mood === 4) oval(x, 247, 8, 17, "#81dfff", false);
      if (c.mood === 1) {
        g.fillStyle = "#ff578a";
        g.font = "bold 46px Arial";
        g.fillText("♥", x - 15, 225);
      }
    }
    if (c.mood === 6 || c.mood === 2) oval(256, 258, 12, c.mood === 6 ? 19 : 9, "#fa8a89");
    else
      path(
        c.mood === 3 || c.mood === 4 ? "M234 267 Q256 246 278 267" : "M230 251 Q256 280 282 251",
      );
  });
}
export async function customSource(c, ms) {
  const layer = (id, bitmap) => ({
    id,
    type: "rect",
    part: "trace",
    fill: "#fff",
    bitmap,
    x: 0,
    y: 0,
    width: 512,
    height: 512,
    pivotY: 290,
  });
  const layers = c.photo
    ? [layer("照片", await photoData(c.photo))]
    : [layer("身体", portrait(c, false)), layer("脸部", portrait(c, true))];
  const amount = (c.power ?? 100) / 100;
  const [angle, dy] = [
    [4, -18],
    [-9, -7],
    [12, -9],
    [5, 6],
    [-5, 10],
    [9, 14],
    [-6, -28],
    [8, -6],
  ][c.mood];
  const pulse = (v) => ({ from: 0, to: 0, keyframes: [{ at: 45, value: v * amount }] });
  return {
    canvas: { width: 512, height: 512 },
    layers,
    animations: [
      {
        id: moods[c.mood][0],
        start: 0,
        duration: ms,
        ease: "inOutSine",
        targets: [layers.at(-1).id],
        props: { rotate: pulse(angle), y: pulse(dy) },
      },
    ],
  };
}
export function portraitPreview(c) {
  return portrait(c, true);
}
