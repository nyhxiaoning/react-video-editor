// Illustration coordinates are local to each joint. The reference photos stay private.
export function tabbyArt(key) {
  const dark = "#483331",
    cream = "#fff0d8",
    stripe = "#624338";
  const p = (d, fill = dark, stroke = "none", width = 0) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const line = (d, c = dark, w = 5) => p(d, "none", c, w);
  const oval = (x, y, rx, ry, c) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
  const mirror = (s, x = 500) => s + `<g transform="translate(${x} 0) scale(-1 1)">${s}</g>`;
  const gradient = (id, ...colors) =>
    `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
  const fur = "url(#fur)",
    belly = "url(#belly)";
  const defs =
    gradient("fur", "#dbb48a", "#bc8e69", "#966548") +
    gradient("belly", cream, "#eac29a") +
    gradient("iris", "#65845a", "#e1eb91") +
    gradient("sky", "#83c4c1", "#f6ecd1") +
    gradient("night", "#38436a", "#927daf") +
    gradient("desk", "#d89466", "#efba8a");
  const toe =
    oval(0, 0, 68, 40, dark) +
    oval(0, -3, 63, 37, belly) +
    line("M-30 29q-6 -14 0 -22M-6 34q-4 -15 2 -23", "#a07359", 4);
  const paw = (x, y) => `<g transform="translate(${x} ${y})">${toe}</g>`;
  const star = p("M0 -23Q3 -3 17 0Q3 3 0 23Q-3 3 -17 0Q-3 -3 0 -23", "#fff1ad");
  const ear =
    p("M73 200Q36 114 52 27Q56 7 78 15Q154 45 192 124Z", fur, dark, 8) +
    p("M83 152Q60 91 68 36Q106 47 158 118Z", "#995957") +
    p("M91 143Q72 95 75 51Q111 69 148 122Z", "#edac95") +
    p("M78 131l-3 -33 17 18 -4 -24 24 27 3 -14 22 31Z", cream);
  const cheek = p(
    "M40 244Q54 205 95 200L81 213Q117 195 162 211Q93 219 40 244M41 262Q79 272 112 303Q73 284 44 288M52 308Q87 303 124 325L74 337",
    stripe,
  );
  const brow = p("M116 172Q135 147 166 158L145 160L158 170Q133 164 116 172", stripe);
  const whiskers =
    line("M210 310Q133 298 30 331M201 322Q108 325 19 370M199 333Q111 350 58 396", cream, 3) +
    oval(180, 310, 4, 3, stripe) +
    oval(195, 301, 4, 3, stripe) +
    oval(198, 318, 4, 3, stripe);
  const face =
    mirror(ear) +
    p(
      "M58 226Q69 94 244 91Q419 88 442 226L459 215L453 248L472 239L455 275L470 277Q443 393 253 411Q76 401 31 277L45 276L29 241L48 248L40 216Z",
      fur,
      dark,
      8,
    ) +
    p(
      "M44 284Q115 331 163 297Q207 271 250 280Q295 271 343 299Q393 331 456 284Q417 387 250 406Q91 393 44 284",
      belly,
    ) +
    mirror(
      cheek +
        brow +
        p("M108 137Q145 109 182 103L195 166Q179 144 166 123L158 143L138 126Z", stripe) +
        p("M126 190Q153 171 185 195Q141 185 105 213Z", "#efd1a1"),
    ) +
    p("M195 98L214 95L224 145L248 114L277 144L289 95L307 99L287 192L248 141L211 192Z", stripe) +
    p("M236 94L265 94L250 111Z", stripe) +
    oval(250, 359, 47, 30, cream) +
    oval(207, 320, 56, 40, cream) +
    oval(293, 320, 56, 40, cream) +
    line("M250 312V331Q232 355 209 335M250 331Q268 355 291 335", dark, 5) +
    p("M226 295Q250 285 274 295Q270 309 250 320Q230 308 226 295", "#d78276", dark, 5) +
    line("M235 297L245 295", "#ffcec2", 4) +
    mirror(whiskers);
  const eye =
    p("M95 224Q131 190 182 208Q215 221 208 263Q176 296 126 273Q100 260 95 224", dark) +
    oval(154, 241, 46, 37, "url(#iris)") +
    oval(157, 237, 27, 36, "#211f26") +
    oval(145, 220, 10, 11, "white") +
    oval(171, 250, 5, 5, cream) +
    line("M111 220Q149 185 196 217", dark, 8);
  let w = 500,
    h = 440,
    art = "";
  if (key === "face") art = face;
  if (key === "eyes") art = mirror(eye);
  if (key === "doze")
    art = mirror(
      line("M106 238Q149 277 201 244", dark, 10) +
        line("M112 238L99 232", dark, 6) +
        oval(142, 277, 31, 8, "#e4997f"),
    );
  if (key === "squint")
    art = mirror(
      p("M99 229Q148 243 205 234Q167 308 99 229", dark) +
        p("M119 237L137 239L140 255Z", "#b9d57c") +
        p("M181 240L194 239L177 256Z", "#b9d57c"),
    );
  if (key === "body" || key === "stand") {
    w = 600;
    h = 400;
    art =
      p(
        "M50 306Q-4 157 111 94Q154 65 270 81Q485 -25 541 162Q595 363 462 369L135 366Q80 365 50 306",
        fur,
        dark,
        8,
      ) +
      p(
        "M68 134Q121 80 170 85Q111 113 130 171L99 154L86 192ZM194 83L231 82L212 157L189 125L164 151Z",
        stripe,
      ) +
      p("M189 179Q283 133 470 172L473 277Q389 363 286 305Z", belly) +
      line("M73 223Q129 225 171 279M69 271Q120 279 138 301", stripe, 20);
    if (key === "stand")
      art += mirror(
        p("M115 221Q98 285 138 369H236L249 231", fur, dark, 7) +
          p("M119 261L235 286L118 293ZM126 310L230 329L135 337Z", stripe) +
          paw(188, 356),
        632,
      );
    else art += paw(261, 328) + paw(404, 335);
  }
  if (key === "tail") {
    w = 300;
    h = 210;
    art =
      line("M264 62Q177 181 58 137", dark, 83) +
      line("M264 62Q177 181 58 137", "#b98c64", 69) +
      line("M58 137L79 142", stripe, 69) +
      p("M122 111L135 180L154 174L146 106ZM181 86L212 150L233 134L202 74Z", stripe);
  }
  if (key === "curl") {
    w = 700;
    h = 570;
    art =
      p("M57 241Q69 37 319 32Q628 13 662 288Q704 517 391 542Q52 569 57 241", fur, dark, 9) +
      oval(351, 293, 226, 171, belly) +
      p(
        "M365 35Q428 94 400 153L447 119L472 160L456 49ZM493 60L508 169L533 145L596 184L559 94ZM618 173L560 231L646 211Z",
        stripe,
      ) +
      p("M242 381Q412 305 494 221Q548 172 608 234Q730 388 504 493Q265 579 136 454Z", fur, dark, 7) +
      p(
        "M449 267Q514 280 532 345L496 322L481 364L411 289ZM575 204L554 286L616 239ZM605 319L652 290L641 353Z",
        stripe,
      ) +
      paw(205, 426);
  }
  if (key === "mitten") {
    w = 250;
    h = 150;
    art =
      p("M212 45Q233 84 196 110L69 134Q7 142 14 83Q20 41 71 44Z", fur, dark, 7) +
      p("M120 46L132 122L159 116L144 44Z", stripe) +
      paw(76, 87);
  }
  if (key === "hand") {
    w = 380;
    h = 260;
    art =
      p(
        "M378 93L245 72Q179 14 91 45L33 71Q3 85 26 106Q-1 128 26 147Q4 176 41 187Q43 207 74 207L193 194L378 242",
        "#efad87",
        dark,
        7,
      ) +
      p("M35 87Q142 16 231 81Q169 67 147 116Z", "#ffd0a8") +
      line(
        "M26 106Q75 77 120 91M26 147Q75 125 114 130M40 187L110 163M168 147Q205 143 229 113",
        "#b56e59",
        5,
      ) +
      p("M249 74L380 79V258L239 227Z", "#497d78", dark, 7) +
      line("M273 85L264 221", "#91bfa5", 8);
  }
  if (key === "heart") {
    w = h = 100;
    art =
      p("M50 91Q-12 48 11 20Q28 1 50 25Q74 0 90 21Q112 48 50 91", "#eb7667", dark, 5) +
      line("M20 34Q23 24 30 25", cream, 5);
  }
  if (key === "spark") {
    w = 40;
    h = 50;
    art = `<g transform="translate(20 25)">${star}</g>`;
  }
  if (key === "room" || key === "evening") {
    w = h = 800;
    const night = key === "evening";
    art =
      p("M0 0H800V800H0Z", night ? "#50516c" : "#f5debc") +
      p("M-15 0H545V480H-15Z", night ? "url(#night)" : "url(#sky)") +
      (night
        ? p("M94 31Q55 107 163 111Q116 171 61 115Q18 60 94 31", "#ffedbd") +
          [
            [34, 165],
            [213, 88],
            [469, 46],
            [371, 119],
          ]
            .map(([x, y]) => `<g transform="translate(${x} ${y}) scale(.55)">${star}</g>`)
            .join("")
        : oval(125, 121, 72, 72, "#fff2bc")) +
      line("M0 211H551M258 0V477M542 0V480H0", night ? "#c4a8a6" : "#fff1d5", 25) +
      p("M571 0Q583 169 525 309L576 503H800V0Z", night ? "#716287" : "#e89e78") +
      line("M626 0Q618 229 571 303M735 0Q704 231 572 316", night ? "#837398" : "#f2b694", 18) +
      p("M0 515H800V800H0Z", night ? "#877695" : "url(#desk)") +
      line(
        "M0 580H800M0 715H800M137 515L14 800M671 515L792 800",
        night ? "#776688" : "#d59065",
        4,
      ) +
      oval(688, 523, 94, 17, "#865840") +
      p(
        "M693 410Q575 355 615 317Q666 291 693 410Q664 240 731 269Q774 294 693 410Q780 292 793 353Q790 385 693 410",
        "#386960",
      ) +
      p("M618 401H764L744 513Q694 529 639 513Z", "#ffe7bf") +
      line("M630 429H754", "#dc8065", 12) +
      (night
        ? oval(395, 621, 402, 153, "#bea2aa") + oval(395, 601, 397, 144, "#edc8af")
        : p("M-15 628L549 552L820 706L171 796Z", "#b77e5b") +
          p("M-15 616L549 540L820 694L171 784Z", "#fff0d6") +
          line("M70 651L177 732M117 646L222 728M166 643L271 722", "#dacaaf", 4)) +
      oval(380, 629, 305, 65, night ? "#b38988" : "#d9b696");
  }
  if (!art) return;
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs>${defs}</defs>${art}</svg>`,
    )
  );
}
