import demo from "../demo.json" with { type: "json" };
import aircraft from "./aircraft.json" with { type: "json" };
import engine from "./engine.json" with { type: "json" };
import desk from "./desk.json" with { type: "json" };
import bicycle from "./bicycle.json" with { type: "json" };
import motorcycle from "./motorcycle.json" with { type: "json" };

export const MOTION_TEMPLATES = [
  {
    id: "aircraft",
    name: "双发涡扇客机制造图",
    englishName: "Aircraft Blueprint",
    category: "航空航天",
    accent: "#5fb4ff",
    description: "L0基准网格→L1机身主翼→L2六叶涡扇/隔框/航行灯→L3尺寸公差图签的四级精密CAD装配图。",
    modules: ["L0-L3 四级层级", "stagger(center/last)", "keyframes 多段加速", "襟翼偏转测试"],
    defaultLayer: "L3-主标题",
    doc: aircraft,
  },
  {
    id: "engine",
    name: "四缸内燃机剖面制造图",
    englishName: "I4 Engine Section",
    category: "动力机械",
    accent: "#ff9e64",
    description: "含 DOHC 进排气门、活塞环、曲轴配重块、正时张紧轮与 1-3-4-2 点火脉冲的四级剖面制造图。",
    modules: ["L0-L3 四级层级", "反相 keyframes 往复", "进排气门脉冲", "正时飞轮同步"],
    defaultLayer: "L3-主标题",
    doc: engine,
  },
  {
    id: "desk",
    name: "双电机三节升降桌制造图",
    englishName: "Ergonomic Desk CAD",
    category: "工业家具",
    accent: "#c8f47a",
    description: "三节伸缩立柱、联轴器同步轴、陀螺仪防撞盒与显示器悬臂夹座的 720–1180mm 升降制造图。",
    modules: ["L0-L3 四级层级", "三节立柱差速升降", "标尺刻度联动", "理线卡扣细节"],
    defaultLayer: "L3-主标题",
    doc: desk,
  },
  {
    id: "bicycle",
    name: "公路竞速自行车制造图",
    englishName: "Aero Road Bike",
    category: "运动载具",
    accent: "#64dfdf",
    description: "T1100 碳纤维车架、碗组垫圈、双控手变、油压碟刹卡钳、后拨导板与 700C 轮组几何制造图。",
    modules: ["L0-L3 四级层级", "车架几何倾角", "轮组碟刹装配", "曲柄辐条旋转"],
    defaultLayer: "L3-主标题",
    doc: bicycle,
  },
  {
    id: "motorcycle",
    name: "重型街车摩托车制造图",
    englishName: "Superbike Chassis",
    category: "重型机车",
    accent: "#ff7a66",
    description: "编织钢管车架、V4 缸体散热片、干式离合透视窗、43mm 倒置前叉与中置气瓶减震制造图。",
    modules: ["L0-L3 四级层级", "编织管件倾角", "悬挂压缩回弹", "双轮高速旋转"],
    defaultLayer: "L3-主标题",
    doc: motorcycle,
  },
  {
    id: "orbital",
    name: "Orbital studies (基础示例)",
    englishName: "Orbital Studies",
    category: "几何动效",
    accent: "#c5ed94",
    description: "Motion Studio 默认示例：同心圆环的错峰漂移与复位，适合快速上手时间轴编辑。",
    modules: ["stagger(center/last)", "对称往返轨道"],
    defaultLayer: "Title",
    doc: demo,
  },
];

export function getTemplateById(id) {
  return MOTION_TEMPLATES.find((t) => t.id === id) ?? null;
}
