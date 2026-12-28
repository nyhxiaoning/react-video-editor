import { useState, useRef, useEffect } from "react";
import { castNotes, recap } from "./continuity.mjs";

export function SeriesMemory({ series, close, save }) {
  const dialog = useRef(null);
  const [canon, setCanon] = useState(series.memory?.canon ?? "");
  const [notes, setNotes] = useState(series.memory?.roles ?? {});
  const [summaries, setSummaries] = useState(series.episodes.map((e) => e.summary ?? ""));
  const roles = castNotes(series);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="comic-writer memory-editor"
      onCancel={close}
      aria-label="系列记忆"
    >
      <h3>
        系列记忆 · {series.name}
        <button onClick={close}>取消</button>
      </h3>
      <p>
        仅用于本系列。生成时会读取这里的文字和各话最新内容，长篇会压缩。把不能忘记的关系和伏笔写入固定设定。
      </p>
      <label>
        固定设定
        <textarea
          maxLength={1800}
          rows={3}
          value={canon}
          onChange={(e) => setCanon(e.target.value)}
          placeholder="例如，猫和柴犬是室友，只有猫知道阁楼的秘密。"
        />
      </label>
      <div className="writer-body">
        <section>
          <h4>角色档案 · {roles.length}</h4>
          {roles.map((r) => (
            <label key={r.key}>
              {r.name} · {r.kind}
              <textarea
                rows={2}
                maxLength={320}
                placeholder="性格、口头禅、人物关系"
                value={notes[r.key] ?? ""}
                onChange={(e) => setNotes({ ...notes, [r.key]: e.target.value })}
              />
            </label>
          ))}
        </section>
        <section>
          <h4>剧情时间线 · {summaries.length} 话</h4>
          {series.episodes.map((e, i) => (
            <details key={i}>
              <summary>
                第 {i + 1} 话 · {e.title} · {summaries[i].trim() ? "手写" : "自动"}
              </summary>
              <p>{recap(e) || "暂无剧情"}</p>
              <textarea
                rows={3}
                aria-label={"第 " + (i + 1) + " 话摘要"}
                maxLength={650}
                value={summaries[i]}
                placeholder="填写摘要替代自动记录，清空后恢复自动"
                onChange={(ev) =>
                  setSummaries(summaries.map((s, n) => (n === i ? ev.target.value : s)))
                }
              />
            </details>
          ))}
        </section>
      </div>
      <button className="wide accent" onClick={() => save({ canon, roles: notes }, summaries)}>
        保存系列记忆
      </button>
    </dialog>
  );
}
