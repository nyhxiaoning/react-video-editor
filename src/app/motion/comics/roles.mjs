import { breedOf, validFur } from "../animals/breeds.mjs";
import { person } from "./characters.mjs";
import { newRig } from "./skeleton.mjs";
import { animals } from "../animals/stickers.mjs";

const looks = {
  男性: [
    "阿远",
    "短发",
    "#393448",
    "#4889b8",
    { face: "方脸", width: 110, headSize: 94, coat: "衬衫", trousers: "#354054", shoes: "#945e42" },
  ],
  女性: [
    "小晴",
    "长发",
    "#68394a",
    "#ef917d",
    { face: "鹅蛋脸", width: 94, accessory: "发夹", trousers: "#554265", shoes: "#f6bc53" },
  ],
  小孩: [
    "豆豆",
    "双髻",
    "#473149",
    "#ffc44a",
    {
      headSize: 114,
      width: 82,
      arm: 76,
      leg: 75,
      pants: "短裤",
      coat: "条纹衫",
      trousers: "#4799a2",
    },
  ],
  老人: [
    "老周",
    "短发",
    "#e3dfda",
    "#729a82",
    {
      eye: "弯眼",
      accessory: "眼镜",
      coat: "衬衫",
      width: 103,
      arm: 93,
      leg: 90,
      trousers: "#645444",
      shoes: "#615c5f",
    },
  ],
};
export const peopleTypes = Object.keys(looks);
export function human(kind, current) {
  const [name, cut, hair, shirt, body] = looks[kind];
  const rig = newRig();
  const { skins, bases, lengths } = current?.rig.body ?? {};
  rig.body = { ...rig.body, ...body, kind, skins, bases, lengths };
  if (current) rig.clip = current.rig.clip;
  return {
    ...person,
    name,
    cut,
    hair,
    shirt,
    rig,
    headSwap: current?.headSwap,
    mood: current?.mood ?? 0,
  };
}
export const petName = (i) => ["小猫", "小狗"][i] ?? animals[i][1];
export function pet(i, source) {
  return {
    animal: i,
    headSwap: source?.headSwap,
    ...(i < 2
      ? { breed: breedOf(i, source?.breed), fur: validFur(source?.fur) ? source.fur : undefined }
      : {}),
    mood: source?.mood ?? 0,
    name: source?.name || petName(i),
    motion: source?.motion ?? "",
    power: source?.power ?? 100,
    pose: source?.pose ?? "自然",
  };
}

export const builds = {
  匀称: { width: 100, arm: 100, leg: 100, headSize: 100 },
  修长: { width: 87, arm: 108, leg: 113, headSize: 92 },
  健壮: { width: 119, arm: 104, leg: 97, headSize: 96 },
  圆润: { width: 116, arm: 89, leg: 85, headSize: 110 },
  娇小: { width: 82, arm: 76, leg: 75, headSize: 114 },
};
export const wardrobes = {
  男性: {
    通勤: {},
    运动: {
      cut: "寸头",
      shirt: "#f26850",
      build: "健壮",
      coat: "棒球服",
      pants: "短裤",
      trousers: "#284567",
      shoes: "#ffdc79",
    },
    学院: {
      cut: "卷发",
      hair: "#724733",
      shirt: "#798555",
      build: "修长",
      face: "鹅蛋脸",
      accessory: "眼镜",
      coat: "针织衫",
      shoe: "短靴",
    },
    街头: {
      cut: "齐刘海",
      hair: "#30324e",
      shirt: "#8373cb",
      build: "匀称",
      face: "圆脸",
      coat: "卫衣",
      trousers: "#383242",
      shoes: "#ece3ff",
    },
  },
  女性: {
    日常: {},
    职场: {
      cut: "丸子头",
      hair: "#332738",
      shirt: "#535582",
      build: "修长",
      coat: "西装",
      accessory: "眼镜",
      trousers: "#393952",
      shoe: "短靴",
    },
    休闲: {
      cut: "卷发",
      hair: "#994e31",
      shirt: "#64b9aa",
      face: "圆脸",
      build: "圆润",
      coat: "条纹衫",
      pants: "短裤",
      accessory: "无",
    },
    球场: {
      cut: "齐刘海",
      hair: "#453242",
      shirt: "#ce4977",
      build: "健壮",
      coat: "棒球服",
      face: "方脸",
      pants: "短裤",
      accessory: "无",
      shoes: "#fdf4e8",
    },
  },
  小孩: {
    游园: {},
    校园: {
      cut: "齐刘海",
      shirt: "#497ac1",
      coat: "衬衫",
      trousers: "#353e68",
      shoes: "#f2efe7",
      accessory: "眼镜",
      face: "鹅蛋脸",
    },
    探险: {
      cut: "寸头",
      shirt: "#4ba076",
      coat: "卫衣",
      pants: "长裤",
      trousers: "#c59155",
      face: "方脸",
      shoe: "短靴",
    },
    童趣: {
      cut: "卷发",
      shirt: "#f28baa",
      hair: "#773e2a",
      coat: "棒球服",
      eye: "豆豆眼",
      accessory: "发夹",
      shoes: "#965ad4",
    },
  },
  老人: {
    书香: {},
    慈祥: {
      cut: "丸子头",
      hair: "#f5f3ed",
      shirt: "#bc7c9c",
      build: "娇小",
      coat: "针织衫",
      beard: false,
      accessory: "无",
    },
    绅士: {
      cut: "短发",
      hair: "#98969e",
      shirt: "#454668",
      build: "修长",
      face: "方脸",
      eye: "圆眼",
      coat: "西装",
      shoe: "短靴",
    },
    晨练: {
      cut: "卷发",
      hair: "#b4b8bf",
      shirt: "#5a97b8",
      build: "圆润",
      coat: "棒球服",
      eye: "豆豆眼",
      accessory: "无",
      beard: false,
      shoes: "#fff4da",
    },
  },
};
export function dress(kind, style, current) {
  const model = human(kind, current);
  const { cut, hair, shirt, build, ...values } = wardrobes[kind][style];
  const body = { ...model.rig.body, ...builds[build], ...values, style };
  return {
    ...model,
    name: current?.name ?? model.name,
    skin: current?.skin ?? model.skin,
    cut: cut ?? model.cut,
    hair: hair ?? model.hair,
    shirt: shirt ?? model.shirt,
    rig: { ...model.rig, body },
  };
}
