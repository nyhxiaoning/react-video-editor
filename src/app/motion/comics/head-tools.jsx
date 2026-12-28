import { HeadEraser } from "./head-eraser";
import { finishes, framing, uploadShape } from "../head-comic.mjs";
import { useState, useRef, useEffect } from "react";
import { storeImage, photoData } from "./characters.mjs";
import { headDefaults } from "./heads.mjs";

function HeadThumb({ id }) {
  const [src, set] = useState("");
  useEffect(() => {
    let live = true;
    photoData(id)
      .then((url) => {
        if (live) set(url);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  return src ? <img src={src} alt="" /> : null;
}

export function HeadTools({ head, change, state, edit }) {
  const file = useRef(null);
  const [refining, refine] = useState(false);
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [gallery, expand] = useState(false);
  const heads = state.heads ?? [],
    savedIndex = heads.findIndex((h) => h.photo === head?.photo),
    saved = savedIndex >= 0 && JSON.stringify(heads[savedIndex]) === JSON.stringify(head);
  const options = { ...finishes.柔漫, ...framing, ...head };
  const slider = (k, title, min, max) => (
    <label key={k} className="puppet-range">
      {title}
      <input
        aria-label={"头像" + title}
        type="range"
        min={min}
        max={max}
        value={options[k]}
        onChange={(e) => change({ ...head, [k]: +e.target.value })}
      />
      {options[k]}
    </label>
  );

  async function replace(data, name, shape) {
    const photo = await storeImage(data);
    change({ name, photo, shape, ...headDefaults, ...framing, ...finishes.柔漫, comic: true });
    expand(false);
    fail("");
  }
  async function upload(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    wait(true);
    fail("");
    try {
      if (!/^image\/(png|webp|jpeg)$/.test(f.type) || f.size > 20 * 1024 * 1024) throw Error();
      const img = await createImageBitmap(f);
      try {
        const canvas = document.createElement("canvas"),
          ratio = Math.min(1, 768 / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        await replace(
          canvas.toDataURL(),
          f.name.replace(/\.[^.]+$/, "").slice(0, 16) || "头像",
          uploadShape(
            canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data,
            canvas.width,
            canvas.height,
          ),
        );
      } finally {
        img.close();
      }
    } catch {
      fail("请使用 20 MB 内的 PNG、JPG 或 WebP，并检查本地空间。");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="head-tools">
      <div className="puppet-tools">
        <button disabled={busy} onClick={() => file.current.click()} className="swap-upload">
          {head ? "更换头像" : "替换头部"}
        </button>
        <button aria-pressed={gallery} onClick={() => expand(!gallery)}>
          头像库 · {heads.length}
        </button>
      </div>
      <input
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="直接上传头像"
        ref={file}
        onChange={upload}
      />
      {error && <p role="alert">{error}</p>}
      {gallery && (
        <>
          {!heads.length && <p>换头后点「收藏头像」，人物和动物都可复用。</p>}
          {heads.map((h, i) => (
            <div className="puppet-asset" key={h.photo}>
              <button
                onClick={() => {
                  change({ ...h });
                  expand(false);
                }}
              >
                <HeadThumb id={h.photo} />
                {h.name}
              </button>
              <button
                aria-label={"移除头像 " + h.name}
                onClick={() => edit((p, e, b, d) => d.heads.splice(i, 1))}
              >
                ×
              </button>
            </div>
          ))}
        </>
      )}
      {head && (
        <>
          <div className="head-name">
            <HeadThumb id={head.photo} />
            <span>{head.name}</span>
          </div>
          <div className="puppet-tools">
            {["original", "face", "circle"].map((shape) => (
              <button
                key={shape}
                aria-pressed={(head.shape ?? "original") === shape}
                onClick={() => change({ ...head, shape })}
              >
                {shape === "original" ? "原图" : shape === "face" ? "脸形" : "圆形裁切"}
              </button>
            ))}
          </div>
          <button aria-pressed={refining} onClick={() => refine(!refining)}>
            {refining ? "完成修边" : head.mask?.strokes.length ? "继续修边" : "手动修边"}
          </button>
          {refining && <HeadEraser key={head.photo} head={head} change={change} />}
          <div className="puppet-tools head-finishes">
            <button aria-pressed={!head.comic} onClick={() => change({ ...head, comic: false })}>
              原照
            </button>
            {Object.entries(finishes).map(([name, values]) => (
              <button
                key={name}
                aria-pressed={
                  !!head.comic && Object.keys(values).every((k) => values[k] === options[k])
                }
                onClick={() => change({ ...head, ...values, comic: true })}
              >
                {name}
              </button>
            ))}
          </div>
          {head.comic && (
            <>
              {slider("ink", "漫画感", 0, 100)}
              {slider("lines", "墨线", 0, 100)}
              {slider("blend", "融色", 0, 100)}
              {slider("dots", "网点", 0, 100)}
            </>
          )}
          <details>
            <summary>照片取景</summary>
            {slider("crop", "放大", 100, 350)}
            {slider("panX", "取景横移", -100, 100)}
            {slider("panY", "取景纵移", -100, 100)}
            <button onClick={() => change({ ...head, ...framing })}>重置取景</button>
            <p>先放大再移动照片，让下巴贴近轮廓下缘。</p>
          </details>
          {slider("zoom", "大小", 50, 150)}
          {slider("x", "左右", -80, 80)}
          {slider("y", "上下", -80, 80)}
          <div className="puppet-tools">
            <button
              disabled={saved}
              onClick={() =>
                edit((p, e, b, d) => {
                  const list = (d.heads ??= []);
                  if (savedIndex < 0) list.push({ ...head });
                  else list[savedIndex] = { ...head };
                })
              }
            >
              {saved ? "已收藏" : savedIndex >= 0 ? "更新收藏" : "收藏头像"}
            </button>
            <button onClick={() => change(undefined)}>恢复原头</button>
          </div>
          <button onClick={() => change({ ...head, ...headDefaults })}>重置大小与位置</button>
          <p>头像随头部运动，五官固定。恢复后显示原造型。</p>
        </>
      )}
    </div>
  );
}
