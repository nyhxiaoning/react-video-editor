// Draw the setting behind the actors in the same coordinate system as the exported frame.
export function scenery(g, scene, sky, light, deep) {
  if (!scene || scene === "漫画放射线") return;
  g.save();
  const rect = (x, y, w, h, fill, r = 0) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  const circle = (x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  rect(0, 0, 1120, 604, scene === "夜空" ? "#37335c" : sky);
  if (scene === "夜空" || scene === "街道") {
    const night = scene === "夜空";
    circle(943, 133, 65, "#fff6b6");
    if (night) {
      circle(919, 107, 59, "#37335c");
      for (let i = 0; i < 57; i++)
        circle((i * 293) % 1120, 20 + ((i * 57) % 340), 1 + (i % 4), "#fff5d2");
    }
    for (let i = 0; i < 10; i++) {
      const y = 245 + ((i * 97) % 180);
      rect(i * 116 - 8, y, 110, 610 - y, night ? "#232844" : i % 2 ? light : deep, 5);
      for (let j = 0; j < 3; j++)
        for (let k = y + 23; k < 570; k += 52)
          rect(i * 116 + j * 32 + 3, k, 19, 27, night ? "#fddc91" : "#fff5e3", 2);
    }
  } else if (scene === "公园") {
    circle(920, 122, 66, "#ffdf66");
    for (const x of [90, 600, 783])
      for (let i = 0; i < 3; i++) circle(x + i * 40, 154 + (i % 2) * 19, 33, "#fff9eb");
    rect(0, 478, 1120, 126, "#87bd78");
    for (const x of [50, 552, 1055]) {
      rect(x - 15, 320, 30, 242, "#89644a", 6);
      circle(x, 282, 110, "#559b71");
      circle(x - 38, 255, 72, "#84bd75");
    }
  } else {
    rect(0, 440, 1120, 165, light);
    rect(0, 433, 1120, 10, deep);
    if (scene === "教室") {
      rect(96, 55, 928, 328, "#a56843", 8);
      rect(111, 70, 898, 298, "#377066", 5);
      rect(130, 350, 96, 10, "#fff6d7");
    } else {
      rect(57, 62, 457, 304, "#fff9ea", 10);
      for (const x of [75, 293]) for (const y of [80, 220]) rect(x, y, 201, 128, "#a5d9ed");
      rect(786, 68, 273, 365, "#906247", 6);
      for (let i = 0; i < 3; i++) {
        rect(802, 85 + i * 114, 240, 97, "#694831");
        for (let j = 0; j < 7; j++)
          rect(810 + j * 32, 103 + i * 114, 26, 79, [light, "#ffdf95", "#86beb9", sky][j % 4], 3);
      }
      if (scene === "办公室") {
        rect(464, 303, 244, 148, "#3b4652", 9);
        rect(476, 315, 220, 125, "#a5c7d7", 4);
        rect(562, 450, 48, 53, "#536170");
        rect(20, 488, 1080, 39, "#a4734a", 7);
      } else {
        rect(102, 380, 916, 211, deep, 48);
        rect(58, 460, 1004, 122, light, 42);
      }
    }
  }
  g.restore();
}
