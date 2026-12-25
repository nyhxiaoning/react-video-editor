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
  const [id, , fur] = a;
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
  const accent = one("panda", "penguin") ? "#404050" : one("cat") ? "#905837" : fur;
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
      "M256 127C368 127 422 192 424 274C436 361 345 382 256 382C167 382 76 361 88 274C90 192 144 127 256 127Z";
    if (photo && photoMode === "replace") {
      const cx = 256;
      const cy = photoBody ? 246 : 234;
      const r = photoBody ? 144 : 158;
      if (photoShape === "original") {
        const scale = (2 * r * photoZoom) / Math.max(photo.width, photo.height);
        const w = photo.width * scale, h = photo.height * scale;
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
      if (one("cat", "dog", "fox")) {
        p("M94 214 Q79 135 97 91 Q109 66 209 149L155 213Z", fur);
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
    if (one("cat")) {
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
        if (one("dog")) e(167, 211, 20, 10, white, 0, -0.26);
      });
    if (one("panda")) both(() => e(174, 260, 44, 54, accent, 0, 0.56));
    if (one("cat", "bear", "koala", "dog", "hamster")) e(256, 311, 68, 51, white);
    ctx.restore();
    p(outline, null, 8);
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
    const color = one("panda") ? white : ink;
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
