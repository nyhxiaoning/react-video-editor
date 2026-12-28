"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  RiSideBarLine,
  RiFullscreenLine,
  RiFullscreenExitLine,
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiAddLine,
  RiSubtractLine,
  RiExpandWidthLine,
} from "@remixicon/react";
import { useBoardNavigation } from "./use-board-navigation";
import { BoardMinimap } from "./board-minimap";
import { BoardDivider } from "./board-divider";
import { BoardPreview, seconds } from "./board-preview";
import { ActionEditor, actionDrag } from "./action-editor";
import { distribute, editAction, timingGroups } from "../../../motion/flow-timing.mjs";
import { LivePanel } from "./live-panel";
import { exampleProject, examples } from "./flow-examples.mjs";
import {
  editStack,
  snapInput,
  arrange,
  connect,
  flowNodes,
  patchNode,
  projectFlow,
} from "../../../motion/flow.mjs";
import { attach, blocks } from "../../../motion/blocks.mjs";
import { captureFlow, insertFlow, targetStart } from "../../../motion/object-blocks.mjs";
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
  const [available, measure] = useState(1060);
  const [sidebar, toggleSidebar] = useState(null);
  const [liveSidebar, setLiveSidebar] = useState(true);
  const [preview, setPreview] = useState(false),
    [msg, say] = useState("");
  const [selected, select] = useState(api.current?.id),
    [query, search] = useState("");
  const nodes = useMemo(() => flowNodes(doc), [doc]);
  const { groups, visible, links } = useMemo(() => projectFlow(nodes), [nodes]);
  const [marked, mark] = useState([]),
    [name, rename] = useState("");
  const [request, requestPreview] = useState(null),
    [fit, setFit] = useState(false);
  function show(n, offset = 0) {
    select(n.id);
    requestPreview({ id: n.id, offset });
  }
  const [magnet, setMagnet] = useState(true),
    [live, setLive] = useState(null),
    [loading, setLoading] = useState(false);
  const breaks = useRef(new Set());
  const [, refresh] = useState(0);
  const chosen = nodes.filter((n) => marked.includes(n.id));
  const topGroups = [...groups].filter(([key, list]) => list[0].stack[0].name === key);
  function toggleGroup(list, on) {
    const ids = list.map((n) => n.id);
    mark(on ? [...new Set([...marked, ...ids])] : marked.filter((id) => !ids.includes(id)));
  }
  function breakpoint(n) {
    const list = n.group?.collapsed ? groups.get(n.group.name) : [n];
    const enabled = list.some((t) => breaks.current.has(t.id));
    return (
      <button
        className="flow-break"
        aria-label={"断点 " + (n.group?.collapsed ? n.group.name : n.name)}
        aria-pressed={enabled}
        title={enabled ? "取消断点" : "在执行前暂停"}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          for (const t of list)
            if (enabled) breaks.current.delete(t.id);
            else breaks.current.add(t.id);
          refresh((x) => x + 1);
        }}
      >
        ●
      </button>
    );
  }
  function liveClass(list) {
    if (!live?.entry) return "";
    if (list.some((n) => n.id === live.entry.id)) return "focus";
    if (list.some((n) => live.current.has(n.id))) return "running";
    return list.some((n) => live.path.has(n.id)) ? "visited" : "";
  }
  useLayoutEffect(() => {
    if (live?.entry)
      plane.current
        .querySelector('[data-run="focus"]')
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [live?.entry]);
  async function loadExample(id) {
    setLoading(true);
    try {
      const next = id ? await exampleProject(id) : doc.exampleSource;
      if (
        change((d) => {
          for (const key of Object.keys(d)) delete d[key];
          Object.assign(d, next);
          if (id) d.exampleSource = doc.exampleSource || doc;
        })
      ) {
        const target = next.flowPlan?.[0]?.id || next.layers[0].id;
        api.choose(target);
        select(target);
        cancel();
        mark([]);
        breaks.current.clear();
        fitWidth();
        say(id ? "案例已载入 · 点击「实时调试」查看执行路径" : "已返回原项目");
      }
    } catch (e) {
      say(e.message);
    } finally {
      setLoading(false);
    }
  }
  const columns = available >= 880 ? 3 : available >= 566 ? 2 : 1;
  const defaults = useMemo(
    () =>
      arrange(
        nodes.map((n) => ({ ...n, edges: [], next: null, trigger: null })),
        columns,
      ),
    [nodes, columns],
  );
  const active = nodes.find((n) => n.ids.has(selected)) || nodes[0];
  const actions = [...saved, ...blocks];
  const positions = new Map(
    nodes.map((n) => [n.id, drag?.id === n.id ? drag.pos : n.pos || defaults.get(n.id)]),
  );
  const extent = visible.map((n) => positions.get(n.id));
  const w = Math.max(362, ...extent.map((p) => p.x + 318));
  const h = Math.max(330, ...extent.map((p) => p.y + 318));
  const baseWidth = drag ? gesture.current?.baseWidth || w : w;
  const {
    fullscreen,
    toggleFullscreen,
    exitFullscreen,
    zoom,
    zoomAt,
    centerOn,
    fitWidth,
    manual,
    handlers,
  } = useBoardNavigation({
    modal,
    scroll,
    plane,
    gesture,
    autoZoom: Math.min(1, available / baseWidth),
  });
  const fullLabel = fullscreen ? "退出全屏编辑" : "全屏编辑";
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
      requestAnimationFrame(() =>
        plane.current
          ?.querySelector(`[data-flow="${CSS.escape(id)}"]`)
          ?.scrollIntoView({ block: "nearest", inline: "nearest" }),
      );
    }
  }
  const reachable = reachableClips(nodes.filter((n) => n.actions.length));
  function groupEdit(list, group, key = group?.name) {
    cancel();
    if (
      change((d) => {
        for (const n of list) editStack(d, n, group, key);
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
    groupEdit(chosen, { name: name.trim(), collapsed: true }, null);
  }
  function offset(n, slot) {
    if (n.group?.collapsed) return 0;
    if (hasExit(n.logic)) return slot === "after" || slot === branches(n.logic).length ? 28 : -28;
    return n.logic.mode === "if" ? (slot ? 28 : -28) : 0;
  }
  useLayoutEffect(() => {
    const el = modal.current;
    el.showModal();
    const area = scroll.current;
    const resize = () => measure(Math.max(1, area.clientWidth - 1));
    const observer = new ResizeObserver(resize);
    observer.observe(area);
    resize();
    return () => {
      observer.disconnect();
      el.close();
    };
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
  const [actionChoice, setActionChoice] = useState(null);
  const [addMode, setAddMode] = useState("after");
  function chooseAction(n, id, offset) {
    setActionChoice({ node: n.id, id });
    show(n, offset);
    if (sidebar === false) toggleSidebar(null);
    if (window.matchMedia("(max-width: 770px)").matches) toggleSidebar(true);
    requestAnimationFrame(() => modal.current?.querySelector("aside")?.scrollTo(0, 0));
  }
  function commitAction(n, id, patch, autoplay = true) {
    if (live) return false;
    const ok = change((d) => editAction(d, n, id, patch));
    if (ok) {
      setActionChoice({ node: n.id, id });
      if (autoplay) show(n);
      if (autoplay)
        requestAnimationFrame(() =>
          plane.current
            ?.querySelector('.flow-segment[aria-pressed="true"]')
            ?.scrollIntoView({ block: "nearest", inline: "nearest" }),
        );
      say("已更新动作 · " + id);
    }
    return ok;
  }
  function add(n, item) {
    if (!n || !item) return;
    if (n.group?.collapsed) return say("请展开子流程后添加动作");
    select(n.id);
    const fixed = fit && n.actions.length;
    const parallel = addMode === "parallel" && n.actions.length > 0;
    const at = parallel ? timingGroups(n).at(-1).start : 0;
    let added;
    let start = 0;
    if (
      change((d) => {
        const result = attach(d, [...n.ids], item, parallel ? "cursor" : "after", at);
        if (parallel && result.shift)
          throw Error("无法并行：同一图层的属性时间重叠，请改用顺接或调整开始时间");
        added = result.id;
        if (fixed) {
          const updated = flowNodes(d).find((x) => x.id === n.id);
          distribute(d, updated, (n.end - n.start) * (n.logic.repeat || 1) + (n.logic.delay || 0));
        } else if (n.actions.length) start = result.start - n.start;
      })
    ) {
      setActionChoice({ node: n.id, id: added });
      show(n);
      requestAnimationFrame(() => {
        const stack = plane.current?.querySelector('[data-selected="true"] .flow-stack');
        if (stack) stack.scrollTop = stack.scrollHeight;
      });
      say(
        (fixed
          ? "已保持总时长并均分"
          : (parallel ? "已并行" : "已顺接") + " · 从 " + seconds(start) + " 开始") +
          " · " +
          item.name +
          " · " +
          n.name,
      );
    }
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
    gesture.current = { baseWidth: w, kind, n, p: coord(e), origin: positions.get(n.id) };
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
    g.snap = magnet && !e.altKey ? snapInput(nodes, visible, positions, g.n, g.pos, zoom) : null;
    if (g.snap) g.pos = g.snap.pos;
    setDrag({ id: g.n.id, pos: g.pos, snap: g.snap });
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
    } else if (g.snap) {
      change((d) => {
        patchNode(d, g.n, { pos: g.pos });
        patchNode(d, g.snap.from, { logic: { next: g.n.id } });
      });
      say("已吸附并连接 " + g.snap.from.name + " → " + g.n.name);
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
    const positions = arrange(nodes, columns);
    fitWidth();
    change((d) => {
      for (const n of nodes) patchNode(d, n, { pos: positions.get(n.id) });
    });
    scroll.current.scrollTo(0, 0);
    cancel();
  }
  return (
    <dialog
      className="flow-board"
      data-fullscreen={fullscreen}
      aria-label="积木编排画布"
      ref={modal}
      onCancel={(e) => {
        if (e.target !== modal.current) return;
        if (wire) {
          e.preventDefault();
          cancel();
        } else if (fullscreen) {
          e.preventDefault();
          exitFullscreen();
        } else close();
      }}
    >
      <header>
        <button
          className="flow-tool"
          title="切换侧栏"
          aria-label="切换侧栏"
          onClick={() =>
            live
              ? setLiveSidebar(!liveSidebar)
              : toggleSidebar(
                  sidebar === null ? !modal.current.querySelector("aside").offsetWidth : null,
                )
          }
        >
          <RiSideBarLine />
        </button>
        <strong>积木编排</strong>
        <small>{nodes.length} 个对象</small>
        {!live && (
          <>
            <button
              className="flow-magnet"
              aria-pressed={magnet}
              onClick={() => setMagnet(!magnet)}
            >
              磁吸{magnet ? "开" : "关"}
            </button>
            <select
              className="flow-case"
              aria-label="完整案例"
              disabled={loading}
              value=""
              onChange={(e) => loadExample(e.target.value)}
            >
              <option value="">案例模板</option>
              {examples.map(([id, label, desc]) => (
                <option key={id} value={id} title={desc}>
                  {label}
                </option>
              ))}
            </select>
            {doc.exampleSource && <button onClick={() => loadExample("")}>返回原项目</button>}
            <button
              className="flow-tool"
              aria-label="撤销"
              title="撤销"
              disabled={!history.current.past.length}
              onClick={() => {
                cancel();
                say("");
                travel(false);
              }}
            >
              <RiArrowGoBackLine />
            </button>
            <button
              className="flow-tool"
              aria-label="重做"
              title="重做"
              disabled={!history.current.future.length}
              onClick={() => {
                cancel();
                say("");
                travel(true);
              }}
            >
              <RiArrowGoForwardLine />
            </button>
            <button onClick={layout}>自动排列</button>
          </>
        )}
        <div className="flow-zoom">
          <button aria-label="缩小画布" onClick={() => zoomAt(zoom - 0.1)}>
            <RiSubtractLine />
          </button>
          <button title="还原比例" onClick={() => zoomAt(1)}>
            {Math.round(zoom * 100)}%
          </button>
          <button aria-label="放大画布" onClick={() => zoomAt(zoom + 0.1)}>
            <RiAddLine />
          </button>
          <button
            aria-label="适应宽度"
            title="适应宽度"
            aria-pressed={manual === null}
            onClick={fitWidth}
          >
            <RiExpandWidthLine />
          </button>
          <button aria-label={fullLabel} title={fullLabel} onClick={toggleFullscreen}>
            {fullscreen ? <RiFullscreenExitLine /> : <RiFullscreenLine />}
          </button>
        </div>
        {!live && (
          <>
            <button
              className="flow-live"
              disabled={!nodes.some((n) => n.actions.length)}
              onClick={() => {
                const root =
                  nodes.find((n) => n.trigger && n.actions.length) ||
                  nodes.find((n) => n.actions.length);
                cancel();
                setLive({ start: root.id });
              }}
            >
              实时调试
            </button>
            <button
              disabled={!nodes.some((n) => n.actions.length) || !!doc.flowSource}
              onClick={() => setDebug(true)}
            >
              调试与时间轴
            </button>
            <button
              className="flow-play"
              disabled={!reachable.length}
              onClick={() => setPreview(true)}
            >
              ▶ 交互预览
            </button>
          </>
        )}
        <button className="flow-done" onClick={close}>
          完成
        </button>
      </header>
      <div className="flow-main" data-sidebar={live ? liveSidebar : (sidebar ?? "auto")}>
        <aside>
          {live ? (
            <LivePanel
              api={api}
              nodes={nodes}
              status={live}
              breaks={breaks.current}
              report={(value) => setLive((prev) => ({ ...prev, ...value }))}
              stop={() => {
                setLiveSidebar(true);
                setLive(null);
              }}
            />
          ) : (
            <>
              <div className="flow-quick">
                <button
                  onClick={() => modal.current.querySelector('[aria-label="编排搜索"]').focus()}
                >
                  ＋ 添加动作
                </button>
                <select
                  aria-label="新增动作播放方式"
                  value={addMode}
                  onChange={(e) => setAddMode(e.target.value)}
                >
                  <option value="after">新增 · 顺接到末尾</option>
                  <option value="parallel">新增 · 与末段并行</option>
                </select>
                <label>
                  <input type="checkbox" checked={fit} onChange={(e) => setFit(e.target.checked)} />
                  固定总时长，自动均分
                </label>
              </div>
              {active && (
                <div className="flow-config">
                  <b title={active.name}>
                    {active.group?.collapsed ? active.group.name : active.name}
                  </b>
                  {active.actions.length > 0 && !active.group?.collapsed && (
                    <ActionEditor
                      node={active}
                      selected={actionChoice?.node === active.id ? actionChoice.id : null}
                      choose={chooseAction}
                      commit={commitAction}
                    />
                  )}
                  {active.actions.length > 0 && (
                    <button
                      onClick={() => {
                        cancel();
                        setLive({ start: active.id });
                      }}
                    >
                      从这里调试
                    </button>
                  )}
                  {active.stack
                    .filter(
                      (g) =>
                        g !== active.group &&
                        !g.collapsed &&
                        active.stack.indexOf(g) < active.stack.indexOf(active.group),
                    )
                    .map((g) => (
                      <div className="flow-parent" key={g.name}>
                        <button
                          onClick={() => groupEdit(groups.get(g.name), { ...g, collapsed: true })}
                        >
                          折叠外层 · {g.name}
                        </button>
                        <button onClick={() => groupEdit(groups.get(g.name), undefined, g.name)}>
                          解除外层 · {g.name}
                        </button>
                      </div>
                    ))}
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
                      <button
                        onClick={() =>
                          groupEdit(groups.get(active.group.name), undefined, active.group.name)
                        }
                      >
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
                <p>勾选节点或已有子流程，组合成嵌套容器</p>
                {topGroups.map(([key, list]) => (
                  <label className="group-select" key={key}>
                    <input
                      type="checkbox"
                      checked={list.every((n) => marked.includes(n.id))}
                      onChange={(e) => toggleGroup(list, e.target.checked)}
                    />
                    {key} · {list.length}
                  </label>
                ))}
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
              <button onClick={(e) => e.currentTarget.closest("aside").scrollTo(0, 0)}>
                ↑ 返回节点设置
              </button>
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
            </>
          )}
        </aside>
        <BoardDivider sidebar />
        <div className="flow-scroll" ref={scroll} data-free={manual !== null} {...handlers}>
          <div className="flow-bounds" style={{ width: w * zoom, height: h * zoom }}>
            <div
              ref={plane}
              className="flow-plane"
              data-live={!!live}
              style={{ width: w, height: h, transform: "scale(" + zoom + ")" }}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={cancel}
              onPointerDown={(e) => {
                if (e.target === plane.current) cancel();
              }}
            >
              {[...groups].map(([title, list]) => {
                const stack = list[0].stack;
                const depth = stack.findIndex((g) => g.name === title);
                if (stack.slice(0, depth + 1).some((g) => g.collapsed)) return null;
                const cards = visible
                  .filter((n) => list.includes(n))
                  .map((n) => positions.get(n.id));
                if (!cards.length) return null;
                const xs = cards.map((p) => p.x),
                  ys = cards.map((p) => p.y);
                const pad = Math.max(10, 22 - depth * 5);
                const left = Math.min(...xs),
                  top = Math.min(...ys);
                return (
                  <div
                    key={title}
                    className="flow-frame"
                    style={{
                      left: left - pad,
                      top: top - pad,
                      width: Math.max(...xs) - left + width + 2 * pad,
                      height: Math.max(...ys) - top + 268 + 2 * pad,
                      "--frame": depth % 2 ? "#68d5b1" : "#b79bf6",
                    }}
                  >
                    <span style={{ left: 12 + (depth % 3) * 88 }}>{title}</span>
                  </div>
                );
              })}
              <svg aria-hidden="true">
                {links.map(({ from, to, source, slot }) => {
                  const target = positions.get(to.id);
                  return (
                    <path
                      key={source.id + "-" + slot}
                      data-traced={
                        !!live?.edges?.has(JSON.stringify([source.id, source.edges[slot]]))
                      }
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
                {drag?.snap && (
                  <path
                    className="flow-snap"
                    d={line(positions.get(drag.snap.from.id), {
                      x: drag.pos.x,
                      y: drag.pos.y + portY,
                    })}
                  />
                )}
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
                      data-run={liveClass(list)}
                      data-selected={list.includes(active)}
                      style={{ left: pos.x, top: pos.y, width }}
                      onPointerDown={() => select(n.id)}
                    >
                      <div className="flow-handle" onPointerDown={(e) => begin(e, n, "move")}>
                        {breakpoint(n)}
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
                    data-run={liveClass([n])}
                    data-snap={drag?.snap?.from === n}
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
                      {breakpoint(n)}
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
                      <small title={n.ids.size + " 层"}>
                        {n.actions.length
                          ? doc.playEdits?.some(
                              (e) => e.node === n.id && e.round <= (logic.repeat || 1),
                            )
                            ? "分次设置 × " + (logic.repeat || 1)
                            : seconds(n.end - n.start) + " × " + (logic.repeat || 1)
                          : "待添加"}
                      </small>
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
                        onCommit={(delay) => {
                          const ok = set({ delay });
                          if (ok) show(n, -delay);
                          return ok;
                        }}
                      />
                      <Field
                        label="播放次数"
                        type="number"
                        value={logic.repeat ?? 1}
                        onCommit={(repeat) => {
                          const ok =
                            fit && n.actions.length && Number.isInteger(repeat) && repeat > 0
                              ? change((d) => {
                                  const updated = { ...logic, repeat };
                                  patchNode(d, n, { logic: updated });
                                  distribute(
                                    d,
                                    { ...n, logic: updated },
                                    (n.end - n.start) * (logic.repeat || 1) + (logic.delay || 0),
                                  );
                                })
                              : set({ repeat });
                          if (ok) {
                            show(n);
                            say(fit ? "已按播放次数均分节点时长" : "已更新播放次数 · " + n.name);
                          }
                          return ok;
                        }}
                      />
                    </div>
                    <div className="flow-stack">
                      {n.actions.map((a) => (
                        <span key={a.id} title={a.id + " · " + a.duration + " ms"}>
                          <button
                            className="flow-segment"
                            aria-pressed={actionChoice?.node === n.id && actionChoice?.id === a.id}
                            {...(!live && actionDrag(n, a, commitAction))}
                            onClick={() =>
                              chooseAction(
                                n,
                                a.id,
                                Math.min(
                                  ...a.targets.flatMap((id, i) =>
                                    n.ids.has(id) ? [targetStart(a, i)] : [],
                                  ),
                                ) - n.start,
                              )
                            }
                          >
                            {a.block || a.id} <small>{seconds(a.duration)}</small>
                          </button>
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
        <BoardMinimap
          {...{
            scroll,
            plane,
            zoom,
            w,
            h,
            visible,
            positions,
            links,
            groups,
            active,
            select,
            centerOn,
          }}
          nodeWidth={width}
        />
      </div>
      {!live && active && !doc.flowSource && !debug && !preview && (
        <BoardPreview
          selected={actionChoice?.node === active.id ? actionChoice.id : active.actions[0]?.id}
          selectAction={(id, owner = active.id) => {
            select(owner);
            setActionChoice({ node: owner, id });
          }}
          commitAction={commitAction}
          api={api}
          node={active}
          request={request}
          close={close}
          preview={show}
        />
      )}
      <footer role="status">
        {drag?.snap
          ? "松手自动连接 · 按住 Alt 可跳过磁吸"
          : error ||
            (live
              ? "黄色为当前节点，绿色为已走过的路径 · 点击圆点切换断点"
              : wire
                ? "拖到目标节点，或点击目标左侧端口 · Esc 取消"
                : msg || "滚轮缩放 · 空格 + 拖动平移 · Alt 跳过磁吸 · 标题圆点设置断点")}
      </footer>
      {debug && (
        <FlowDebugger api={api} nodes={nodes} close={() => setDebug(false)} finish={close} />
      )}
      {preview && (
        <EventPreview
          doc={doc}
          scene={scene}
          clips={[...reachable]}
          stageBox={stageBox}
          close={() => setPreview(false)}
        />
      )}
    </dialog>
  );
}
