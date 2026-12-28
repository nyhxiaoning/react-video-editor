export const breeds = [
  {
    狸花猫: "#dea575",
    英国短毛猫: "#8894aa",
    暹罗猫: "#f5dfc2",
    布偶猫: "#f4ece3",
    苏格兰折耳猫: "#c4a488",
  },
  { 柴犬: "#ed9950", 柯基: "#e2a45c", 金毛: "#f3bf62", 哈士奇: "#8794aa", 贵宾犬: "#bc7950" },
];
export const furColors = {
  奶白: "#fff5df",
  橘黄: "#f4a448",
  蓝灰: "#8595ae",
  浅棕: "#c29065",
  巧克力: "#85513a",
  炭黑: "#454050",
};
export const validFur = (v) => typeof v === "string" && /^#[a-f\d]{6}$/i.test(v);
export function breedOf(i, name) {
  const set = breeds[i];
  return set && (Object.hasOwn(set, name) ? name : Object.keys(set)[0]);
}
export function furOf(i, name, color) {
  return validFur(color) ? color : breeds[i]?.[breedOf(i, name)];
}
