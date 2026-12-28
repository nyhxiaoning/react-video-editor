"use client";
import { PortraitActions } from "./portrait-actions";
import { actionDefaults, compilePortrait, feeling } from "./portrait-motion.mjs";
import {
  adjacentGifFrame,
  portraitGif,
  portraitParts,
  portraitPlayer,
  serializeParts,
} from "./portrait-parts.mjs";
import { useMemo, useState, useEffect, useRef } from "react";
import { FaceHandles, MaskEditor } from "./portrait-refine";
import StickerPack from "./portrait-stickers";
import { bodies, drawPortrait, looks, portraitPrompt } from "./portrait.mjs";
import { person, portraitPreview } from "./comics/characters.mjs";
import "./portrait.css";
import { manualFace, prepareFace, expressions, defaultsFace } from "./portrait-face.mjs";

const styles = [
  ["柔彩", { ink: 38, lines: 26, dots: 0 }],
  ["经典", { ink: 62, lines: 55, dots: 35 }],
  ["浓墨", { ink: 88, lines: 95, dots: 0 }],
  ["网点", { ink: 82, lines: 58, dots: 95 }],
];
const initial = {
  ...defaultsFace,
  eyeY: 0,
  lipY: 0,
  spacing: 0,
  body: 0,
  look: 0,
  head: 63,
  ...styles[1][1],
  border: 8,
  zoom: 1.6,
  x: 0.5,
  y: 0.32,
  pose: 1,
};
async function load(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
export default function PortraitPanel({ apply, action }) {
  const [local, set] = useState({ ...initial, zoom: 1.95, y: 0.19, eyeY: 12, lipY: 6, spacing: 5 }),
    [post, adjust] = useState({ ink: 0, lines: 55, dots: 35 }),
    [source, photo] = useState(null),
    [demo, example] = useState(null),
    [result, output] = useState(null),
    [name, rename] = useState("大头小人");
  const [ai, mode] = useState(false),
    [configs, list] = useState([]),
    [id, pick] = useState(""),
    [model, setModel] = useState(""),
    [custom, write] = useState(null),
    [busy, wait] = useState(false),
    [message, tell] = useState("");
  const [analysis, detect] = useState(null),
    [auto, autoCut] = useState(true),
    [section, tab] = useState("造型");
  const [retouched, retouch] = useState(null);
  const [calibrating, calibrate] = useState(false);
  const [pins, showPins] = useState(true);
  const cut =
    source && analysis?.image === source && auto && !result ? (retouched ?? analysis.face) : null;
  const editing = section === "五官表情" && cut && pins;
  function fromCrop() {
    retouch(manualFace(source, local));
    set((o) => ({ ...o, ...defaultsFace }));
    autoCut(true);
    showPins(true);
  }
  const scanning = source && analysis?.image !== source;
  function openSection(next) {
    if (next === "手动修边" && source && !scanning && !cut && !retouched) fromCrop();
    tab(next);
  }
  useEffect(() => {
    if (!source) return;
    let stopped = false,
      worker;
    const timer = setTimeout(() => finish(null, "识别超时，可使用手动取景"), 30000);
    function finish(face, reason) {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      worker?.terminate();
      detect({ face, image: source, reason });
    }
    async function run() {
      const bitmap = await createImageBitmap(source);
      if (stopped) {
        bitmap.close();
        return;
      }
      worker = new Worker("/portrait/detect.js");
      worker.onmessage = ({ data }) => {
        if (data.error) return finish(null, "设备不支持自动抠图，已切换手动取景");
        try {
          finish(
            data.missing ? null : prepareFace(source, data),
            "未找到清晰人脸，请手动取景或换正面照",
          );
        } catch {
          finish(null, "轮廓提取失败，请手动取景");
        }
      };
      worker.onerror = () => finish(null, "识别模型加载失败，请手动取景");
      worker.postMessage(bitmap, [bitmap]);
    }
    run().catch(() => finish(null, "识别不可用，请手动取景"));
    return () => {
      stopped = true;
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [source]);
  const canvas = useRef(null),
    drag = useRef(null),
    request = useRef(null);
  const config = configs.find((c) => c.id === id);
  const options = result ? { ...local, ...post } : local;
  const prompt = custom ?? portraitPrompt(local);
  const change = (key, value) =>
    (result && ["ink", "lines", "dots"].includes(key) ? adjust : set)((o) => ({
      ...o,
      [key]: value,
    }));
  useEffect(() => {
    load(portraitPreview(person)).then(example);
    fetch("/api/motion/portrait")
      .then((r) => r.json())
      .then((data) => list(data.configs ?? []))
      .catch(() => tell("读取图像服务配置失败，仍可使用本地模式。"));
    return () => request.current?.abort();
  }, []);
  const [acting, act] = useState(actionDefaults),
    [testLine, say] = useState("哈哈，今天真开心！"),
    [playing, play] = useState(true);
  const [compare, toggleCompare] = useState(false);
  const before = useRef(null),
    player = useRef(null),
    scrub = useRef(null),
    clock = useRef(null),
    position = useRef(0);
  const animate = section === "动作" && !result;
  const comparing = compare && section === "造型" && !ai && !result;
  const image = result || source || demo;
  const parts = useMemo(
    () => (animate && image ? portraitParts(image, local, cut) : null),
    [animate, image, local, cut],
  );
  const previewLines = useMemo(
    () => [
      {
        text: testLine,
        ms: Math.max(3000, Math.min(8000, testLine.length * 240)),
        speaker: 0,
        style: "对白",
      },
    ],
    [testLine],
  );
  const motion = useMemo(
    () => parts && compilePortrait(parts, previewLines, 0, acting),
    [parts, previewLines, acting],
  );
  useEffect(() => {
    if (!image || motion) return;
    drawPortrait(canvas.current, image, result ? { ...local, ...post } : local, !!result, cut);
    if (comparing) drawPortrait(before.current, image, { ...local, ink: 0 }, false, cut);
  }, [motion, image, local, post, result, cut, comparing]);
  useEffect(() => {
    if (!motion) return;
    const controller = portraitPlayer(canvas.current, motion, (ms) => {
      if (!scrub.current || !clock.current) return;
      position.current = ms;
      scrub.current.value = String(Math.round(ms));
      clock.current.textContent =
        (ms / 1000).toFixed(2) + " / " + (motion.duration / 1000).toFixed(2) + " s";
    });
    player.current = controller;
    controller.seek(position.current);
    return () => {
      controller.pause();
      player.current = null;
    };
  }, [motion]);
  useEffect(() => {
    if (motion && playing) {
      player.current.play();
      return player.current.pause;
    }
  }, [motion, playing]);
  function seek(ms) {
    player.current?.pause();
    play(false);
    player.current?.seek(ms);
  }
  function save() {
    if (result) return apply(data(), name.trim());
    const poster = document.createElement("canvas");
    poster.width = poster.height = 768;
    drawPortrait(poster, source, local, false, cut);
    const layers = serializeParts(parts ?? portraitParts(source, local, cut));
    return apply(poster.toDataURL(), name.trim(), { layers, acting, previewLines });
  }
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    wait(true);
    tell("");
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 20 * 1024 * 1024)
        throw Error();
      const img = await createImageBitmap(file);
      const c = document.createElement("canvas"),
        scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, c.width, c.height);
      img.close();
      const image = await load(
        file.type === "image/jpeg" ? c.toDataURL("image/jpeg", 0.9) : c.toDataURL(),
      );
      output(null);
      detect(null);
      retouch(null);
      calibrate(false);
      showPins(true);
      autoCut(true);
      tab("造型");
      photo(image);
      toggleCompare(false);
      position.current = 0;
      play(true);
      rename(file.name.replace(/\.[^.]+$/, "").slice(0, 12) || "大头小人");
      set((o) => ({
        ...o,
        ...defaultsFace,
        eyeY: 0,
        lipY: 0,
        spacing: 0,
        x: 0.5,
        y: 0.32,
        zoom: 1.6,
      }));
    } catch {
      tell("请选择 20 MB 以内的 JPG、PNG 或 WebP 图片。");
    } finally {
      wait(false);
    }
  }
  function move(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.cut) {
      change(
        "shift",
        Math.max(-35, Math.min(35, Math.round(d.shift + (e.clientX - d.left) * d.factor))),
      );
      change(
        "neck",
        Math.max(-14, Math.min(19, Math.round(d.neck + (e.clientY - d.top) * d.factor))),
      );
      return;
    }
    const clamp = (v) => Math.max(0, Math.min(1, v));
    set((o) => ({
      ...o,
      x: clamp(d.x - (e.clientX - d.left) / d.dx),
      y: clamp(d.y - (e.clientY - d.top) / d.dy),
    }));
  }
  function start(e) {
    if (editing || comparing || animate || !source || result || !e.isPrimary) return;
    const h = (((canvas.current.clientWidth * 440) / 512) * options.head) / 100,
      w = h * 0.97;
    const scale = Math.max(w / source.width, h / source.height) * options.zoom;
    drag.current = {
      id: e.pointerId,
      cut: !!cut,
      neck: options.neck,
      shift: options.shift,
      factor: 512 / canvas.current.clientWidth,
      left: e.clientX,
      top: e.clientY,
      x: options.x,
      y: options.y,
      dx: Math.max(1, source.width * scale - w),
      dy: Math.max(1, source.height * scale - h),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  async function generate() {
    const controller = new AbortController();
    request.current = controller;
    wait(true);
    tell("");
    try {
      // The optional remote endpoint accepts JPEG only. Keep local alpha untouched.
      let jpeg = source.src;
      if (!jpeg.startsWith("data:image/jpeg;")) {
        const c = document.createElement("canvas");
        c.width = source.width;
        c.height = source.height;
        const g = c.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(source, 0, 0);
        jpeg = c.toDataURL("image/jpeg", 0.9);
      }
      const response = await fetch("/api/motion/portrait", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ configId: id, model: model.trim(), prompt, image: jpeg }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      const image = await load(data.image);
      output(image);
      adjust({ ink: 0, lines: 55, dots: 35 });
    } catch (e) {
      tell(controller.signal.aborted ? "已取消等待。" : e.message || "图像服务未返回有效图片。");
    } finally {
      request.current = null;
      wait(false);
    }
  }
  function slider(key, title, min, max, unit = "") {
    return (
      <label className="portrait-slider">
        {title}
        <input
          type="range"
          aria-label={title}
          min={min}
          max={max}
          step={key === "zoom" ? 0.05 : 1}
          value={options[key]}
          onChange={(e) => change(key, +e.target.value)}
        />
        <b>
          {options[key]}
          {unit}
        </b>
      </label>
    );
  }
  const [progress, report] = useState(null);
  async function downloadMotion() {
    wait(true);
    report(0);
    tell("");
    try {
      const gif = await portraitGif(motion, report);
      if (!canvas.current) return;
      const link = document.createElement("a");
      link.download = (name || "大头小人") + ".gif";
      link.href = URL.createObjectURL(gif);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    } catch {
      tell("动图生成失败，请重试。");
    } finally {
      wait(false);
      report(null);
    }
  }
  const data = () => canvas.current.toDataURL("image/png");
  return (
    <section className="portrait">
      <div className="portrait-left">
        <div className="portrait-preview">
          <div className="portrait-stage" key={comparing ? "split" : "single"}>
            <canvas
              ref={canvas}
              aria-label="漫画小人预览"
              width="768"
              height="768"
              onPointerDown={start}
              onPointerMove={move}
              onLostPointerCapture={() => (drag.current = null)}
            />
            {editing && (
              <FaceHandles calibrating={calibrating} face={cut} options={local} change={change} />
            )}
            {comparing && (
              <>
                <canvas
                  className="portrait-before"
                  ref={before}
                  width="768"
                  height="768"
                  aria-hidden="true"
                />
                <span className="portrait-divider" />
                <input
                  type="range"
                  aria-label="漫画对比分界"
                  min="0"
                  max="100"
                  defaultValue="50"
                  onChange={(e) =>
                    e.target.parentElement.style.setProperty("--split", e.target.value + "%")
                  }
                />
              </>
            )}
          </div>
          <small>
            {editing
              ? "拖动圆点精修五官"
              : comparing
                ? "左侧原色 · 拖动对比 · 右侧漫画"
                : animate
                  ? "动作预览"
                  : result
                    ? "AI 成图"
                    : cut
                      ? "拖动头部微调衔接"
                      : source
                        ? "拖动头像调整取景"
                        : "示例 · 上传单人照试试"}
          </small>
        </div>
        {motion && (
          <div className="portrait-transport">
            <button onClick={() => play(!playing)}>{playing ? "暂停" : "播放"}</button>
            <input
              ref={scrub}
              type="range"
              aria-label="动作进度"
              min="0"
              max={motion.duration}
              step="1"
              defaultValue="0"
              onChange={(e) => seek(+e.target.value)}
            />
            <output ref={clock} />
          </div>
        )}
        {section === "手动修边" && cut && (
          <button
            className="primary"
            onClick={() => {
              toggleCompare(false);
              tab("造型");
            }}
          >
            完成修边
          </button>
        )}
        <label className="portrait-file">
          {source ? "更换照片" : "＋ 选择真人照片"}
          <input
            type="file"
            disabled={busy}
            accept="image/png,image/webp,image/jpeg"
            onChange={upload}
          />
        </label>
        <input
          aria-label="小人名称"
          value={name}
          maxLength={12}
          onChange={(e) => rename(e.target.value)}
        />
        <div className="portrait-row">
          <button
            disabled={!source || busy}
            onClick={() => {
              const a = document.createElement("a");
              a.href = data();
              a.download = (name || "大头小人") + ".png";
              a.click();
            }}
          >
            {animate ? "下载当前帧 PNG" : "下载 PNG"}
          </button>
          <button
            className="primary"
            disabled={!source || busy || !name.trim()}
            onClick={async () => {
              wait(true);
              try {
                await save();
              } catch {
                tell("加入失败，请检查本地存储空间。");
              } finally {
                wait(false);
              }
            }}
          >
            {action}
          </button>
        </div>
        {animate && (
          <button disabled={busy || !parts} onClick={downloadMotion}>
            {progress == null ? "下载动作 GIF" : "生成动图 " + progress + "%"}
          </button>
        )}
        {source && !result && (
          <div className="portrait-analysis" role="status">
            {scanning ? (
              "正在本地识别人脸与头发…"
            ) : analysis?.face || retouched ? (
              <div className="portrait-row">
                {[retouched?.manual ? "手动精修" : "自动抠头发", "手动取景"].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={auto === !i}
                    onClick={() => {
                      autoCut(!i);
                      tab("造型");
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
            ) : (
              analysis?.reason
            )}
          </div>
        )}
        {message && <p role="status">{message}</p>}
      </div>
      <div className="portrait-settings">
        <div className="portrait-row">
          {["本地大头贴", "AI 漫画重绘"].map((text, i) => (
            <button
              key={text}
              aria-pressed={ai === !!i}
              onClick={() => {
                if (i && ["手动修边", "表情包"].includes(section)) tab("造型");
                mode(!!i);
                if (!i) output(null);
              }}
            >
              {text}
            </button>
          ))}
        </div>
        <p>
          {result
            ? "AI 成图为单张图片。返回本地取景可制作分层人物动画。"
            : ai
              ? "根据原照和提示词重新绘制五官、服饰与姿势。生成前显示本地预览。"
              : "保留照片五官，拖动取景后调整漫画效果。照片只在浏览器内处理。"}
        </p>
        {result ? <button onClick={() => output(null)}>返回本地取景</button> : null}
        {!result && (
          <div className="portrait-tabs">
            {(ai
              ? ["造型", "五官表情", "人物系列", "动作"]
              : ["造型", "五官表情", "手动修边", "人物系列", "动作", "表情包"]
            ).map((t) => (
              <button key={t} aria-pressed={section === t} onClick={() => openSection(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
        {animate && motion && (
          <>
            <div className="portrait-row">
              <button onClick={() => seek(0)}>回到首帧</button>
              <button onClick={() => seek(adjacentGifFrame(position.current, -1, motion.duration))}>
                上一帧
              </button>
              <button onClick={() => seek(adjacentGifFrame(position.current, 1, motion.duration))}>
                下一帧
              </button>
              <button onClick={() => act(actionDefaults)}>重置动作</button>
            </div>
            <PortraitActions settings={acting} update={act} />
            <label>
              试读台词 · {feeling(testLine)}
              <input
                aria-label="试读台词"
                maxLength={48}
                value={testLine}
                onChange={(e) => say(e.target.value)}
              />
            </label>
            <p>
              按 GIF 帧率每步 0.05
              秒。试读按文字节奏估算口型，无声音。加入漫画后使用当前角色的实际对白。
            </p>
            {!cut && (
              <>
                <p>手动取景时可微调眼睛和嘴的位置。</p>
                {slider("eyeY", "眼睛位置", -22, 22)}
                {slider("spacing", "眼距", -12, 12)}
                {slider("lipY", "嘴巴位置", -25, 20)}
              </>
            )}
          </>
        )}
        {!result &&
          ["五官表情", "手动修边"].includes(section) &&
          !cut &&
          (scanning ? (
            <p>正在定位五官…</p>
          ) : source ? (
            <>
              <p>
                在「造型」中将正脸对准椭圆，再调节眼睛和嘴巴的参考位置。按当前取景开始精修会建立新的轮廓。
              </p>
              {slider("eyeY", "眼睛位置", -22, 22)}
              {slider("spacing", "眼距", -12, 12)}
              {slider("lipY", "嘴巴位置", -25, 20)}
              {retouched && <button onClick={() => autoCut(true)}>继续上次修边</button>}
              <button onClick={fromCrop}>
                {retouched ? "用当前取景重建轮廓" : "按当前取景精修"}
              </button>
              {analysis?.face && retouched?.manual && (
                <button
                  onClick={() => {
                    retouch(null);
                    autoCut(true);
                    set((o) => ({ ...o, ...defaultsFace }));
                  }}
                >
                  恢复自动抠图
                </button>
              )}
            </>
          ) : (
            <p>请先上传单人正面照。</p>
          ))}
        {!result && section === "手动修边" && cut && (
          <>
            <MaskEditor face={cut} update={retouch} />
            {slider("border", "白色描边", 0, 16)}
            {slider("neck", "头颈衔接", -14, 19)}
          </>
        )}
        {!result &&
          section === "表情包" &&
          (scanning ? (
            <p>正在定位五官…</p>
          ) : (
            <>
              <p>表情偏移时，请到「五官表情」校准定位。</p>
              <StickerPack image={source} options={local} face={cut} name={name} />
            </>
          ))}
        {!result && section === "五官表情" && (
          <>
            {cut && (
              <>
                <div className="portrait-row">
                  <button
                    aria-pressed={calibrating}
                    onClick={() => {
                      calibrate(true);
                      showPins(true);
                    }}
                  >
                    校准定位
                  </button>
                  <button
                    aria-pressed={!calibrating}
                    onClick={() => {
                      calibrate(false);
                      showPins(true);
                    }}
                  >
                    移动五官
                  </button>
                  <button aria-pressed={pins} onClick={() => showPins(!pins)}>
                    {pins ? "隐藏定位点" : "显示定位点"}
                  </button>
                </div>
                <p>
                  {calibrating
                    ? "将金色圆点对准原图的双眼、眉毛和嘴巴，再切换至移动五官。"
                    : "拖动绿色圆点移动五官，方向键可微调。如果圆点偏离原图，请先校准定位。"}
                </p>
                <button onClick={() => change(calibrating ? "anchors" : "offsets", {})}>
                  {calibrating ? "重置校准" : "重置位置"}
                </button>
              </>
            )}
            <fieldset disabled={!cut} className="portrait-face">
              {slider("eyes", "眼睛", -80, 100)}
              {slider("brows", "眉毛高低", -80, 80)}
              {slider("nose", "鼻子", -80, 100)}
              {slider("mouth", "嘴巴", -80, 100)}
              <div className="portrait-looks">
                {expressions.map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={options.expression === i}
                    onClick={() => change("expression", i)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {slider("strength", "表情力度", 0, 100, "%")}
              <button
                onClick={() =>
                  set((o) => ({ ...o, ...defaultsFace, neck: o.neck, shift: o.shift }))
                }
              >
                还原五官与表情
              </button>
            </fieldset>
          </>
        )}
        {(result || section === "造型") && (
          <>
            {!result && !ai && (
              <>
                {source && (
                  <button disabled={!!scanning} onClick={() => openSection("手动修边")}>
                    {retouched && cut ? "继续修边" : "擦除多余背景与衣领"}
                  </button>
                )}
                <div className="portrait-style-title">
                  <strong>漫画风格</strong>
                  <button aria-pressed={compare} onClick={() => toggleCompare(!compare)}>
                    {compare ? "结束对比" : "原色对比"}
                  </button>
                </div>
                <div className="portrait-row">
                  {styles.map(([label, values]) => (
                    <button
                      key={label}
                      aria-pressed={Object.entries(values).every(([k, v]) => local[k] === v)}
                      onClick={() => set((o) => ({ ...o, ...values }))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {slider("ink", result ? "追加漫画感" : "漫画感", 0, 100, "%")}
            {slider("lines", "墨线强度", 0, 100, "%")}
            {slider("dots", "印刷网点", 0, 100, "%")}
            {!result && (
              <>
                {slider("head", "头身占比", 47, 76, "%")}
                {cut ? slider("neck", "头颈衔接", -14, 19) : slider("zoom", "人脸放大", 1, 5, "×")}
                {slider("border", "白色描边", 0, 16)}
                <div className="portrait-row">
                  {["站立", "挥手", "欢呼"].map((t, i) => (
                    <button
                      key={t}
                      aria-pressed={options.pose === i}
                      onClick={() => change("pose", i)}
                    >
                      {t}
                    </button>
                  ))}
                  <button
                    onClick={() =>
                      set(
                        source
                          ? initial
                          : { ...initial, zoom: 1.95, y: 0.19, eyeY: 12, lipY: 6, spacing: 5 },
                      )
                    }
                  >
                    重置
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {(section === "人物系列" || ai) && (
          <>
            <strong>身体造型</strong>
            <div className="portrait-row">
              {bodies.map(({ name }, i) => (
                <button
                  key={name}
                  aria-pressed={options.body === i}
                  onClick={() => change("body", i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <strong>{ai ? "提示词预设" : "人物系列 · " + looks.length + " 款"}</strong>
            <div className="portrait-looks">
              {looks.map(([label, , color], i) => (
                <button
                  key={label}
                  aria-pressed={options.look === i}
                  onClick={() => {
                    change("look", i);
                    write(null);
                  }}
                >
                  <i style={{ background: color }} />
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
        {ai && (
          <>
            {custom !== null && <p>正在使用自定义提示词。点击「按参数重填」可重新同步滑杆设置。</p>}
            <textarea
              aria-label="漫画大头提示词"
              maxLength={3000}
              rows={6}
              value={prompt}
              onChange={(e) => write(e.target.value)}
            />
            <div className="portrait-row">
              <button onClick={() => write(null)}>按参数重填</button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(prompt);
                    tell("已复制提示词");
                  } catch {
                    tell("请选中提示词手动复制。");
                  }
                }}
              >
                复制提示词
              </button>
            </div>
            <div className="portrait-row">
              <select
                aria-label="图像服务"
                value={id}
                onChange={(e) => {
                  pick(e.target.value);
                  setModel(
                    configs
                      .find((c) => c.id === e.target.value)
                      ?.models.find((m) => /image|banana/i.test(m)) ?? "",
                  );
                }}
              >
                <option value="">选择图像服务</option>
                {configs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                aria-label="图像模型 ID"
                placeholder="图像模型 ID"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </div>
            <p>
              {config
                ? "发送原照缩小版和提示词至 " + config.host + "，可能产生费用。"
                : "在制作台的「大模型配置」中添加服务，需支持图像编辑。也可只复制提示词。"}
            </p>
            {busy ? (
              <button onClick={() => request.current?.abort()}>生成中 · 取消等待</button>
            ) : (
              <button
                className="primary"
                disabled={!source || !config || !model.trim() || !prompt.trim()}
                onClick={generate}
              >
                发送照片生成
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
