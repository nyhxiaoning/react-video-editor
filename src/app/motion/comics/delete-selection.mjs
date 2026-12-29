import { objectKind, objectLine, groupKey, nextSpeaker, removeItem } from "./composition.mjs";
import { moveLine } from "./sheets.mjs";

// Resolve the command before entering edit(), so a blocked command never adds undo history.
export function deletionFor(page, key, current) {
  if (!key) return null;
  current = objectLine(key, current);
  key = objectKind(key);
  const group = groupKey(key);
  if (page.locked?.includes(group)) return { reason: "请先在图层中解锁该对象" };
  if (page.hidden?.includes(group)) return { reason: "请先在图层中显示该对象" };
  if (key === "caption" && page.caption.trim()) {
    return {
      label: "删除分镜旁白",
      run(p) {
        p.caption = "";
        delete p.captionLayout;
      },
    };
  }
  if (group === "bubble" && page.lines[current]?.text.trim()) {
    const remove = key === "bubble" && page.lines.length > 1;
    const focus = Math.min(current, page.lines.length - 2);
    return {
      label: remove ? "删除当前气泡和台词" : "清空当前对白文字",
      time: remove ? page.lines.slice(0, focus).reduce((t, l) => t + l.ms, 0) : undefined,
      run(p) {
        if (remove) moveLine(p, current, null);
        else {
          const line = p.lines[current];
          line.text = "";
          if (key === "bubble") {
            delete line.tail;
            delete line.layout;
            delete line.textLayout;
          }
        }
      },
    };
  }
  const match = /^(actor|prop|label)(\d+)$/.exec(key);
  if (!match) return null;
  const [, type, index] = match,
    i = Number(index);
  if (type === "actor") {
    if (!page.cast[i]?.enabled) return null;
    if (nextSpeaker(page, i) === i) return { reason: "每格至少保留一个出场角色" };
    // The two fixed slots are required for positioning, speaker assignment and backup import.
    if (i < 2)
      return {
        label: "移出当前格（保留角色槽位）",
        run(p) {
          p.cast[i].enabled = false;
          const speaker = nextSpeaker(p, i);
          for (const line of p.lines) if (line.speaker === i) line.speaker = speaker;
        },
      };
  } else if (!(type === "prop" ? page.props : page.labels)?.[i]) return null;
  return {
    label: { actor: "移除角色", prop: "删除场景物件", label: "删除自由文字" }[type],
    run: (p) => removeItem(p, type, i),
  };
}
