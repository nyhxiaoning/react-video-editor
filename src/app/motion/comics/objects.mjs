// Paths share a 160 × 160 artboard. User photos stay in the existing local image store.
export const objects = {
  盆栽: [
    [
      "#65af81",
      "M80 107 Q9 98 19 43 Q78 41 80 107 M81 97 Q62 45 117 15 Q149 68 81 97 M80 102 Q105 64 145 77 Q134 115 80 102",
    ],
    ["#dd895e", "M43 100 H117 L108 148 H52Z"],
    ["#ffc397", "M38 94 H122 V110 H38Z"],
  ],
  书桌: [
    ["#a96950", "M22 68 H38 V138 H22 Z M122 68 H138 V138 H122Z"],
    ["#e8a572", "M21 63 H139 V95 H21 Z M78 63 V95 M44 80 H56 M101 80 H113"],
    ["#ffdb96", "M9 53 H151 V69 H9Z"],
  ],
  台灯: [
    ["#8dbdbf", "M69 66 H88 V132 H69 Z M33 145 Q35 120 79 120 Q123 120 126 145 Z"],
    ["#fff3aa", "M59 74 Q80 121 101 74Z"],
    ["#ffc962", "M43 15 H117 L143 82 H17Z"],
  ],
  咖啡杯: [
    ["#fff6dc", "M103 76 C166 45 162 119 110 111 L109 97 C145 100 144 72 104 92Z"],
    ["#83bcb5", "M20 60 H118 Q120 138 90 138 H49 Q21 138 20 60Z"],
    ["#fff4dc", "M49 83 Q52 68 69 84 Q91 66 92 86 Q94 99 69 113 Q48 99 49 83"],
    [null, "M52 46 Q65 39 52 30 T52 12 M82 46 Q95 39 82 30 T82 12"],
  ],
  礼物盒: [
    ["#f1837a", "M24 61 H136 V143 H24Z M16 46 H144 V75 H16Z"],
    ["#ffdc73", "M68 46 H92 V143 H68 Z M80 45 C7 41 58 -23 80 45 C103 -23 151 41 80 45Z"],
  ],
  云朵: [
    ["#fff9e9", "M40 114 C-9 114 4 55 41 62 C49 11 119 26 118 68 C163 58 166 114 125 114 Z"],
    [null, "M42 96 H69"],
  ],
};
export function objectImage(name) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 480;
  const g = canvas.getContext("2d");
  g.scale(3, 3);
  g.lineWidth = 4;
  g.strokeStyle = "#392e42";
  g.lineJoin = g.lineCap = "round";
  for (const [color, d] of objects[name]) {
    const path = new Path2D(d);
    if (color) {
      g.fillStyle = color;
      g.fill(path);
    }
    g.stroke(path);
  }
  return canvas.toDataURL();
}
export function validObject(item) {
  return (
    typeof item?.name === "string" &&
    (item.photo ? typeof item.photo === "string" : Object.hasOwn(objects, item.kind))
  );
}
