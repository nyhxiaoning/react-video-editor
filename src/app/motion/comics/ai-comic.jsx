import { useEffect, useRef, useState } from "react";
import { genres, roster, synopsis, decodePlan } from "./screenplay.mjs";
import { fixedCast, continuity, realize, setting, actingLabel } from "./continuity.mjs";
import { printTime } from "./sheets.mjs";

const samples = [
  "小兔在街角捡到一把会说话的伞。雨停后，伞却不愿回家。",
  "今天带饭忘了拿筷子，同事递给我两根吸管。最后我们一起去楼下吃了面。",
  "我决定每天跑五公里。朋友问我坚持多久了，我说从明天开始。",
  "让上一话里的小麻烦引发一场更好笑的误会，最后留个悬念。",
];
export function ComicWriter({
  chapter,
  library,
  continuing,
  Stage,
  close,
  accept,
  series,
  episode,
  index,
  current,
  single,
}) {
  const dialog = useRef(null),
    pending = useRef(null);
  const [genre, choose] = useState(single ? "单格" : continuing ? "续写" : "故事"),
    [text, write] = useState(""),
    [lead, pick] = useState(-1);
  const [services, list] = useState([]),
    [service, select] = useState(0),
    [model, setModel] = useState("");
  const [waiting, wait] = useState(false),
    [draft, show] = useState(null),
    [issue, warn] = useState("");
  const [cast, lockCast] = useState(single),
    [scene, lockScene] = useState(single),
    [line, setLine] = useState(current);
  const sequel = genre === "续写",
    base = chapter.panels[sequel ? chapter.panels.length - 1 : index],
    choices = cast ? fixedCast(base) : roster(chapter, library, sequel || single, series),
    memory = continuity(series, episode, index, line, genre),
    when = (p) => p.lines.slice(0, line).reduce((n, l) => n + l.ms, 0) + p.lines[line].ms * 0.4,
    config = services[service];
  useEffect(() => {
    dialog.current.showModal();
    const controller = new AbortController();
    fetch("/api/motion/comic", { signal: controller.signal })
      .then((r) => r.json())
      .then(({ configs }) => {
        if (!configs?.length) throw Error();
        const n = Math.max(
          0,
          configs.findIndex((c) => c.default),
        );
        list(configs);
        select(n);
        setModel(configs[n].models[0]);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          warn("未找到可用文本模型，请在 Motion Studio 的 AI 创作 → 大模型配置中启用服务。");
      });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);
  async function run() {
    if (waiting) return;
    wait(true);
    warn("");
    const controller = new AbortController();
    pending.current = controller;
    try {
      const res = await fetch("/api/motion/comic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          genre,
          memory,
          lockCast: cast,
          lockedScene: scene ? setting(base) : "",
          text: text.trim(),
          lead,
          model,
          configId: config.id,
          previous: sequel ? synopsis(chapter) : undefined,
          choices: choices.map(({ label, type, origin }) => ({ label, type, origin })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      const plan = decodePlan(data, choices, lead, single, cast);
      show({ story: realize(plan, choices, base, { cast, scene, single, line }), sequel });
    } catch (e) {
      warn(controller.signal.aborted ? "已取消生成" : e.message);
    } finally {
      wait(false);
      pending.current = null;
    }
  }
  return (
    <dialog className="comic-writer" ref={dialog} onCancel={close} aria-label="AI 四格编剧">
      <h3>
        {single ? "✦ AI 重写第 " + (index + 1) + " 格" : "✦ AI 四格编剧"}
        <button onClick={close}>关闭</button>
      </h3>
      <div className="writer-body">
        <div>
          <fieldset disabled={waiting}>
            {!single && (
              <div className="choices">
                {genres.map((v) => (
                  <button
                    key={v}
                    aria-pressed={v === genre}
                    onClick={() => {
                      choose(v);
                      pick(-1);
                      show(null);
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
            {sequel && (
              <p>
                接续《{chapter.title}》 · {chapter.panels.length} 格
              </p>
            )}
            {single && base.lines.length > 1 && (
              <label>
                改写台词（保留其他句）
                <select
                  value={line}
                  onChange={(e) => {
                    setLine(+e.target.value);
                    show(null);
                  }}
                >
                  {base.lines.map((l, i) => (
                    <option value={i} key={i}>
                      {i + 1} · {l.text || "空白"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {single ? "改写方向（可留空）" : sequel ? "下一话方向（可留空）" : "故事素材"}
              <textarea
                rows={6}
                maxLength={2500}
                placeholder={
                  single ? "例如，让这一格反转得更意外，保留伏笔。" : samples[genres.indexOf(genre)]
                }
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            {!single && (
              <button className="wide" onClick={() => write(samples[genres.indexOf(genre)])}>
                填入示例
              </button>
            )}
            <div className="choices ai-locks">
              <button
                aria-pressed={cast}
                onClick={() => {
                  lockCast(!cast);
                  pick(-1);
                  show(null);
                }}
              >
                {cast ? "✓ " : ""}锁定人物形象
              </button>
              <button
                aria-pressed={scene}
                onClick={() => {
                  lockScene(!scene);
                  show(null);
                }}
              >
                {scene ? "✓ " : ""}锁定场景
              </button>
            </div>
            {(cast || scene) && (
              <p>
                {cast && choices.map((c) => c.label).join("、")} {scene && setting(base)} ·{" "}
                {sequel ? "末格" : "当前格"}
              </p>
            )}
            {!cast && (
              <label>
                主角
                <select
                  value={lead}
                  onChange={(e) => {
                    pick(+e.target.value);
                    show(null);
                  }}
                >
                  <option value={-1}>{sequel ? "优先沿用上话人物" : "自动匹配人物"}</option>
                  {choices.map((v, i) => (
                    <option key={i} value={i}>
                      {v.origin} · {v.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <details>
              <summary>查看系列记忆 · {series.episodes.length} 话</summary>
              <p className="memory-text">{memory}</p>
            </details>
            <label>
              文本服务
              <select
                value={service}
                onChange={(e) => {
                  select(+e.target.value);
                  setModel(services[+e.target.value].models[0]);
                }}
              >
                {services.map((c, i) => (
                  <option key={c.id} value={i}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              模型
              <select value={model} onChange={(e) => setModel(e.target.value)}>
                {config?.models.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            {config && (
              <p>
                将素材、系列记忆和角色名称及类型{sequel ? "和上话末段文字" : ""}发送至 {config.host}
                ，可能产生费用。不会上传照片。
              </p>
            )}
          </fieldset>
          {waiting ? (
            <button className="wide" onClick={() => pending.current?.abort()}>
              正在生成 · 取消
            </button>
          ) : (
            <button
              className="wide accent"
              disabled={!model || (!text.trim() && !sequel && !single)}
              onClick={run}
            >
              {draft ? "重新生成" : single ? "重写这一格" : sequel ? "生成下一话" : "一键生成四格"}
            </button>
          )}
          {issue && <p role="status">{issue}</p>}
        </div>
        <div className="writer-preview">
          {single && (
            <>
              <h3>原稿 · 第 {index + 1} 格</h3>
              <Stage small sheet page={base} time={when(base)} />
              <p>{base.lines[line].text || "空白"}</p>
            </>
          )}
          {draft ? (
            <>
              <h3>{single ? "重写预览" : draft.story.title}</h3>
              <div className={single ? "" : "writer-cells"}>
                {draft.story.panels.map((p, i) => {
                  const l = p.lines[single ? line : 0];
                  return (
                    <div key={i}>
                      <Stage small sheet page={p} time={single ? when(p) : printTime(p)} />
                      <strong>
                        {single ? "" : ["起", "承", "转", "合"][i] + " · "}
                        {setting(p)}
                      </strong>
                      <p>
                        {actingLabel(p.cast[l.speaker])} · {l.text}
                      </p>
                    </div>
                  );
                })}
              </div>
              <button
                className="wide accent"
                disabled={waiting}
                onClick={() => accept(draft.story, draft.sequel, line)}
              >
                {single
                  ? "仅替换第 " + (index + 1) + " 格"
                  : draft.sequel
                    ? "插入为下一话"
                    : "添加为新篇章"}
              </button>
              <p>
                {single
                  ? "保留其他格和本句时长。确认替换后可撤销。"
                  : "保留原稿，加入后可以逐格修改人物、场景和台词。"}
              </p>
            </>
          ) : single ? (
            <p>确认前不会修改原稿。AI 会参考前后格，重写本格旁白、选中台词及人物反应。</p>
          ) : (
            <>
              <h3>{waiting ? "正在匹配角色和场景…" : "四格预览"}</h3>
              <div className="writer-cells">
                {["起 · 交代情境", "承 · 推进故事", "转 · 意外变化", "合 · 收束结尾"].map((t) => (
                  <div className="writer-empty" key={t}>
                    {t}
                  </div>
                ))}
              </div>
              <p>每格配一句台词，生成后预览完整画面。确认前不会修改系列。</p>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
