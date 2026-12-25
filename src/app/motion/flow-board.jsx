"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { arrange, connect, flowNodes, patchNode, projectFlow } from "../../../motion/flow.mjs";
import { attach, blocks } from "../../../motion/blocks.mjs";
import { captureFlow, insertFlow } from "../../../motion/object-blocks.mjs";
import { outputs, branches, hasExit, routePatch, reachableClips } from "../../../motion/routes.mjs";
import { BranchEditor } from "./branch-editor";
import { Field } from "./field";
import { FlowDebugger } from "./flow-debugger";
import { EventPreview } from "./object-blocks";
import "./flow-board.css";

const storageKey = "motion-subflows-v1";
const mime = "application/x-flow-action";
const width = 274,
  portY = 142;
function line(a, b, offset = 0) {
  const x = a.x + width,
    y = a.y + portY + offset;
  if (b.x > x && b.x - x < 300 && Math.abs(b.y - y) < 480)
    return (
      "M" +
      x +
      " " +
      y +
      " C" +
      (x + 52) +
      " " +
      y +
      " " +
      (b.x - 52) +
      " " +
      b.y +
      " " +
      b.x +
      " " +
      b.y
    );
  const mid = a.y + (b.y < a.y + portY - 100 ? -32 : 302);
  return (
    "M" +
    x +
    " " +
    y +
    " C" +
    (x + 50) +
    " " +
    y +
    " " +
    (x + 50) +
    " " +
    mid +
    " " +
    x +
    " " +
    mid +
    " H" +
    b.x +
    " C" +
    (b.x - 50) +
    " " +
    mid +
    " " +
    (b.x - 50) +
    " " +
    b.y +
    " " +
    b.x +
    " " +
    b.y
  );
}

export function FlowBoard({ api, close }) {
  const { doc, scene, stageBox, change, travel, history, error, saved } = api;
  const modal = useRef(null),
    plane = useRef(null),
    scroll = useRef(null),
    gesture = useRef(null);
  const [debug, setDebug] = useState(false);
  const [drag, setDrag] = useState(null),
    [wire, setWire] = useState(null),
    [point, setPoint] = useState(null);
  const [zoom, setZoom] = useState(1),
    [preview, setPreview] = useState(false),
    [msg, say] = useState("");
  const [selected, select] = useState(api.current?.id),
    [query, search] = useState("");
  const nodes = useMemo(() => flowNodes(doc), [doc]);
  const { groups, visible, links } = useMemo(() => projectFlow(nodes), [nodes]);
  const [marked, mark] = useState([]),
    [name, rename] = useState("");
  const chosen = nodes.filter((n) => marked.includes(n.id) && !n.group);
  const defaults = useMemo(
    () => arrange(nodes.map((n) => ({ ...n, edges: [], next: null, trigger: null }))),
    [nodes],
  );
  const active = nodes.find((n) => n.ids.has(selected)) || nodes[0];
  const actions = [...saved, ...blocks];
  const positions = new Map(
    nodes.map((n) => [n.id, drag?.id === n.id ? drag.pos : n.pos || defaults.get(n.id)]),
  );
  const w = Math.max(1060, ...[...positions.values()].map((p) => p.x + 340)),
    h = Math.max(680, ...[...positions.values()].map((p) => p.y + 348));
  const [library, setLibrary] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(data)
        ? data.filter(
            (f) => typeof f?.name === "string" && f.layers?.length && Array.isArray(f.animations),
          )
        : [];
    } catch {
      return [];
    }
  });
  function store(list) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
      setLibrary(list);
      return true;
    } catch {
      say("收藏未保存，请检查浏览器存储空间");
      return false;
    }
  }
  function saveGroup() {
    const title = active.group.name;
    if (library.some((f) => f.name === title) && !confirm("更新收藏的「" + title + "」？")) return;
    const coords = new Map();
    for (const n of groups.get(title)) for (const id of n.ids) coords.set(id, positions.get(n.id));
    const item = captureFlow(doc, title, coords);
    if (store([item, ...library.filter((f) => f.name !== title)]))
      say("已收藏 " + title + " · 仅保留内部连线");
  }
  function reuse(item) {
    const y = Math.max(42, ...[...positions.values()].map((p) => p.y + 334));
    let id;
    cancel();
    if (
      change((d) => {
        id = insertFlow(d, item, y);
      })
    ) {
      select(id);
      say("已插入 " + item.name + " · 新副本使用独立变量");
      const x = item.layers[0].flowPosition?.x || 44;
      requestAnimationFrame(() =>
        scroll.current?.scrollTo(Math.max(0, x * zoom - 40), y * zoom - 32),
      );
    }
  }
  const reachable = reachableClips(nodes.filter((n) => n.actions.length));
  function groupEdit(list, group) {
    cancel();
    if (
      change((d) => {
        for (const n of list) patchNode(d, n, { group });
      })
    ) {
      mark([]);
      rename("");
      select(list[0].id);
      say("");
    }
  }
  function createGroup() {
    if (groups.has(name.trim())) return say("已有同名子流程");
    groupEdit(chosen, { name: name.trim(), collapsed: true });
  }
  function offset(n, slot) {
    if (n.group?.collapsed) return 0;
    if (hasExit(n.logic)) return slot === "after" || slot === branches(n.logic).length ? 28 : -28;
    return n.logic.mode === "if" ? (slot ? 28 : -28) : 0;
  }
  useLayoutEffect(() => {
    const el = modal.current;
    el.showModal();
    setZoom(Math.max(0.45, Math.min(1, scroll.current.clientWidth / 1060)));
    return () => el.close();
  }, []);
  function patch(n, data) {
    say("");
    if (data.logic) cancel();
    return change((d) => patchNode(d, n, data));
  }
  function link(to) {
    if (!wire) {
      say("先选择来源节点右侧的输出端");
      return;
    }
    const issue = connect(nodes, wire.id, to.id);
    setWire(null);
    setPoint(null);
    if (issue) {
      say(issue);
      return;
    }
    if (to.group?.collapsed) return say("请展开子流程后选择具体连接对象");
    const source = nodes.find((n) => n.id === wire.id);
    if (hasExit(source.logic) && source.edges.includes(to.id))
      return say("入口、分支和出口请选择不同对象");
    if (wire.slot === "after") {
      patch(source, { logic: { after: to.id } });
      return;
    }
    if (source.logic.mode === "parallel" && source.edges.includes(to.id))
      return say("此目标已在并行分支中");
    const slot = source.logic.mode === "parallel" ? branches(source.logic).length : wire.slot;
    if (patch(source, { logic: routePatch(source.logic, slot, to.id) }))
      say(source.name + " → " + to.name);
  }
  function add(n, item) {
    if (!n || !item) return;
    if (n.group?.collapsed) return say("请展开子流程后添加动作");
    select(n.id);
    if (change((d) => attach(d, [...n.ids], item, "after", 0)))
      say("已顺接 " + item.name + " · " + n.name);
  }
  function remove(n, a) {
    if (!a.block || a.targets.some((id) => !n.ids.has(id))) return;
    if (
      change((d) => {
        d.animations = d.animations.filter((x) => x.id !== a.id);
      })
    )
      say("已移除 " + a.block + " · 后续动作保留原时间");
  }
  function coord(e) {
    const r = plane.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
  }
  function begin(e, n, kind, slot = 0) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { kind, n, p: coord(e), origin: positions.get(n.id) };
    select(n.id);
    say("");
    setWire(kind === "wire" ? { ...n, slot } : null);
  }
  function move(e) {
    const g = gesture.current;
    if (!g) return;
    const p = coord(e);
    if (g.kind === "wire") {
      setPoint(p);
      return;
    }
    const clamp = (v) => Math.max(40, Math.min(50000, Math.round(v)));
    g.pos = { x: clamp(g.origin.x + p.x - g.p.x), y: clamp(g.origin.y + p.y - g.p.y) };
    setDrag({ id: g.n.id, pos: g.pos });
  }
  function cancel() {
    gesture.current = null;
    setDrag(null);
    setPoint(null);
    setWire(null);
  }
  function end(e) {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    setDrag(null);
    setPoint(null);
    if (g.pos && g.n.group?.collapsed) {
      const list = groups.get(g.n.group.name);
      const shift = (axis) => {
        const values = list.map((n) => (n.pos || defaults.get(n.id))[axis]);
        return Math.max(
          40 - Math.min(...values),
          Math.min(50000 - Math.max(...values), g.pos[axis] - g.origin[axis]),
        );
      };
      const dx = shift("x"),
        dy = shift("y");
      change((d) => {
        for (const n of list) {
          const p = n.pos || defaults.get(n.id);
          patchNode(d, n, { pos: { x: p.x + dx, y: p.y + dy } });
        }
      });
    } else if (g.pos) patch(g.n, { pos: g.pos });
    if (g.kind === "wire") {
      const id = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-flow]")
        ?.dataset.flow;
      const to = nodes.find((n) => n.id === id);
      if (to && to.id !== g.n.id) link(to);
      else if (!to) setWire(null);
    }
  }
  function layout() {
    const positions = arrange(nodes);
    change((d) => {
      for (const n of nodes) patchNode(d, n, { pos: positions.get(n.id) });
    });
    scroll.current.scrollTo(0, 0);
    cancel();
  }
  return (
    <dialog
      className="flow-board"
      aria-label="积木编排画布"
      ref={modal}
      onCancel={(e) => {
        if (e.target !== modal.current) return;
        if (wire) {
          e.preventDefault();
          cancel();
        } else close();
      }}
    >
      <header>
        <strong>积木编排</strong>
        <small>{nodes.length} 个对象</small>
        <button
          disabled={!history.current.past.length}
          onClick={() => {
            cancel();
            say("");
            travel(false);
          }}
        >
          撤销
        </button>
        <button
          disabled={!history.current.future.length}
          onClick={() => {
            cancel();
            say("");
            travel(true);
          }}
        >
          重做
        </button>
        <button onClick={layout}>自动排列</button>
        <button aria-label="缩小画布" onClick={() => setZoom((z) => Math.max(0.35, z - 0.1))}>
          −
        </button>
        <button title="还原比例" onClick={() => setZoom(1)}>
          {Math.round(zoom * 100)}%
        </button>
        <button aria-label="放大画布" onClick={() => setZoom((z) => Math.min(1.6, z + 0.1))}>
          ＋
        </button>
        <button
          disabled={!nodes.some((n) => n.actions.length) || !!doc.flowSource}
          onClick={() => setDebug(true)}
        >
          调试与时间轴
        </button>
        <button className="flow-play" disabled={!reachable.length} onClick={() => setPreview(true)}>
          ▶ 交互预览
        </button>
        <button onClick={close}>完成</button>
      </header>
      <div className="flow-main">
        <aside>
          {active && (
            <div className="flow-config">
              <b title={active.name}>{active.group?.collapsed ? active.group.name : active.name}</b>
              {active.group && (
                <>
                  <button
                    onClick={() =>
                      groupEdit(groups.get(active.group.name), {
                        ...active.group,
                        collapsed: !active.group.collapsed,
                      })
                    }
                  >
                    {active.group.collapsed ? "展开子流程" : "折叠子流程"}
                  </button>
                  <button onClick={saveGroup}>收藏子流程</button>
                  <button onClick={() => groupEdit(groups.get(active.group.name), undefined)}>
                    解除子流程
                  </button>
                </>
              )}
              {!active.group?.collapsed && (
                <BranchEditor
                  key={active.id}
                  node={active}
                  nodes={nodes}
                  update={(logic) => patch(active, { logic })}
                />
              )}
            </div>
          )}
          <div className="flow-config">
            <b>子流程 · 已选 {chosen.length}</b>
            <p>勾选节点标题旁的方框来组合</p>
            {chosen.length > 0 && (
              <>
                <input
                  aria-label="子流程名称"
                  placeholder="子流程名称"
                  maxLength={24}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
                <button disabled={chosen.length < 2 || !name.trim()} onClick={createGroup}>
                  创建并折叠
                </button>
                <button onClick={() => mark([])}>取消选择</button>
              </>
            )}
          </div>
          {library.length > 0 && (
            <div className="flow-config">
              <b>收藏的子流程 · {library.length}</b>
              <p>保存在本机浏览器，点击插入独立副本</p>
              {library.map((item) => (
                <div key={item.name} className="flow-saved">
                  <button
                    title={item.name}
                    aria-label={"插入子流程 " + item.name}
                    onClick={() => reuse(item)}
                  >
                    <span>＋ {item.name}</span>
                  </button>
                  <button
                    aria-label={"删除收藏 " + item.name}
                    onClick={() => {
                      if (confirm("删除收藏「" + item.name + "」？"))
                        store(library.filter((f) => f !== item));
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <b>动作积木</b>
          <p>拖入节点，或点击添加到当前对象</p>
          <input
            type="search"
            placeholder="搜索动作或组合"
            aria-label="编排搜索"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {actions
            .filter((a) => (a.name + a.category).includes(query.trim()))
            .map((a) => (
              <button
                key={a.name}
                draggable
                onDragStart={(e) => e.dataTransfer.setData(mime, a.name)}
                onClick={() => add(active, a)}
              >
                <span>{a.name}</span>
                <small>{a.category}</small>
              </button>
            ))}
        </aside>
        <div className="flow-scroll" ref={scroll}>
          <div style={{ width: w * zoom, height: h * zoom, overflow: "hidden" }}>
            <div
              ref={plane}
              className="flow-plane"
              style={{ width: w, height: h, transform: "scale(" + zoom + ")" }}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={cancel}
              onPointerDown={(e) => {
                if (e.target === plane.current) cancel();
              }}
            >
              <svg aria-hidden="true">
                {links.map(({ from, to, source, slot }) => {
                  const target = positions.get(to.id);
                  return (
                    <path
                      key={source.id + "-" + slot}
                      stroke={
                        hasExit(source.logic) && slot === branches(source.logic).length
                          ? "#ffd18a"
                          : source.logic.mode === "if"
                            ? slot
                              ? "#ffb980"
                              : "#95e59c"
                            : source.logic.mode === "parallel"
                              ? "#a7baff"
                              : "#92dac9"
                      }
                      strokeDasharray={slot && source.logic.mode === "if" ? "6 3" : undefined}
                      d={line(
                        positions.get(from.id),
                        { x: target.x, y: target.y + portY },
                        offset(from, slot),
                      )}
                    />
                  );
                })}
                {wire && point && (
                  <path
                    strokeDasharray="6 4"
                    d={line(positions.get(wire.id), point, offset(wire, wire.slot))}
                  />
                )}
              </svg>
              {visible.map((n) => {
                const pos = positions.get(n.id),
                  logic = n.logic;
                if (n.group?.collapsed) {
                  const list = groups.get(n.group.name);
                  return (
                    <section
                      className="folded"
                      key={n.id}
                      data-flow={n.id}
                      data-selected={list.includes(active)}
                      style={{ left: pos.x, top: pos.y, width }}
                      onPointerDown={() => select(n.id)}
                    >
                      <div className="flow-handle" onPointerDown={(e) => begin(e, n, "move")}>
                        <span>⠿</span>
                        <b>{n.group.name}</b>
                        <small>子流程</small>
                      </div>
                      <small>
                        {list.length} 个对象 · {list.filter((t) => t.trigger).length} 个事件
                      </small>
                      <div className="flow-stack">
                        {list.map((t) => (
                          <span key={t.id}>{t.name}</span>
                        ))}
                      </div>
                      <button onClick={() => groupEdit(list, { ...n.group, collapsed: false })}>
                        展开编辑
                      </button>
                    </section>
                  );
                }
                const set = (values) => patch(n, { logic: values });
                return (
                  <section
                    key={n.id}
                    data-flow={n.id}
                    data-selected={active === n}
                    style={{ left: pos.x, top: pos.y, width }}
                    onPointerDown={() => select(n.id)}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes(mime)) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      add(
                        n,
                        actions.find((a) => a.name === e.dataTransfer.getData(mime)),
                      );
                    }}
                  >
                    <div className="flow-handle" onPointerDown={(e) => begin(e, n, "move")}>
                      {!n.group ? (
                        <input
                          type="checkbox"
                          aria-label={"选择 " + n.name}
                          checked={marked.includes(n.id)}
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            mark(
                              e.target.checked
                                ? [...marked, n.id]
                                : marked.filter((x) => x !== n.id),
                            )
                          }
                        />
                      ) : (
                        <button
                          className="flow-group-tag"
                          title={"折叠 " + n.group.name}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() =>
                            groupEdit(groups.get(n.group.name), { ...n.group, collapsed: true })
                          }
                        >
                          {n.group.name}
                        </button>
                      )}
                      <span>⠿</span>
                      <b title={n.name}>{n.name}</b>
                      <small>{n.ids.size} 层</small>
                    </div>
                    <div className="flow-options">
                      <select
                        aria-label={n.name + " 触发方式"}
                        value={n.trigger || ""}
                        onChange={(e) => patch(n, { trigger: e.target.value })}
                      >
                        <option value="">仅联动</option>
                        <option value="click">点击</option>
                        <option value="hover">移入</option>
                      </select>
                      <select
                        aria-label={n.name + " 触发条件"}
                        value={logic.condition || "always"}
                        onChange={(e) => set({ condition: e.target.value })}
                      >
                        <option value="always">随时重启</option>
                        <option value="idle">仅空闲时</option>
                        <option value="once">仅一次</option>
                      </select>
                    </div>
                    <div className="flow-options">
                      <Field
                        label="等待 ms"
                        type="number"
                        value={logic.delay ?? 0}
                        onCommit={(delay) => set({ delay })}
                      />
                      <Field
                        label="播放次数"
                        type="number"
                        value={logic.repeat ?? 1}
                        onCommit={(repeat) => set({ repeat })}
                      />
                    </div>
                    <div className="flow-stack">
                      {n.actions.map((a) => (
                        <span key={a.id} title={a.id + " · " + a.duration + " ms"}>
                          {a.block || a.id}
                          {a.block && a.targets.every((id) => n.ids.has(id)) && (
                            <button aria-label={"移除 " + a.id} onClick={() => remove(n, a)}>
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                      {!n.actions.length && "拖入动作积木"}
                    </div>
                    <div className="flow-next">
                      {logic.mode === "parallel" && (
                        <small>{logic.waitAll ? "等待全部" : "并行"}</small>
                      )}
                      {logic.mode === "loop" && <small>循环 ×{logic.loops ?? 3}</small>}
                      {logic.fromState && <small>{logic.fromState}</small>}
                      {logic.toState && <small>→ {logic.toState}</small>}
                      {logic.listen && <small>收 · {logic.listen}</small>}
                      {logic.emit && <small>发 · {logic.emit}</small>}
                      {logic.write && (
                        <small>
                          {logic.write}
                          {logic.operation === "set" ? "=" : "+="}
                          {logic.amount ?? 1}
                        </small>
                      )}
                      {logic.mode === "if" && <small>条件</small>}
                      {outputs(logic).map(
                        (id, i) =>
                          id && (
                            <button
                              key={i}
                              title="断开联动"
                              onClick={() =>
                                set(
                                  i === branches(logic).length
                                    ? { after: undefined }
                                    : routePatch(logic, i, undefined),
                                )
                              }
                            >
                              {i === branches(logic).length
                                ? "出口 "
                                : logic.mode === "if"
                                  ? i
                                    ? "否 "
                                    : "是 "
                                  : "→ "}
                              {nodes.find((t) => t.ids.has(id))?.name || "目标失效"} ×
                            </button>
                          ),
                      )}
                      {!outputs(logic).some(Boolean) && <small>完成后 · 结束</small>}
                    </div>
                    <button
                      className="flow-port input"
                      aria-label={"连接到 " + n.name}
                      onClick={() => link(n)}
                    >
                      ›
                    </button>
                    {(logic.mode === "if"
                      ? ["是", "否"]
                      : hasExit(logic)
                        ? [logic.mode === "loop" ? "入" : "并", "出"]
                        : ["›"]
                    ).map((label, index) => {
                      const slot = label === "出" ? "after" : index;
                      return (
                        <button
                          key={slot}
                          className="flow-port output"
                          data-case={label !== "›" ? index : undefined}
                          style={{ top: 130 + offset(n, slot) }}
                          aria-label={"从 " + n.name + " 连线" + (label !== "›" ? label : "")}
                          aria-pressed={wire?.id === n.id && slot === wire.slot}
                          onPointerDown={(e) => begin(e, n, "wire", slot)}
                          onClick={(e) => {
                            if (!e.detail) setWire({ ...n, slot });
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <footer role="status">
        {error ||
          (wire
            ? "拖到目标节点，或点击目标左侧端口 · Esc 取消"
            : msg || "拖动标题移动节点 · 从右侧圆点拖出连线 · 设置点击或移入后可预览")}
      </footer>
      {debug && (
        <FlowDebugger api={api} nodes={nodes} close={() => setDebug(false)} finish={close} />
      )}
      {preview && (
        <EventPreview
          scene={scene}
          clips={[...reachable]}
          stageBox={stageBox}
          close={() => setPreview(false)}
        />
      )}
    </dialog>
  );
}
