import { useEffect, useRef } from "react";
import { comicStyles, styleOf } from "./comic-styles.mjs";
import { paintPanel, paintBubble } from "./story.mjs";

function Swatch({ theme, bg }) {
  const ref = useRef(null);
  useEffect(() => {
    const g = ref.current.getContext("2d");
    g.save();
    g.scale(0.25, 0.25);
    paintPanel(g, { comicStyle: theme.id, bg, cast: [] });
    g.translate(229, 182);
    paintBubble(g, 616, 222, { x: 152, y: 325 }, "对白", theme.id);
    g.fillStyle = theme.ink;
    for (const x of [198, 310, 422]) {
      g.beginPath();
      g.arc(x, 116, 26, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }, [theme, bg]);
  return <canvas aria-hidden="true" width={280} height={180} ref={ref} />;
}
export function StylePicker({ page, pages, edit }) {
  const current = styleOf(page.comicStyle);
  const uniform = pages.every((p) => styleOf(p.comicStyle) === current);
  return (
    <section className="comic-style-picker">
      <h3>
        漫画风格 <small>当前格 · {current.name}</small>
      </h3>
      <div className="comic-swatches">
        {comicStyles.map((t) => (
          <button
            key={t.id}
            title={t.hint}
            aria-pressed={current === t}
            onClick={() => {
              if (t !== current) edit((p) => (p.comicStyle = t.id));
            }}
          >
            <Swatch theme={t} bg={page.bg} />
            {t.name}
          </button>
        ))}
      </div>
      <p>
        {current.hint}。
        {page.scene && page.scene !== "漫画放射线"
          ? "已保留当前场景，可在下方切换场景。"
          : ""}
      </p>
      <button
        className="wide"
        disabled={uniform}
        onClick={() =>
          edit((p, e) => {
            for (const panel of e.panels) panel.comicStyle = current.id;
          })
        }
      >
        {uniform ? "整话风格已统一" : "应用到整话 · " + pages.length + " 格"}
      </button>
    </section>
  );
}
