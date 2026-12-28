import { comicHead } from "./head-comic.mjs";
// One coordinate convention for puppet and animal heads, including their exported layers.
export function drawHead(g, img, head, cx, cy, size, tint) {
  const d = (size * head.zoom) / 100;
  if (head.mask || head.comic != null || head.shape === "face" || head.crop != null) {
    const texture = comicHead(
      img,
      head.comic ? head : { ...head, ink: 0, lines: 0, blend: 0, dots: 0 },
      tint,
    );
    const scale = d / texture.extent;
    g.save();
    // Register the chin at the neck even if the source has transparent margins.
    g.translate(cx + head.x, cy + head.y + d / 2);
    g.drawImage(
      texture.canvas,
      -texture.x * scale,
      -texture.bottom * scale,
      texture.canvas.width * scale,
      texture.canvas.height * scale,
    );
    g.restore();
    return;
  }
  const circle = head.shape === "circle";
  const ratio = d / (circle ? Math.min(img.width, img.height) : Math.max(img.width, img.height));
  const w = img.width * ratio,
    h = img.height * ratio;
  g.save();
  g.translate(cx + head.x, cy + head.y);
  if (circle) {
    g.beginPath();
    g.arc(0, 0, d / 2, 0, 2 * Math.PI);
    g.clip();
  }
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
}
