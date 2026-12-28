import { useEffect, useState, useRef } from "react";
import { importImage, storeImage } from "./characters.mjs";
import { partLabels, fitSkin, clamp, lengthOf, validBindings } from "./binding.mjs";
import { paintPuppet, skinImage } from "./puppet-art.mjs";
import { skeleton, rest, names, sampleClip } from "./skeleton.mjs";

const neutral = { ...rest, la: 9, lb: 9, ra: -9, rb: -9, lt: 0, ls: 0, rt: 0, rs: 0 };
const labels = { la: "左肩", ra: "右肩", lt: "左髋", rt: "右髋" };
function whole(img) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d");
  g.drawImage(img, 0, 0, 512, 512);
  const pixels = g.getImageData(0, 0, 512, 512).data;
  let l = 512,
    t = 512,
    r = 0,
    b = 0;
  for (let i = 3; i < pixels.length; i += 4) {
    if (!pixels[i]) continue;
    const x = (i >> 2) % 512,
      y = i >> 11;
    l = Math.min(l, x);
    r = Math.max(r, x + 1);
    t = Math.min(t, y);
    b = Math.max(b, y + 1);
  }
  if (b - t < 12 || r - l < 3) throw Error("图片内容太小");
  return [
    [l, t],
    [r, t],
    [r, b],
    [l, b],
  ];
}
function point(e) {
  const rect = e.currentTarget.parentElement.getBoundingClientRect();
  return [
    clamp(((e.clientX - rect.left) * 512) / rect.width, 0, 512),
    clamp(((e.clientY - rect.top) * 512) / rect.height, 0, 512),
  ];
}
function Pin({ p, title, move, kind = "" }) {
  return (
    <button
      className={"bind-pin " + kind}
      style={{ left: p[0] / 5.12 + "%", top: p[1] / 5.12 + "%" }}
      aria-label={title}
      title={title}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(point(e));
      }}
      onKeyDown={(e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
          e.key
        ];
        if (d) {
          e.preventDefault();
          move(p.map((n, i) => clamp(n + d[i], 0, 512)));
        }
      }}
    />
  );
}
export function BindingEditor({ c, ms, source, close, commit }) {
  const dialog = useRef(null),
    canvas = useRef(null),
    file = useRef(null);
  const [body, set] = useState(c.rig.body),
    [key, choose] = useState("head"),
    [images, load] = useState(new Map()),
    [busy, wait] = useState(true),
    [error, fail] = useState("");
  const [photo, show] = useState(
    body.skins?.head?.photo ?? source ?? Object.values(body.skins ?? {})[0]?.photo,
  );
  const [refine, refining] = useState(false),
    [playing, play] = useState(false);
  const epoch = useRef(0);
  const [points, draw] = useState(null),
    [history, record] = useState([]);
  const skins = body.skins ?? {},
    skin = skins[key],
    img = images.get(photo),
    visible = skin && skin.photo === photo && !points;
  const { bones, handles } = skeleton(body, neutral);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    let alive = true;
    const ids = new Set(
      [...Object.values(skins).map((s) => s.photo), c.headSwap?.photo, source].filter(Boolean),
    );
    Promise.all([...ids].map(async (id) => [id, await skinImage(id)]))
      .then((list) => {
        if (alive) load(new Map(list));
      })
      .catch(() => fail("素材读取失败，请重新上传"))
      .finally(() => {
        if (alive) wait(false);
      });
    return () => {
      alive = false;
      el.close();
    };
  }, []);
  useEffect(() => {
    const model = {
      ...c,
      headSwap: key === "head" ? undefined : c.headSwap,
      rig: { ...c.rig, body },
    };
    if (refine && points?.length >= 3)
      model.rig.body = { ...body, skins: { ...skins, [key]: { ...skin, path: points } } };
    if (!playing) {
      paintPuppet(canvas.current, model, neutral, images);
      return;
    }
    let id;
    function tick(now) {
      const t = Math.max(0, (now - epoch.current) / ms);
      paintPuppet(
        canvas.current,
        model,
        sampleClip(c.rig.clip, c.rig.clip.loop ? t % 1 : Math.min(1, t)),
        images,
      );
      if (t < 1 || c.rig.clip.loop) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [body, c, images, playing, ms, refine, points, key]);
  function update(next, remember = true) {
    if (remember) record((prev) => [...prev.slice(-39), body]);
    set(next);
    fail("");
  }
  function replace(item, remember = true) {
    const next = { ...skins };
    if (item) next[key] = item;
    else delete next[key];
    update({ ...body, skins: next }, remember);
    draw(null);
  }
  async function upload(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    wait(true);
    try {
      const id = "pending-" + crypto.randomUUID(),
        image = new Image();
      image.src = await importImage(f);
      await image.decode();
      const path = whole(image);
      load(new Map(images).set(id, image));
      show(id);
      replace(fitSkin(id, key, path));
    } catch {
      fail("上传失败，请检查 PNG、JPG、WebP 图片和本地空间。");
    } finally {
      wait(false);
    }
  }
  async function save() {
    wait(true);
    try {
      const next = structuredClone(body),
        ids = new Map();
      for (const item of Object.values(next.skins ?? {})) {
        if (!item.photo.startsWith("pending-")) continue;
        if (!ids.has(item.photo)) ids.set(item.photo, await storeImage(images.get(item.photo).src));
        item.photo = ids.get(item.photo);
      }
      commit(next);
    } catch {
      fail("保存失败，请检查浏览器本地存储空间");
      wait(false);
    }
  }
  function finish() {
    const item = refine ? { ...skin, path: points } : fitSkin(photo, key, points);
    const area = points.reduce((sum, [x, y], i) => {
      const [u, v] = points[(i + 1) % points.length];
      return sum + x * v - y * u;
    }, 0);
    if (Math.abs(area) < 16 || !validBindings({ ...body, skins: { [key]: item } })) {
      fail("轮廓太小，请重新选取");
      return;
    }
    refining(false);
    replace(item);
  }
  function adjust(k, [x, y], base = false) {
    if (base) {
      const dx = clamp(((x - 256) * 100) / body.width, -120, 120),
        dy = clamp(((y - 321) * 108) / lengthOf(body, "body"), -140, 35);
      update({ ...body, bases: { ...body.bases, [k]: [dx, dy] } }, false);
    } else if (k === "body") {
      update({ ...body, lengths: { ...body.lengths, body: clamp(321 - y, 60, 155) } }, false);
    } else {
      const [u, v] = bones[k].p;
      const ratio = Math.hypot(x - u, y - v) / ("ab".includes(k[1]) ? body.arm : body.leg);
      update({ ...body, lengths: { ...body.lengths, [k]: clamp(ratio, 0.25, 1.25) } }, false);
    }
  }
  const backup = () => record((prev) => (prev.at(-1) === body ? prev : [...prev.slice(-39), body]));
  const up = key === "body" || key === "head";
  return (
    <dialog className="puppet bind-dialog" ref={dialog} aria-label="绑定骨骼" onCancel={close}>
      <div className="puppet-top">
        <strong>素材与骨骼</strong>
        <span>本地手动绑定 · {Object.keys(skins).length} / 14</span>
        <button onClick={close}>取消</button>
      </div>
      <div className="bind-scroll">
        <div className="bind-actions">
          <select
            aria-label="绑定部件"
            disabled={busy || !!points}
            value={key}
            onChange={(e) => {
              const k = e.target.value;
              choose(k);
              if (skins[k]) show(skins[k].photo);
              fail("");
            }}
          >
            {Object.entries(partLabels).map(([id, title]) => (
              <option value={id} key={id}>
                {title}
                {skins[id] ? " ✓" : ""}
              </option>
            ))}
          </select>
          <input
            ref={file}
            hidden
            aria-label="上传部件图片"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={upload}
          />
          <button
            className="accent"
            disabled={busy || !!points}
            onClick={() => file.current.click()}
          >
            {busy ? "读取中…" : "上传并绑定"}
          </button>
          {images.size > 0 && (
            <select
              aria-label="切换素材"
              value={photo}
              disabled={!!points || busy}
              onChange={(e) => show(e.target.value)}
            >
              {[...images.keys()].map((id, i) => (
                <option value={id} key={id}>
                  素材 {i + 1}
                </option>
              ))}
            </select>
          )}
          {points ? (
            <>
              <button disabled={points.length < 3} onClick={finish}>
                完成圈选
              </button>
              <button onClick={() => draw(points.slice(0, -1))}>退一点</button>
              <button
                onClick={() => {
                  refining(false);
                  draw(null);
                  fail("");
                }}
              >
                取消圈选
              </button>
            </>
          ) : (
            <>
              {visible && (
                <button
                  onClick={() => {
                    refining(true);
                    draw(skin.path);
                  }}
                >
                  精修轮廓
                </button>
              )}
              <button disabled={!img} onClick={() => draw([])}>
                多边形圈选
              </button>
              <button
                disabled={!img}
                onClick={() => {
                  try {
                    replace(fitSkin(photo, key, whole(img)));
                  } catch {
                    fail("素材内容太小");
                  }
                }}
              >
                绑定整图
              </button>
              <button disabled={!skin || busy} onClick={() => replace(null)}>
                恢复默认部件
              </button>
            </>
          )}
        </div>
        <div className="bind-columns">
          <div>
            <h4>
              ① {partLabels[key]} ·{" "}
              {points
                ? refine
                  ? "拖动修边，点击边线加点"
                  : "依次点击轮廓 (" + points.length + "/128)"
                : up
                  ? "腰或颈向上"
                  : "近端关节向下"}
            </h4>
            <div className="bind-board source-board" onPointerDownCapture={backup}>
              {img ? (
                <img alt="原始素材" draggable={false} src={img.src} />
              ) : (
                <p>
                  上传全身照后圈选部件
                  <br />
                  或直接使用透明 PNG 素材
                </p>
              )}
              <svg
                viewBox="0 0 512 512"
                style={{ cursor: points ? "crosshair" : "default" }}
                onPointerDown={(e) => {
                  if (!refine && points && points.length < 128 && e.button === 0)
                    draw([...points, point(e)]);
                }}
              >
                {(visible || points) && (
                  <polygon
                    points={(points ?? skin.path).map((p) => p.join(",")).join(" ")}
                    stroke="#ffdb70"
                    strokeWidth="2"
                    fill="#ffdb7022"
                  />
                )}
                {refine &&
                  points?.map(([x, y], i) => {
                    const [u, v] = points[(i + 1) % points.length];
                    return (
                      <line
                        className="bind-edge"
                        key={i}
                        x1={x}
                        y1={y}
                        x2={u}
                        y2={v}
                        onPointerDown={(e) => {
                          if (points.length < 128) {
                            const b = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                            draw(
                              points.toSpliced(i + 1, 0, [
                                clamp(((e.clientX - b.left) * 512) / b.width, 0, 512),
                                clamp(((e.clientY - b.top) * 512) / b.height, 0, 512),
                              ]),
                            );
                          }
                        }}
                      />
                    );
                  })}
                {visible && <line x1={skin.a[0]} y1={skin.a[1]} x2={skin.z[0]} y2={skin.z[1]} />}
              </svg>
              {points?.map((p, i) => (
                <Pin
                  key={i}
                  kind="vertex"
                  p={p}
                  title={"轮廓点" + (i + 1)}
                  move={(v) => draw(points.with(i, v))}
                />
              ))}
              {visible &&
                ["a", "z"].map((k) => (
                  <Pin
                    key={k}
                    kind={k}
                    title={k === "a" ? "旋转中心" : "方向端点"}
                    p={skin[k]}
                    move={(p) => {
                      const other = skin[k === "a" ? "z" : "a"];
                      if (Math.hypot(p[0] - other[0], p[1] - other[1]) >= 5)
                        replace({ ...skin, [k]: p }, false);
                    }}
                  />
                ))}
            </div>
            <p>
              绿点放在
              {key === "head"
                ? "颈部，黄点放在脸中心"
                : key === "body"
                  ? "腰部，黄点放在颈部"
                  : key.endsWith("hand")
                    ? "手腕，黄点放在指尖"
                    : key.endsWith("foot")
                      ? "脚踝，黄点放在脚底"
                      : "关节起点，黄点放在下一关节"}
              。拖动两点调整方向和大小。
            </p>
            {visible && (
              <label className="bind-scale">
                贴图缩放
                <input
                  type="range"
                  min="25"
                  max="200"
                  value={Math.round(skin.scale * 100)}
                  onPointerDown={backup}
                  onChange={(e) => replace({ ...skin, scale: +e.target.value / 100 }, false)}
                />
                {Math.round(skin.scale * 100)}%
              </label>
            )}
          </div>
          <div>
            <h4>② {playing ? "试播 · " + c.rig.clip.name : "校准关节 · 中立姿势"}</h4>
            <div className="bind-board" onPointerDownCapture={backup}>
              <canvas width="1024" height="1024" ref={canvas} />
              {!playing && (
                <>
                  <svg viewBox="0 0 512 512">
                    {["body", "la", "lb", "ra", "rb", "lt", "ls", "rt", "rs"].map((k) => (
                      <line
                        key={k}
                        x1={bones[k].p[0]}
                        y1={bones[k].p[1]}
                        x2={handles[k][0]}
                        y2={handles[k][1]}
                      />
                    ))}
                  </svg>
                  {Object.entries(labels).map(([k, title]) => (
                    <Pin
                      key={k}
                      kind="z"
                      title={title}
                      p={bones[k].p}
                      move={(p) => adjust(k, p, true)}
                    />
                  ))}
                  {Object.keys(handles)
                    .filter((k) => !["root", "head"].includes(k))
                    .map((k) => (
                      <Pin
                        key={k}
                        title={names[k]}
                        p={handles[k].map((n) => clamp(n, 4, 508))}
                        move={(p) => adjust(k, p)}
                      />
                    ))}
                </>
              )}
            </div>
            <p>拖黄点移动肩和髋，拖绿点调整躯干与四肢长度。校准适用于此人物的所有动作。</p>
            <div className="bind-actions">
              <button
                className="accent"
                onClick={() => {
                  epoch.current = performance.now();
                  play(!playing);
                }}
              >
                {playing ? "返回校准" : "试播当前动作"}
              </button>
              <button
                disabled={playing}
                onClick={() => update({ ...body, bases: {}, lengths: {} })}
              >
                重置关节
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="puppet-bottom">
        <button
          disabled={busy || !history.length || !!points}
          onClick={() => {
            const prev = history.at(-1);
            if (prev.skins?.[key]) show(prev.skins[key].photo);
            update(prev, false);
            record(history.slice(0, -1));
          }}
        >
          撤销绑定
        </button>
        <span role="status">{error || "同图可多次圈选。系列备份会包含圈选前的完整素材。"}</span>
        <button className="accent" disabled={busy || !!points} onClick={save}>
          完成绑定
        </button>
      </div>
    </dialog>
  );
}
