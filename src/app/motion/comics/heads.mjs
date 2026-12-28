import { validFinish, validMask } from "../head-comic.mjs";
import { photoData } from "./characters.mjs";
export function validHead(h) {
  return (
    h == null ||
    (typeof h.photo === "string" &&
      h.photo.length > 0 &&
      typeof h.name === "string" &&
      (h.shape == null || ["original", "circle", "face"].includes(h.shape)) &&
      validFinish(h) &&
      validMask(h.mask) &&
      Number.isFinite(h.zoom) &&
      h.zoom >= 50 &&
      h.zoom <= 150 &&
      [h.x, h.y].every((n) => Number.isFinite(n) && Math.abs(n) <= 80))
  );
}
export const headDefaults = { zoom: 100, x: 0, y: 0 };
export const petOptions = (h) => (h ? { headSwap: h, photoMode: "replace", photoBody: true } : {});
export async function petPhoto(h) {
  return h ? { ...petOptions(h), photo: await photoData(h.photo) } : {};
}
