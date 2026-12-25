"use client";
import { useState } from "react";
import { Field } from "./field";
import { outputs, branches, hasExit, changeMode, routePatch } from "../../../motion/routes.mjs";

export function BranchEditor({ node, nodes, update }) {
  const logic = node.logic || {},
    mode = logic.mode || "single";
  const [warning, warn] = useState("");
  const targets = nodes.filter((n) => !n.ids.has(node.id) && n.actions.length);
  const ids = branches(logic);
  if (mode === "parallel" && ids[0]) ids.push(undefined);
  function switchMode(mode) {
    const limit = ["single", "loop"].includes(mode) ? 1 : mode === "if" ? 2 : Infinity;
    const count = new Set(outputs(logic).filter(Boolean)).size;
    if (
      count > limit &&
      !confirm("切换后仅保留前 " + limit + " 个目标，其余连接将断开。确定切换吗？")
    )
      return;
    warn("");
    update(changeMode(logic, mode));
  }
  function assign(slot, id) {
    warn("");
    const pending = new Set([id]);
    for (const key of pending) {
      if (node.ids.has(key)) {
        warn("连线会形成循环，请更换目标");
        return;
      }
      const target = nodes.find((n) => n.ids.has(key));
      if (target) for (const link of outputs(target.logic)) if (link) pending.add(link);
    }
    update(slot === "after" ? { after: id } : routePatch(logic, slot, id));
  }
  return (
    <div className="branch-editor">
      <label>
        完成后执行
        <select aria-label="分支模式" value={mode} onChange={(e) => switchMode(e.target.value)}>
          <option value="single">顺序联动</option>
          <option value="parallel">并行分支</option>
          <option value="if">条件分支</option>
          <option value="loop">循环积木</option>
        </select>
      </label>
      {mode === "if" && (
        <label>
          判断条件
          <select value={logic.test || "first"} onChange={(e) => update({ test: e.target.value })}>
            <option value="first">本次预览首次完成</option>
            <option value="odd">第奇数次完成</option>
            <option value="variable">变量比较</option>
            <option value="click">起点由点击触发</option>
          </select>
        </label>
      )}
      {mode === "if" && logic.test === "variable" && (
        <>
          <Field
            label="读取变量"
            value={logic.read || ""}
            onCommit={(v) => update({ read: v.trim() || undefined })}
          />
          <label>
            比较方式
            <select
              value={logic.compare || "gte"}
              onChange={(e) => update({ compare: e.target.value })}
            >
              <option value="gte">大于等于</option>
              <option value="gt">大于</option>
              <option value="eq">等于</option>
              <option value="lt">小于</option>
              <option value="lte">小于等于</option>
            </select>
          </label>
          <Field
            label="比较值"
            type="number"
            value={logic.threshold ?? 1}
            onCommit={(threshold) => update({ threshold })}
          />
        </>
      )}
      {mode === "loop" && (
        <>
          <Field
            label="循环轮数"
            type="number"
            value={logic.loops ?? 3}
            onCommit={(loops) => update({ loops })}
          />
          <Field
            label="轮间隔 ms"
            type="number"
            value={logic.gap ?? 0}
            onCommit={(gap) => update({ gap })}
          />
        </>
      )}
      {mode === "parallel" && (
        <label>
          并行汇合
          <select
            value={logic.waitAll ? "all" : "first"}
            onChange={(e) => update({ waitAll: e.target.value === "all", after: undefined })}
          >
            <option value="first">最先到达</option>
            <option value="all">等待全部完成</option>
          </select>
        </label>
      )}
      {ids.map((id, i) => {
        const label =
          mode === "if"
            ? i
              ? "否则"
              : "满足条件"
            : mode === "parallel"
              ? id
                ? "并行目标 " + (i + 1)
                : "添加并行目标"
              : mode === "loop"
                ? "循环入口"
                : "完成后联动";
        const target = targets.find((n) => n.ids.has(id));
        return (
          <label key={i} data-case={mode === "if" ? i : undefined}>
            {label}
            <select
              value={target?.id || ""}
              onChange={(e) => assign(i, e.target.value || undefined)}
            >
              <option value="">
                {id && !target
                  ? "目标失效"
                  : mode === "parallel"
                    ? id
                      ? "移除"
                      : "选择对象"
                    : "结束"}
              </option>
              {targets.map((t) => (
                <option
                  key={t.id}
                  value={t.id}
                  disabled={
                    (hasExit(logic) && t.ids.has(logic.after)) ||
                    (mode === "parallel" && ids.some((x, j) => j !== i && t.ids.has(x)))
                  }
                >
                  {t.name}
                </option>
              ))}
            </select>
            {id && !target && <button onClick={() => assign(i, undefined)}>清除失效目标</button>}
          </label>
        );
      })}
      {hasExit(logic) && (
        <>
          <label>
            {mode === "loop" ? "循环后执行" : "全部完成后执行"}
            <select
              value={targets.find((t) => t.ids.has(logic.after))?.id || ""}
              onChange={(e) => assign("after", e.target.value || undefined)}
            >
              <option value="">结束</option>
              {targets.map((t) => (
                <option key={t.id} value={t.id} disabled={ids.some((id) => t.ids.has(id))}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <small>
            {mode === "loop" ? "重复入口及后续动作。" : "等待每条分支及后续动作。"}
            把共同下游选作出口，它只会在最后执行一次。
          </small>
        </>
      )}
      <details className="flow-variable" open={!!logic.write || undefined}>
        <summary>变量积木{logic.write ? " · " + logic.write : ""}</summary>
        <Field
          label="写入变量"
          value={logic.write || ""}
          onCommit={(v) => update({ write: v.trim() || undefined })}
        />
        <label>
          变量操作
          <select
            value={logic.operation || "add"}
            onChange={(e) => update({ operation: e.target.value })}
          >
            <option value="add">累加</option>
            <option value="set">赋值</option>
          </select>
        </label>
        <Field
          label="操作数"
          type="number"
          value={logic.amount ?? 1}
          onCommit={(amount) => update({ amount })}
        />
        <small>同名变量共享，初值为 0。动作完成后先写入再判断。清空名称停用。</small>
      </details>
      <details className="flow-variable">
        <summary>动画状态机</summary>
        <small>同名状态机共享状态，初始为「待机」。留空可接受任意状态或保持原状态。</small>
        {[
          ["machine", "状态机名称"],
          ["fromState", "允许进入的状态"],
          ["toState", "完成后切换到"],
        ].map(([key, label]) => (
          <Field
            key={key}
            label={label}
            value={logic[key] ?? (key === "machine" ? "主状态" : "")}
            onCommit={(v) => update({ [key]: v.trim() || undefined })}
          />
        ))}
      </details>
      <details className="flow-variable">
        <summary>事件广播</summary>
        <small>动作完成后先切换状态，再同时触发所有同名接收者。留空停用。</small>
        {[
          ["listen", "接收事件"],
          ["emit", "广播事件"],
        ].map(([key, label]) => (
          <Field
            key={key}
            label={label}
            value={logic[key] || ""}
            onCommit={(v) => update({ [key]: v.trim() || undefined })}
          />
        ))}
      </details>
      {warning && <small role="alert">{warning}</small>}
      {mode === "parallel" && !logic.waitAll && (
        <small>所有目标同时启动，共同下游只响应最先到达的分支。</small>
      )}
      {mode === "if" && <small>每轮重复全部完成后判断一次。</small>}
    </div>
  );
}
