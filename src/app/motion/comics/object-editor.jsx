import { useRef, useState } from "react";
import { objectImage, objects } from "./objects.mjs";
import { stack } from "./composition.mjs";
import { importImage, storeImage } from "./characters.mjs";
export function ObjectEditor({ edit, choose, close }) {
  const [images] = useState(() =>
    Object.fromEntries(Object.keys(objects).map((k) => [k, objectImage(k)])),
  );
  const input = useRef(null);
  const [kind, pick] = useState("盆栽"),
    [name, rename] = useState("盆栽"),
    [src, image] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function upload(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    wait(true);
    fail("");
    try {
      image(await importImage(f));
      pick("");
      rename(f.name.replace(/\.[^.]+$/, "").slice(0, 16));
    } catch {
      fail("请上传 PNG、JPG 或 WebP 图片");
    } finally {
      wait(false);
    }
  }
  async function add() {
    wait(true);
    try {
      const item = {
        name: name.trim() || kind || "场景物件",
        ...(kind ? { kind } : { photo: await storeImage(src) }),
      };
      let id;
      edit((p) => {
        const order = stack(p),
          list = (p.props ??= []);
        id = "prop" + list.length;
        item.layout = {
          x: (list.length % 5) * 52,
          y: -Math.floor((list.length % 10) / 5) * 80,
          scale: 1,
        };
        list.push(item);
        order.splice(order.indexOf("bubble"), 0, id);
        p.order = order;
      });
      choose(id);
      close();
    } catch {
      fail("保存失败，请检查本地存储空间");
      wait(false);
    }
  }
  return (
    <>
      <div className="puppet-grid">
        <div className="puppet-pane">
          <h4>场景物件</h4>
          <div className="pet-grid">
            {Object.entries(images).map(([k, url]) => (
              <button
                key={k}
                disabled={busy}
                aria-pressed={kind === k}
                onClick={() => {
                  pick(k);
                  rename(k);
                }}
              >
                <img src={url} alt="" />
                {k}
              </button>
            ))}
          </div>
          <input
            type="file"
            hidden
            ref={input}
            aria-label="上传物件素材"
            accept="image/png,image/jpeg,image/webp"
            onChange={upload}
          />
          <button className="bind-entry" disabled={busy} onClick={() => input.current.click()}>
            上传物件素材
          </button>
        </div>
        <div className="puppet-center">
          <img className="object-preview" alt={name} src={images[kind] || src} />
        </div>
        <div className="puppet-pane">
          <label>
            物件名
            <input value={name} maxLength={16} onChange={(e) => rename(e.target.value)} />
          </label>
          <p>物件是独立图层，不参与对白。加入后在画布上拖动、缩放，在图层面板调整遮挡顺序。</p>
        </div>
      </div>
      <div className="puppet-bottom">
        <span>{error}</span>
        <button className="accent" disabled={busy} onClick={add}>
          加入场景
        </button>
      </div>
    </>
  );
}
