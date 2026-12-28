import { drawHead } from "../head-image.mjs";
import { breedOf, furOf } from "./breeds.mjs";
// Each character shares a 512px registration frame and a neck joint.
export const animals = [
  ["cat", "虎斑猫", "#dea575"],
  ["dog", "柴犬", "#ed9950"],
  ["rabbit", "白兔", "#fffbf1"],
  ["panda", "熊猫", "#fffdf6"],
  ["bear", "小熊", "#bd825b"],
  ["fox", "赤狐", "#f77b41"],
  ["frog", "青蛙", "#9ace78"],
  ["duck", "小鸭", "#ffcf54"],
  ["penguin", "企鹅", "#495065"],
  ["koala", "考拉", "#abb6c4"],
  ["pig", "小猪", "#ffb9b5"],
  ["hamster", "仓鼠", "#f2bd77"],
];
export const moods = [
  ["开心", "好耶！", "上扬的眼角配合连续两次弹跳，第二次跳得低一点。"],
  ["喜欢", "贴贴～", "向一侧歪头，靠近后停住，让爱心慢慢飘起。"],
  ["好奇", "嗯？", "先抬头，再向两边偏转，停顿时睁大双眼。"],
  ["生气", "哼！", "压低眉毛，短促左右抖动，最后停住。"],
  ["委屈", "呜呜…", "先垂下头，再让泪滴从眼角落下。"],
  ["困倦", "晚安啦", "闭眼慢慢点头，呼吸时身体轻轻起伏。"],
  ["惊讶", "哇！", "迅速向后仰，张大嘴巴，缓慢回到原位。"],
  ["得意", "交给我", "抬起下巴，眨一只眼，向旁边轻晃一下。"],
];
export const backgrounds = ["#ffe7a9", "#ffd9d5", "#daeecf", "#d4ebfc", "#e7dfff", "#fffaf2"];
export const defaults = {
  animal: 0,
  mood: 0,
  caption: "好耶！",
  bg: backgrounds[0],
  duration: 2400,
  power: 100,
};
const ink = "#382933",
  white = "#fff8ea",
  pink = "#fd8392";
export function paint(ctx, part, a, m, photo, opts = {}) {
  const [id, , baseFur] = a;
  const species = id === "cat" ? 0 : id === "dog" ? 1 : -1;
  const breed = breedOf(species, opts.breed),
    fur = furOf(species, breed, opts.fur) ?? baseFur;
  const deep = breed
    ? "#" +
      fur
        .slice(1)
        .match(/../g)
        .map((n) =>
          Math.round(parseInt(n, 16) * 0.59)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    : ink;
  const dark =
    breed && [1, 3, 5].reduce((sum, i) => sum + parseInt(fur.slice(i, i + 2), 16), 0) < 280;
  const one = (...ids) => ids.includes(id);
  const photoMode = opts.photoMode || "fill";
  const photoZoom = opts.photoZoom ?? 1;
  const photoX = opts.photoX ?? 0;
  const photoY = opts.photoY ?? 0;
  const photoShape = opts.photoShape || "circle";
  const photoBorder = opts.photoBorder ?? true;
  const photoBody = opts.photoBody ?? false;
  const photoFade = opts.photoFade ?? 1;

  function drawFittedPhoto(cx, cy, boxW, boxH, alpha = 1) {
    if (!photo) return;
    const sw = photo.naturalWidth || photo.width || boxW;
    const sh = photo.naturalHeight || photo.height || boxH;
    const scale = Math.max(boxW / sw, boxH / sh) * photoZoom;
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(photo, cx - dw / 2 + photoX, cy - dh / 2 + photoY, dw, dh);
    ctx.restore();
  }

  function shape(path, fill, w = 7, c = ink) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (w) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.stroke(path);
    }
  }
  const p = (d, ...args) => shape(new Path2D(d), ...args);
  function e(x, y, w, h, fill, line = 0, angle = 0) {
    const path = new Path2D();
    path.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    shape(path, fill, line);
  }
  function both(fn) {
    fn();
    ctx.save();
    ctx.translate(512, 0);
    ctx.scale(-1, 1);
    fn();
    ctx.restore();
  }
  ctx.lineJoin = ctx.lineCap = "round";
  const accent = one("panda", "penguin")
    ? "#404050"
    : one("cat")
      ? opts.fur
        ? deep
        : "#905837"
      : fur;
  if (part === "body") {
    if (photo && photoMode === "replace" && !photoBody) {
      e(256, 412, 118, 13, "#57321c18");
      return;
    }
    e(256, 423, 148, 16, "#57321c22");
    p("M143 399 Q138 277 256 268 Q374 277 369 399 Q370 431 256 428 Q142 431 143 399Z", fur);
    e(256, 385, 73, 39, white);
    both(() => {
      e(165, 396, 43, 28, accent, 7);
      p("M148 418l1 -10M165 422v-11", null, 4);
    });
    return;
  }
  if (part === "face") {
    const outline =
      breed === "贵宾犬"
        ? "M118 194Q88 125 165 127Q190 66 246 103Q300 65 340 119Q420 102 404 191Q459 235 417 281Q428 355 346 350Q300 401 256 378Q193 402 161 356Q78 357 96 282Q51 230 118 194Z"
        : breed === "英国短毛猫" || breed === "苏格兰折耳猫"
          ? "M256 113C376 113 444 201 435 278C431 366 347 390 256 390C165 390 81 366 77 278C68 201 136 113 256 113Z"
          : breed === "暹罗猫"
            ? "M256 129C378 129 433 207 409 288Q369 378 256 389Q143 378 103 288C79 207 134 129 256 129Z"
            : "M256 127C368 127 422 192 424 274C436 361 345 382 256 382C167 382 76 361 88 274C90 192 144 127 256 127Z";
    if (photo && photoMode === "replace") {
      if (opts.headSwap) return drawHead(ctx, photo, opts.headSwap, 256, 234, 288, fur);
      const cx = 256;
      const cy = photoBody ? 246 : 234;
      const r = photoBody ? 144 : 158;
      if (photoShape === "original") {
        const scale = (2 * r * photoZoom) / Math.max(photo.width, photo.height);
        const w = photo.width * scale,
          h = photo.height * scale;
        ctx.drawImage(photo, cx - w / 2 + photoX, cy - h / 2 + photoY, w, h);
        return;
      }
      const clipPath = new Path2D();
      if (photoShape === "face") {
        clipPath.addPath(new Path2D(outline));
      } else if (photoShape === "rounded") {
        clipPath.roundRect(cx - r, cy - r * 0.96, r * 2, r * 1.92, 54);
      } else {
        clipPath.ellipse(cx, cy, r, r, 0, 0, Math.PI * 2);
      }
      shape(clipPath, "#fffaf2", 0);
      ctx.save();
      ctx.clip(clipPath);
      drawFittedPhoto(cx, cy, r * 2, r * 2, 1);
      ctx.restore();
      if (photoBorder) {
        shape(clipPath, null, 13, "#ffffff");
        shape(clipPath, null, 7, ink);
      }
      return;
    }

    both(() => {
      if (breed === "金毛" || breed === "贵宾犬") {
        p("M178 153Q84 112 54 221Q19 336 101 344Q152 340 178 153Z", deep);
        if (breed === "贵宾犬")
          for (const [x, y] of [
            [76, 202],
            [59, 249],
            [64, 297],
            [92, 322],
          ])
            e(x, y, 31, 34, deep, 4);
        else p("M110 176Q58 236 78 303", null, 6, fur);
      } else if (breed === "柯基") {
        p("M106 231Q46 125 84 59Q122 30 209 159Z", fur);
        p("M117 181Q82 115 103 85L175 161Z", "#f5ac9b", 0);
      } else if (breed === "苏格兰折耳猫") {
        e(139, 177, 60, 49, fur, 7);
      } else if (one("cat", "dog", "fox")) {
        p(
          "M94 214 Q79 135 97 91 Q109 66 209 149L155 213Z",
          breed === "暹罗猫" || breed === "布偶猫" ? deep : fur,
        );
        p("M116 174L112 113Q132 118 171 158Z", one("fox") ? ink : "#f48f89", 0);
      } else if (one("rabbit")) {
        e(176, 143, 39, 86, fur, 7, -0.23);
        e(176, 143, 18, 63, "#f5b5ad", 0, -0.23);
      } else if (one("frog")) {
        e(159, 169, 62, 58, fur, 7);
      } else if (one("pig")) {
        p("M105 199Q45 115 165 119L184 168Z", "#ff979b");
      } else if (!one("penguin", "duck")) {
        const r = one("koala") ? 77 : 49;
        e(127, 166, r, r, accent, 8);
        e(127, 166, r * 0.64, r * 0.64, one("panda") ? "#595164" : "#eba196");
      }
    });
    if (one("duck", "penguin")) p("M237 137Q202 75 260 110Q292 64 288 131", fur);
    p(outline, photo && photoMode === "frame" ? "#fffaf2" : fur, 0);
    ctx.save();
    ctx.clip(new Path2D(outline));
    if (photo) drawFittedPhoto(256, 254, 342, 264, photoMode === "frame" ? 1 : photoFade);
    if (photo && photoMode === "frame") {
      ctx.restore();
      p(outline, null, 8);
      return;
    }
    if (breed === "暹罗猫") {
      p(
        "M114 224Q135 174 199 207Q256 236 313 207Q377 174 398 224Q393 316 256 362Q119 316 114 224Z",
        deep,
        0,
      );
    }
    if (breed === "布偶猫" || breed === "哈士奇") {
      both(() => p("M76 174Q129 96 254 130Q231 208 205 262L122 304Z", deep, 0));
      p("M256 171Q303 276 435 291L424 395H78L77 291Q209 276 256 171Z", white, 0);
    }
    if (breed === "柯基") p("M223 120Q270 212 190 306H322Q250 212 289 120Z", white, 0);
    if (breed === "狸花猫") {
      both(() => {
        p(
          "M170 127L201 117L212 184Q183 162 170 127M73 245L137 256L81 278M74 287L137 293L86 317",
          accent,
          0,
        );
      });
      p("M240 119H272L256 193Z", accent, 0);
    }
    if (one("dog", "fox", "hamster", "penguin"))
      both(() => {
        p(
          one("penguin")
            ? "M253 229Q165 141 124 264L95 387H264V226Z"
            : "M63 259Q156 246 256 323L267 392H99Z",
          white,
          0,
        );
        if (breed === "柴犬" || breed === "柯基") e(167, 211, 20, 10, white, 0, -0.26);
      });
    if (one("panda")) both(() => e(174, 260, 44, 54, accent, 0, 0.56));
    if (one("cat", "bear", "koala", "dog", "hamster")) e(256, 311, 68, 51, white);
    ctx.restore();
    p(outline, null, 8);
    if (breed === "苏格兰折耳猫")
      both(() => {
        p("M195 135Q112 88 78 164Q99 211 138 206Z", fur);
        p("M112 162L137 186L161 151", "#efa3a1", 0);
      });
    both(() => {
      e(139, 305, 27, 13, "#fc8984");
      p("M129 309l4 -8M143 309l4 -8", null, 3, "#ffe1c6");
      if (one("cat", "hamster")) p("M126 312L67 305M127 323L74 337", null, 4);
    });
    if (one("pig")) e(256, 286, 41, 24, "#ff949f", 5);
    if (one("pig")) both(() => e(240, 285, 5, 8, ink));
    else if (one("duck", "penguin")) p("M215 288Q256 253 297 288Q256 323 215 288Z", "#ff993f", 5);
    else if (one("koala")) e(256, 280, 23, 32, ink);
    else if (!one("frog", "rabbit")) p("M240 280Q256 272 272 280Q256 308 240 280", ink, 4);
    if (m === 0 || m === 6) {
      if (m === 6) e(256, 329, 19, 22, ink);
      else {
        p("M220 313Q256 325 292 313Q286 356 256 355Q226 356 220 313Z", ink, 4);
        e(256, 342, 19, 9, pink);
      }
    } else if (m === 4 || m === 3) p("M234 330Q256 307 278 330", null, 7);
    else if (m === 5) e(256, 325, 12, 9, ink);
    else p("M215 316Q231 343 256 315Q281 343 297 316", null, 6);
    return;
  }
  if (part === "eyes" || part === "rest") {
    if (photo && photoMode !== "fill") return;
    const color = one("panda") || dark ? white : ink;
    for (const side of [0, 1]) {
      ctx.save();
      if (side) {
        ctx.translate(512, 0);
        ctx.scale(-1, 1);
      }
      if (part === "rest" || m === 5) p("M148 257Q174 278 200 257", null, 10, color);
      else if (m === 0 || (m === 7 && side)) p("M148 266Q174 224 200 266", null, 11, color);
      else if (m === 1)
        p("M174 286C101 244 154 211 174 240C194 211 247 244 174 286", "#f35670", 4, color);
      else {
        const r = m === 6 ? 30 : m === 4 ? 26 : 20;
        if (["暹罗猫", "布偶猫", "哈士奇"].includes(breed))
          e(174, 260, r + 6, r + 10, "#82d9ff", 3);
        if (dark) e(174, 260, r + 3, r + 7, white);
        e(174, 260, r, r + 4, ink, one("panda") ? 4 : 0);
        if (one("panda")) e(174, 260, r, r + 4, white);
        e(168, 250, 8, 8, one("panda") ? ink : "white");
        if (m === 4) e(183, 270, 6, 6, "white");
        if (m === 3) p("M141 218L202 242", null, 11, color);
        if (m === 4 || m === 6) p("M146 220Q175 222 193 200", null, 7, color);
      }
      ctx.restore();
    }
    return;
  }
  if (part === "effect") {
    if (m === 1) p("M49 90C-36 32 25 -3 49 29C73 -3 134 32 49 90", "#ff7085", 5);
    else if (m === 4) p("M50 8Q94 73 50 83Q6 73 50 8", "#7fd4f2", 5);
    else if (m === 3)
      p(
        "M44 9Q46 42 12 40M59 9Q56 42 88 40M12 55Q44 53 44 89M59 89Q56 53 88 55",
        null,
        10,
        "#e75741",
      );
    else if ([2, 5, 6].includes(m)) {
      ctx.font = "900 84px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 9;
      const t = m === 2 ? "?" : m === 5 ? "Z" : "!";
      ctx.strokeText(t, 50, 80);
      ctx.fillStyle = white;
      ctx.fillText(t, 50, 80);
    } else p("M51 5Q55 44 91 50Q55 55 51 95Q45 55 9 50Q45 44 51 5", "#fff9cb", 5);
  }
}
