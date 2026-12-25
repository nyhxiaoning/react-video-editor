import { tabbyArt } from "./tabby-art.mjs";
import { realisticArt } from "./realistic-art.mjs";
// Built-in part drawings are generated locally. Projects store the part key,
// position, dimensions and tint, so the same JSON works at any output size.
function repeated(count, draw) {
  return Array.from({ length: count }, (_, i) => draw(i)).join("");
}

function radial(count, geometry, phase = 0) {
  return repeated(
    count,
    (i) => `<g transform="rotate(${phase + (i * 360) / count} 100 100)">${geometry}</g>`,
  );
}

function steelDefs(tint) {
  return `<defs>
    <linearGradient id="metal" x2=".72" y2="1">
      <stop stop-color="#f2fafc"/><stop offset=".15" stop-color="${tint}"/>
      <stop offset=".39" stop-color="#587080"/><stop offset=".55" stop-color="#d6e1e6"/>
      <stop offset=".72" stop-color="${tint}"/><stop offset="1" stop-color="#384c5a"/>
    </linearGradient>
    <linearGradient id="tube" x2="0" y2="1">
      <stop stop-color="#293641"/><stop offset=".1" stop-color="${tint}"/>
      <stop offset=".25" stop-color="#f6fbff"/><stop offset=".4" stop-color="#b1c5d1"/>
      <stop offset=".58" stop-color="${tint}"/><stop offset=".87" stop-color="#324452"/>
      <stop offset="1" stop-color="#97acba"/>
    </linearGradient>
    <linearGradient id="body" x2=".35" y2="1">
      <stop stop-color="#c6d9df"/><stop offset=".09" stop-color="${tint}"/>
      <stop offset=".54" stop-color="${tint}"/><stop offset=".98" stop-color="#182832"/>
    </linearGradient>
    <linearGradient id="dark" x2="0" y2="1">
      <stop stop-color="#060e16"/><stop offset=".55" stop-color="#263946"/><stop offset="1" stop-color="#0d171f"/>
    </linearGradient>
    <radialGradient id="ball" cx=".33" cy=".28" r=".74">
      <stop stop-color="white"/><stop offset=".22" stop-color="#d3e4ea"/><stop offset=".57" stop-color="${tint}"/>
      <stop offset=".9" stop-color="#20313d"/><stop offset="1" stop-color="#86969f"/>
    </radialGradient>
    <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse">
      <path d="M0 6L6 0" stroke="#afcfdb" stroke-opacity=".55"/>
    </pattern>
  </defs>`;
}

function bolt(x, y, r = 5) {
  return `<g transform="translate(${x} ${y}) scale(${r / 5})">
    <circle r="5" fill="#0c1721" stroke="#c3d3d7" stroke-width=".65"/>
    <circle r="4.1" fill="url(#metal)"/><path d="M-2.4 0L-1.2 -2H1.2L2.4 0L1.2 2H-1.2Z" fill="#19232b"/>
  </g>`;
}

function ring(radius, width, fill = "url(#metal)") {
  return `<circle cx="100" cy="100" r="${radius}" stroke="${fill}" stroke-width="${width}" fill="none"/>`;
}

function plate(w, h, r = 4) {
  return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${r}" fill="url(#body)" stroke="#17222b" stroke-width="2"/>
  <rect x="2.5" y="2.5" width="${w - 5}" height="${h - 5}" rx="${r}" fill="none" stroke="#e4f3ff" stroke-opacity=".45"/>`;
}

function gearFace(teeth) {
  const pitch = (100 * teeth) / (teeth + 2);
  const root = pitch - (2.4 * pitch) / teeth;
  const flank = [
    [-0.5, root],
    [-0.34, root],
    [-0.29, root + 1],
    [-0.245, pitch],
    [-0.155, 99],
    [0.155, 99],
    [0.245, pitch],
    [0.29, root + 1],
    [0.34, root],
  ];
  const points = repeated(
    teeth,
    (i) =>
      flank
        .map(([f, r]) => {
          const a = ((i + f) * Math.PI * 2) / teeth;
          return (100 + r * Math.cos(a)).toFixed(2) + "," + (100 + r * Math.sin(a)).toFixed(2);
        })
        .join(" ") + " ",
  );
  return `<polygon points="${points}" fill="url(#metal)" stroke="#17232c" stroke-width="1.6" stroke-linejoin="round"/>
    <polygon points="${points}" transform="translate(2 2) scale(.98)" fill="none" stroke="#effaff" stroke-opacity=".7"/>
    ${ring(root - 5, 2, "#435965")}${ring(root - 8, 1, "#dce9ee")}
    ${ring(root - 12, 5, "#485a65")}
    ${radial(6, '<path d="M135 100Q135 94 149 84Q158 79 159 91V109Q158 121 149 116Q135 106 135 100" fill="url(#dark)" stroke="#e1eef3" stroke-width="1.3"/>' + bolt(144, 126, 4))}
    ${ring(31, 3, "#2e414e")}${ring(28, 3)}`;
}

function drawing(key, w, h, tint) {
  const fixed = (width, height, content) => ({ width, height, content });
  const round = (content) => fixed(200, 200, content);
  const box = (content) => fixed(w, h, content);
  switch (key) {
    case "roadWheel":
    case "motorWheel": {
      const motor = key === "motorWheel";
      const spokes = motor
        ? radial(
            5,
            `<path d="M104 94Q130 72 174 79L175 85Q132 84 116 101L175 110V117L103 107Z" fill="url(#body)" stroke="#7e8b96"/>`,
          )
        : radial(
            14,
            '<path d="M107 98L182 78M108 102L182 122" stroke="#a6b6bf" stroke-width=".85"/>',
          );
      const rim = motor ? 75 : 86;
      return round(`${ring(motor ? 87 : 95, motor ? 24 : 9, "#070e13")}${ring(98, 1, "#78858c")}
        ${ring(motor ? 89 : 94, motor ? 13 : 4, "#26333b")}${ring(motor ? 84 : 93, 1, "#4e5c64")}
        ${radial(motor ? 60 : 90, '<path d="M195 95L198 99" stroke="#55646b" stroke-width=".8"/>')}
        ${ring(rim, 8, "#2b3a46")}${ring(rim + 3, 1.6, tint)}${ring(rim - 4, 1, "#8a9da3")}
        ${spokes}${ring(14, 12)}${ring(6, 5, "#1a282f")}
        <path d="M37 34A91 91 0 0 1 82 11" stroke="white" stroke-width="2" opacity=".7" fill="none"/>`);
    }
    case "brakeDisc":
      return round(`${ring(83, 29)}${ring(61, 7, "#4a5257")}${ring(26, 18)}
      ${radial(6, '<path d="M115 87L151 48L160 58L120 107Z" fill="url(#metal)"/>' + bolt(143, 100, 4))}
      ${radial(20, '<circle cx="188" cy="96" r="3.2" fill="#1c282e"/><circle cx="178" cy="104" r="2.8" fill="#29363e"/>')}`);
    case "bikeFrame":
      return fixed(
        572,
        252,
        `
      <path d="M12 231L158 58L394 34L414 96L216 240Z" fill="none" stroke="#101d23" stroke-width="16" stroke-linejoin="round"/>
      <path d="M12 231L158 58L394 34L414 96L216 240Z" fill="none" stroke="url(#body)" stroke-width="11" stroke-linejoin="round"/>
      <path d="M148 49L164 42L231 242H206ZM156 49L406 19L427 93L221 249L208 228L398 84L385 44L160 67Z" fill="url(#body)" stroke="#bfe3df" stroke-width="1.6"/>
      <path d="M221 230L398 95M168 52L392 27" stroke="#d7f7fa" stroke-width="3"/>
      <path d="M396 33Q418 120 478 170L552 231" stroke="#172831" stroke-width="20" fill="none"/>
      <path d="M396 33Q418 120 478 170L552 231" stroke="url(#body)" stroke-width="14" fill="none"/>
      <path d="M406 32Q486 80 431 136L503 192M143 63Q78 99 27 195" stroke="#778793" stroke-width="2.5" fill="none"/>
      <path d="M505 198l16 -14 16 21 -16 13ZM14 198l13 -11 14 16 -12 12Z" fill="#1a2831" stroke="#7a929e" stroke-width="1.5"/>
      <path d="M367 127L294 182" stroke="#141e27" stroke-width="7"/>
      <g transform="translate(286 109) rotate(-37)"><rect width="30" height="68" rx="9" fill="url(#metal)"/><path d="M2 6L8 -4H22L28 6M0 28H30V45H0Z" fill="#203342"/></g>
      ${bolt(12, 231, 9)}${bolt(552, 231, 9)}`,
      );
    case "bikeSeat":
      return fixed(
        130,
        104,
        `
      <path d="M85 104L61 33L36 20H94L61 33" stroke="url(#metal)" stroke-width="12" fill="none"/>
      <path d="M4 3Q31 1 53 9L121 10Q130 17 120 20L51 27Q6 28 4 3" fill="#182731" stroke="#809298" stroke-width="2"/>
      <path d="M7 5Q61 16 121 12" fill="none" stroke="${tint}" stroke-width="3"/>${bolt(62, 33, 6)}`,
      );
    case "dropBar":
      return fixed(
        138,
        118,
        `
      <path d="M26 77L11 22L101 15Q140 34 109 79L73 97" fill="none" stroke="#0b151e" stroke-width="19"/>
      <path d="M26 77L11 22L101 15Q140 34 109 79L73 97" fill="none" stroke="url(#metal)" stroke-width="11"/>
      <path d="M95 14L123 1L131 9L118 42L129 83Q120 80 109 45Z" fill="url(#body)" stroke="#0b1e24"/>
      <path d="M65 19L97 16M76 94L97 83" stroke="#182933" stroke-width="15"/>`,
      );
    case "chain":
      return fixed(
        285,
        97,
        `
      <path d="M22 25L229 4A43 43 0 1 1 229 90L35 87L13 52Q3 33 22 25Z" fill="none" stroke="#0c151d" stroke-width="6"/>
      <path d="M22 25L229 4A43 43 0 1 1 229 90L35 87L13 52Q3 33 22 25Z" fill="none" stroke="#cbd6d8" stroke-width="3.5" stroke-dasharray="5 1.5"/>
      ${bolt(23, 40, 12)}${bolt(36, 81, 9)}<path d="M23 41L36 81" stroke="#8d9fa7" stroke-width="7"/>`,
      );
    case "counterweight":
      return round(`
      <path d="M67 28Q100 -3 133 28L145 100L188 133A94 94 0 0 1 12 133L55 100Z" fill="url(#metal)" stroke="#14232c" stroke-width="4"/>
      <path d="M35 132Q100 194 165 132L172 138Q100 219 28 138Z" fill="url(#dark)"/>
      ${ring(33, 9, "#263442")}${bolt(100, 100, 27)}${bolt(66, 142, 7)}${bolt(134, 142, 7)}`);
    case "belt":
      return fixed(
        180,
        470,
        `
      <path d="M10 90A80 80 0 1 1 170 90L130 420A40 40 0 0 1 50 420Z" fill="none" stroke="#303f4c" stroke-width="11"/>
      <path d="M10 90A80 80 0 1 1 170 90L130 420A40 40 0 0 1 50 420Z" fill="none" stroke="url(#metal)" stroke-width="6" stroke-dasharray="3 4"/>`,
      );
    case "deskFoot":
      return box(`
      <path d="M2 20L28 8L60 6L64 1H${w - 64}L${w - 60} 6L${w - 28} 8L${w - 2} 20V24H2Z" fill="url(#body)" stroke="#172329" stroke-width="2"/>
      <path d="M9 19H${w - 9}" stroke="#a3bac5" stroke-width="2"/>
      <path d="M13 26H39M${w - 39} 26H${w - 13}" stroke="#080d11" stroke-width="5"/>${bolt(63, 12, 4)}${bolt(w - 63, 12, 4)}`);
    case "driveCase":
      return box(`${plate(w, h, 7)}
      <rect x="12" y="5" width="${w - 24}" height="${h - 10}" rx="4" fill="url(#metal)"/>
      ${repeated(Math.floor((w - 62) / 8), (i) => `<path d="M${32 + 8 * i} 10v${h - 20}" stroke="#324551" stroke-width="4"/>`)}
      ${bolt(19, 12, 4)}${bolt(w - 19, 12, 4)}${bolt(19, h - 12, 4)}${bolt(w - 19, h - 12, 4)}`);
    case "motorFrame":
      return fixed(
        610,
        274,
        `
      <path d="M9 255L235 192L412 55L172 91L278 193L300 82L352 118L398 61" stroke="#111923" stroke-width="21" fill="none" stroke-linejoin="round"/>
      <path d="M9 255L235 192L412 55L172 91L278 193L300 82L352 118L398 61" stroke="url(#body)" stroke-width="15" fill="none" stroke-linejoin="round"/>
      <g transform="translate(134 126) rotate(-28)">
        <rect width="21" height="102" fill="url(#metal)" stroke="#12202b"/>
        ${repeated(9, (i) => `<path d="M-4 ${5 + i * 9}l30 8" stroke="#dfa955" stroke-width="6"/>`)}
      </g>
      <path d="M12 246L230 182L216 216L13 265Z" fill="url(#metal)" stroke="#1c2833" stroke-width="2"/>
      <path d="M16 96L132 60L254 100L181 141L46 108Z" fill="#303d49" stroke="#98a9b5" stroke-width="2"/>
      <path d="M14 75L71 50L141 57Q178 88 238 80L250 93L151 98L84 78Z" fill="#151d26" stroke="#727e87" stroke-width="2"/>
      <path d="M12 77L76 68L182 97L115 103L20 90Z" fill="url(#body)"/>
      <path d="M187 89Q219 84 243 43Q272 5 346 26Q404 35 414 65L363 115L255 106Z" fill="url(#body)" stroke="#131e27" stroke-width="3"/>
      <path d="M224 79L269 35Q321 18 382 46L281 45Z" fill="white" opacity=".36"/>
      <path d="M86 65L148 80L182 83M277 32H309" fill="none" stroke="#9fabaf" stroke-width="4"/>
      <path d="M244 93L277 66L351 54L312 74Z" fill="#f4d9c6" opacity=".9"/>
      <path d="M256 87L371 70L331 100Z" fill="#233340"/><path d="M14 75L52 75" stroke="#ff6146" stroke-width="7"/>
      ${bolt(9, 255, 12)}${bolt(232, 202, 14)}${bolt(172, 96, 8)}${bolt(411, 62, 8)}`,
      );
    case "motorFork":
      return fixed(
        222,
        290,
        `
      <path d="M1 75L59 59L87 99L37 120L4 110Z" fill="url(#dark)" stroke="#758c98" stroke-width="3"/>
      <path d="M1 79L61 66L74 93L1 106Z" fill="url(#metal)"/>
      <path d="M4 19Q58 36 27 82Q20 101 8 112" stroke="#495762" stroke-width="5" fill="none"/>
      <path d="M21 24L66 28L166 270" stroke="#19242c" stroke-width="27" fill="none"/>
      <path d="M21 24L66 28L166 270" stroke="url(#metal)" stroke-width="19" fill="none"/>
      <path d="M69 29L125 166" stroke="${tint}" stroke-width="23"/>
      <path d="M69 29L125 166" stroke="#ffdfaa" stroke-width="6"/>
      <path d="M63 203Q99 125 216 142L202 153Q133 142 92 206Z" fill="#364651" stroke="#9babb0"/>
      <path d="M59 9L109 13L137 70L100 95L73 59Z" fill="url(#body)" stroke="#101923" stroke-width="3"/>
      <path d="M100 43L126 48L134 66L110 79Z" fill="#b1efff" stroke="white" stroke-width="3"/>
      <path d="M145 227L117 241L124 276L150 273Z" fill="#c88c55" stroke="#213443" stroke-width="3"/>${bolt(129, 249, 5)}${bolt(133, 264, 5)}
      <path d="M86 101L110 91M98 129L121 119M116 173L139 163" stroke="#28313b" stroke-width="8"/>
      <path d="M10 18L49 26" stroke="#101820" stroke-width="16"/>${bolt(166, 270, 12)}${bolt(88, 85, 8)}`,
      );
    case "motorPower":
      return fixed(
        394,
        200,
        `
      <path d="M307 25L379 58L334 164L214 166L176 73L235 34L266 94Z" fill="url(#body)" stroke="#101b21" stroke-width="6"/>
      ${repeated(7, (i) => `<path d="M${162 + 4 * i} ${60 + 8 * i}l73 -32M${302 - 3 * i} ${24 + 9 * i}l74 31" stroke="url(#metal)" stroke-width="6"/>`)}
      <path d="M339 85Q407 159 323 178H204L32 133" stroke="#131b23" stroke-width="26" fill="none"/>
      <path d="M339 85Q407 159 323 178H204L32 133" stroke="url(#metal)" stroke-width="19" fill="none"/>
      <path d="M8 104L156 135L183 163L146 168L5 137Z" fill="url(#tube)" stroke="#15202b" stroke-width="2"/>
      <path d="M21 108L16 140M135 132L126 161" stroke="#444d59" stroke-width="9"/>
      ${bolt(186, 89, 7)}${bolt(344, 96, 8)}`,
      );
    case "wingL":
    case "wingR":
      return fixed(
        400,
        240,
        `<g transform="${key === "wingL" ? "translate(400 0) scale(-1 1)" : ""}">
      <path d="M4 4L383 161L398 141L395 206L5 135Z" fill="url(#body)" stroke="#a6c4d6" stroke-width="2"/>
      <path d="M6 13L385 167L382 177L6 35Z" fill="#dbeaf4" opacity=".8"/>
      <path d="M8 112L380 190M12 88L381 185M40 32L48 143M194 91L198 170M298 133L302 187" fill="none" stroke="#3b5262" stroke-width="2"/>
      <path d="M377 160L398 141L395 206L380 196Z" fill="#d78641"/>
      ${repeated(12, (i) => `<path d="M${22 + 30 * i} ${22 + 12 * i}l4 ${110 - 7 * i}" stroke="#28485e" stroke-opacity=".52"/>`)}
      </g>`,
      );
    case "airframe":
      return fixed(
        104,
        568,
        `
      <path d="M52 1C21 7 6 51 6 100V383Q8 466 45 564H59Q96 466 98 383V100C98 51 83 7 52 1" fill="url(#metal)" stroke="#243b4b" stroke-width="2"/>
      <path d="M51 7C26 13 18 74 18 102V387L47 542L33 378V88Q34 40 51 7" fill="#fff" opacity=".47"/>
      <path d="M16 66L31 48L51 45L73 48L88 66L82 78L67 64L51 61L35 64L22 78Z" fill="#132b40" stroke="#496b7c"/>
      <path d="M52 44V62M31 46L36 64M74 46L67 64" stroke="#dfeaf2" stroke-width="3"/>
      ${repeated(31, (i) => `<path d="M10 ${104 + i * 9}h5M89 ${104 + i * 9}h5" stroke="#273e53" stroke-width="4"/>`)}
      ${repeated(7, (i) => `<path d="M14 ${90 + i * 53}Q52 ${97 + i * 53} 90 ${90 + i * 53}" stroke="#5c7381" stroke-width=".9" fill="none"/>`)}
      <path d="M46 481L52 382L59 481L55 551H48Z" fill="url(#body)" stroke="#364753"/>`,
      );
    case "tailplane":
      return fixed(
        320,
        112,
        `<path d="M5 78L155 3H165L315 78V100L160 67L5 100Z" fill="url(#metal)" stroke="#304453" stroke-width="2"/>
      <path d="M6 89L160 52L313 89M9 78L159 14L310 78" fill="none" stroke="#456072" stroke-width="2"/>`,
      );
    case "wood":
      return fixed(
        850,
        43,
        `${plate(850, 43, 6)}
      ${repeated(12, (i) => `<path d="M5 ${4 + i * 3}Q180 ${i * 3} 283 ${6 + i * 3}T660 ${i * 3 + 4}L846 ${3 + i * 3}" fill="none" stroke="${i % 3 ? "#633915" : "#fbe4ab"}" opacity=".38"/>`)}
      <path d="M6 34H844" stroke="#ffdaa9" stroke-width="2"/>`,
      );
    case "monitor":
      return fixed(
        240,
        134,
        `${plate(240, 134, 9)}
      <rect x="7" y="7" width="226" height="116" rx="3" fill="url(#dark)"/>
      <path d="M10 9H203L49 120H10Z" fill="#a6cbda" opacity=".1"/>
      <path d="M108 129H132" stroke="#afc4ce" stroke-width="2"/>`,
      );
    case "crankArm":
      return fixed(
        44,
        212,
        `
      <path d="M9 19L16 184H28L35 19Z" fill="url(#metal)" stroke="#1c2a31" stroke-width="2"/>
      <path d="M19 31H25L24 170H20Z" fill="#415769"/>${bolt(22, 21, 15)}${bolt(22, 191, 20)}`,
      );
    case "plug":
      return fixed(
        24,
        66,
        `<path d="M9 2H15V63H9Z" fill="url(#metal)"/><rect x="5" y="9" width="14" height="34" rx="4" fill="#e1e6e6"/>
      ${repeated(5, (i) => `<rect x="3" y="${10 + i * 5}" width="18" height="3" rx="1" fill="#b8bdc1"/>`)}
      <rect x="1" y="41" width="22" height="10" rx="2" fill="url(#metal)"/>`,
      );
    case "flame":
      return fixed(
        88,
        52,
        `<defs><radialGradient id="glow"><stop stop-color="#fffee7"/><stop offset=".46" stop-color="#ffad43"/><stop offset="1" stop-color="#f85012" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="44" cy="26" rx="44" ry="26" fill="url(#glow)"/>`,
      );
    case "pistonHead":
      return fixed(
        90,
        72,
        `<path d="M2 1H88V69H70Q45 44 20 69H2Z" fill="url(#metal)" stroke="#1e2c33" stroke-width="2"/>
      ${repeated(3, (i) => `<path d="M2 ${8 + 6 * i}H88" stroke="#263741" stroke-width="3"/>`)}
      ${bolt(45, 43, 13)}`,
      );
    case "wheel24":
      return round(gearFace(24));
    case "wheel16":
      return round(gearFace(16));
    case "tooth":
      return fixed(
        32,
        24,
        `<path d="M1 1L14 2L30 6V18L14 22L1 23Z" fill="url(#tube)" stroke="#435560"/>
      <path d="M3 3L14 4L29 7V17" fill="none" stroke="white" stroke-opacity=".7"/>`,
      );
    case "gearRim":
      return round(`${ring(87, 24)}${ring(98, 2, "#cedee5")}${ring(78, 4, "#43555f")}
      ${ring(81, 1, "#fcffff")}${ring(93, 1, "#405564")}${radial(12, bolt(187, 100, 3.8), 15)}`);
    case "spoke":
      return fixed(
        65,
        26,
        `<path d="M0 0L12 3L54 6L65 2V24L54 20L12 23L0 26Z" fill="url(#tube)" stroke="#25323d"/>
      <path d="M12 8L53 10V16L12 18Z" fill="#344955" opacity=".7"/>`,
      );
    case "shaft":
      return round(`${ring(79, 39)}${ring(64, 9, "#344655")}${ring(57, 9)}
      <circle cx="100" cy="100" r="53" fill="url(#dark)"/><path d="M87 51V29H113V51" fill="#0b161f" stroke="#425464" stroke-width="3"/>
      ${radial(4, bolt(180, 100, 9), 45)}`);
    case "casing":
      return round(`${ring(90, 19, "url(#body)")}${ring(98, 2, "#c7dde7")}${ring(84, 5)}
      ${ring(74, 14, "url(#dark)")}${ring(68, 1.5, "#586c75")}
      ${radial(16, bolt(191, 100, 3.6))}${radial(36, '<path d="M173 97L179 101" stroke="#627785" stroke-width="1.5"/>')}`);
    case "blade":
      return fixed(
        70,
        40,
        `<path d="M1 3Q27 28 64 5L69 24Q33 51 1 15Z" fill="url(#metal)" stroke="#0f1e2b" stroke-width="1.4"/>
      <path d="M2 6Q30 30 65 8L67 15Q31 40 2 10Z" fill="#fff" opacity=".52"/>
      <path d="M3 15Q32 43 68 21L69 24Q33 51 3 15" fill="#142937" opacity=".7"/>`,
      );
    case "spinner":
      return round(`${ring(88, 22)}${ring(75, 5, "#172733")}
      <circle cx="100" cy="100" r="73" fill="url(#ball)"/>${radial(8, bolt(187, 100, 6))}
      <path d="M99 100C65 83 142 45 148 119Q142 84 117 90T99 100" fill="#eee9d8"/>`);
    case "race":
      return round(`${ring(90, 19)}${ring(98, 2, "#f1f5fa")}${ring(81, 3, "#1e313d")}
      ${ring(78, 4)}${ring(61, 30, "url(#dark)")}${ring(92, 1, "#627988")}`);
    case "innerRace":
      return round(`${ring(78, 42)}${ring(96, 4, "#e0edf2")}${ring(60, 7, "#223947")}
      ${ring(54, 7)}${ring(76, 2, "#415864")}${bolt(185, 100, 6)}`);
    case "ball":
      return round(
        '<circle cx="100" cy="100" r="98" fill="url(#ball)" stroke="#0d1b27" stroke-width="3"/>',
      );
    case "supplyLine":
      return fixed(
        674,
        74,
        `
      <path d="M493 13H480Q472 13 472 21V57Q472 66 462 66H22Q12 66 12 56V44M644 13H658Q666 13 666 21V56" stroke="#07121c" stroke-width="12" stroke-linecap="round" fill="none"/>
      <path d="M493 13H480Q472 13 472 21V57Q472 66 462 66H22Q12 66 12 56V44M644 13H658Q666 13 666 21V56" stroke="${tint}" stroke-width="8" fill="none"/>
      <path d="M493 11H480Q470 11 470 21V57Q470 64 462 64H22Q14 64 14 56V44M644 11H658Q668 11 668 21V56" stroke="#e8d7b1" stroke-width="1.5" fill="none"/>
      <rect x="2" y="42" width="20" height="10" rx="2" fill="url(#metal)"/>
      <rect x="657" y="51" width="18" height="12" rx="2" fill="url(#metal)"/>
      ${repeated(4, (i) => `<rect x="${72 + i * 110}" y="59" width="11" height="14" rx="2" fill="url(#metal)" stroke="#202e38"/>`)}`,
      );
    case "barrel":
      return box(`${plate(w, h, 6)}
      <rect x="10" y="8" width="${w - 20}" height="${h - 16}" rx="3" fill="url(#dark)" stroke="#afc6d2"/>
      <path d="M12 11H${w - 12}M12 ${h - 11}H${w - 12}" stroke="#658297" stroke-width="2"/>
      <rect x="15" y="1" width="${w - 30}" height="6" fill="url(#hatch)"/>
      <rect x="15" y="${h - 7}" width="${w - 30}" height="6" fill="url(#hatch)"/>
      ${bolt(6, 7, 3.5)}${bolt(6, h - 7, 3.5)}`);
    case "chrome":
      return fixed(
        100,
        20,
        '<rect x=".3" y=".5" width="99.4" height="19" rx="1" fill="url(#tube)" stroke="#09131a"/>',
      );
    case "port":
      return fixed(
        26,
        80,
        `${plate(26, 80)}${bolt(13, 10)}${bolt(13, 70)}
      <path d="M1 25H25M1 55H25" stroke="#10202d" stroke-width="3"/>
      <rect y="33" width="26" height="14" fill="url(#tube)"/>`,
      );
    case "collar":
      return fixed(
        30,
        60,
        `<rect x=".5" y="1" width="29" height="58" rx="3" fill="url(#tube)" stroke="#112432"/>
      <path d="M8 2V58M22 2V58" stroke="#243543" stroke-width="3"/><path d="M10 2V58M24 2V58" stroke="#ddd"/>`,
      );
    case "rail":
      return box(`<rect y="0" width="${w}" height="${h}" fill="url(#tube)" rx="3"/>
      <path d="M1 3H${w}M1 ${h - 4}H${w}" stroke="#263943" stroke-width="2"/>
      ${repeated(Math.floor(w / 28), (i) => bolt(14 + 28 * i, h / 2, 3.7))}`);
    case "carriage":
      return fixed(
        70,
        48,
        `${plate(70, 48)}
      <path d="M6 2V46M64 2V46" stroke="#161e29" stroke-width="5"/>
      <rect x="12" y="5" width="46" height="38" rx="3" fill="url(#metal)"/>
      ${bolt(20, 13)}${bolt(50, 13)}${bolt(20, 35)}${bolt(50, 35)}
      <rect x="29" y="19" width="12" height="10" rx="2" fill="${tint}"/>`,
      );
    case "mount":
      return fixed(
        160,
        82,
        `<path d="M3 80V59L27 56L45 41A36 36 0 0 1 115 41L133 56L157 59V80Z" fill="url(#body)" stroke="#101c25" stroke-width="2"/>
      <path d="M23 57L52 31L47 57ZM137 57L108 31L113 57Z" fill="url(#metal)"/>
      <circle cx="80" cy="38" r="28" fill="url(#dark)" stroke="url(#metal)" stroke-width="7"/>
      <path d="M4 61H156" stroke="#c3d4dc" stroke-width="2"/>${bolt(16, 70, 7)}${bolt(144, 70, 7)}`,
      );
    case "valve":
      return fixed(
        72,
        68,
        `${plate(72, 68, 8)}
      <rect x="7" y="20" width="58" height="30" rx="4" fill="url(#dark)" stroke="#b1c5d0"/>
      <path d="M8 38H27L33 45H39L45 38H64" stroke="url(#metal)" stroke-width="5" fill="none"/>
      ${bolt(10, 10)}${bolt(62, 10)}${bolt(10, 58)}${bolt(62, 58)}`,
      );
    case "gate":
      return fixed(
        44,
        46,
        `<rect x="18" y="8" width="8" height="33" fill="url(#metal)" stroke="#13202d"/>
      <path d="M10 35H34L28 45H16Z" fill="url(#tube)" stroke="#142630"/>
      <rect x="1" y="1" width="42" height="12" rx="4" fill="url(#body)" stroke="#13202d"/>
      <path d="M6 4H38" stroke="#fff" stroke-opacity=".5"/>`,
      );
    case "returnCoil":
      return fixed(
        66,
        18,
        `<path d="M6 15L60 8" stroke="#0e1a24" stroke-width="8" stroke-linecap="round"/>
      <path d="M6 15L60 8" stroke="url(#body)" stroke-width="6" stroke-linecap="round"/>`,
      );
    case "coil":
      return fixed(
        66,
        18,
        `<path d="M6 4L60 14" stroke="#14212b" stroke-width="8" stroke-linecap="round"/>
      <path d="M6 3L60 13" stroke="url(#metal)" stroke-width="6" stroke-linecap="round"/>`,
      );
    case "eye":
      return fixed(
        72,
        36,
        `<path d="M6 34V25H22V16A14 14 0 0 1 50 16V25H66V34Z" fill="url(#body)" stroke="#122431"/>
      <circle cx="36" cy="15" r="8" stroke="url(#metal)" stroke-width="4" fill="#111f2a"/>`,
      );
    case "sleeve":
      return fixed(
        42,
        90,
        `<rect x="1" y="1" width="40" height="88" rx="6" fill="url(#metal)" stroke="#10222e"/>
      <rect x="5" y="9" width="32" height="72" fill="url(#body)"/>
      <path d="M2 8H40M2 82H40" stroke="#11232e" stroke-width="4"/>`,
      );
    case "panel":
      return box(`${plate(w, h, 9)}
      <rect x="9" y="9" width="${w - 18}" height="${h - 18}" rx="6" fill="url(#dark)" stroke="#121c23" stroke-width="3"/>
      <rect x="13" y="13" width="${w - 26}" height="${h - 26}" rx="4" fill="#192833" stroke="#68808e"/>
      ${bolt(7, 7, 4)}${bolt(w - 7, 7, 4)}${bolt(7, h - 7, 4)}${bolt(w - 7, h - 7, 4)}`);
    case "grid":
      return box(`<defs><pattern id="fine" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M0 20V0H20" stroke="${tint}" stroke-opacity=".26" fill="none"/></pattern>
      <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
      <path d="M0 100V0H100" stroke="${tint}" stroke-opacity=".45" fill="none"/>
      <path d="M0 5V0H5M100 95V100H95" fill="none" stroke="${tint}"/></pattern></defs>
      <rect width="100%" height="100%" fill="url(#fine)"/><rect width="100%" height="100%" fill="url(#grid)"/>`);
    case "drawingFrame":
      return box(`<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="${tint}" stroke-width="2"/>
      <rect x="11" y="11" width="${w - 22}" height="${h - 22}" fill="none" stroke="${tint}"/>
      ${repeated(61, (i) => `<path d="M${16 + 20 * i} 1v${i % 5 ? 4 : 10}M${16 + 20 * i} ${h - 1}v-${i % 5 ? 4 : 10}" stroke="${tint}"/>`)}
      ${repeated(32, (i) => `<path d="M1 ${16 + 20 * i}h${i % 5 ? 4 : 10}M${w - 1} ${16 + 20 * i}h-${i % 5 ? 4 : 10}" stroke="${tint}"/>`)}
      <path d="M${w - 305} ${h - 11}v-60H${w - 11}M${w - 305} ${h - 34}H${w - 11}" stroke="${tint}" fill="none"/>`);
    case "badge":
      return box(`${plate(w, h, 5)}${bolt(8, h / 2, 3)}${bolt(w - 8, h / 2, 3)}`);
    case "led":
      return round(`<circle cx="100" cy="100" r="99" fill="url(#metal)"/>
      <circle cx="100" cy="100" r="80" fill="#091616"/><circle cx="100" cy="100" r="65" fill="${tint}"/>
      <ellipse cx="81" cy="72" rx="35" ry="21" fill="white" opacity=".6"/>`);
    case "leader":
      return fixed(
        96,
        32,
        `<path d="M1 30L29 2H96" fill="none" stroke="${tint}" stroke-width="1.6"/>`,
      );
    case "dimension":
      return box(`<path d="M1 0V28M${w - 1} 0V28M1 14H${w - 1}" stroke="${tint}"/>
      <path d="M1 14L13 10V18ZM${w - 1} 14L${w - 13} 10V18Z" fill="${tint}"/>`);
    case "segment":
      return fixed(
        8,
        14,
        `<rect width="8" height="14" rx="1.2" fill="${tint}"/><path d="M1 2H7" stroke="#fff" opacity=".45"/>`,
      );
  }
}

export function partImage(layer) {
  if (layer.part?.startsWith("tabby-")) return tabbyArt(layer.part.slice(6));
  if (layer.part?.startsWith("real-")) return realisticArt(layer.part.slice(5));
  if (layer.part === "trace") return layer.bitmap;
  if (!layer.part) return;
  const tint = /^#[a-f0-9]{6}$/i.test(layer.fill) ? layer.fill : "#89a5b6";
  const art = drawing(layer.part, Math.min(4096, layer.width), Math.min(4096, layer.height), tint);
  if (!art) return;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="none">${steelDefs(tint)}${art.content}</svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

export function partStyle(layer) {
  const image = partImage(layer);
  const transform = {
    transformOrigin:
      (layer.pivotX ?? layer.width / 2) + "px " + (layer.pivotY ?? layer.height / 2) + "px",
    rotate: (layer.phase || 0) + (layer.mountAngle || 0) + "deg",
    scale: String(layer.mountScale ?? 1),
  };
  if (!image) return transform;
  return {
    backgroundImage: 'url("' + image + '")',
    backgroundSize: "100% 100%",
    backgroundColor: "transparent",
    ...transform,
    ...([
      "wheel24",
      "wheel16",
      "casing",
      "mount",
      "barrel",
      "carriage",
      "valve",
      "badge",
      "spinner",
    ].includes(layer.part) && { filter: "drop-shadow(0 3px 3px rgba(0, 5, 10, .65))" }),
  };
}
