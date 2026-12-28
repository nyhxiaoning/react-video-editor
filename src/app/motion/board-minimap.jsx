import { useLayoutEffect, useRef, useState } from "react";
import { RiMap2Line, RiSubtractLine } from "@remixicon/react";
import "./board-minimap.css";

const nodeHeight = (n) => (n.group?.collapsed ? 242 : 266);

export function BoardMinimap({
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
  nodeWidth,
}) {
  const svg = useRef(null);
  const frame = useRef(null);
  const drag = useRef(null);
  const update = useRef(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const compact = window.matchMedia("(max-width: 770px), (max-height: 580px)");
    const resize = () => setOpen(!compact.matches);
    resize();
    compact.addEventListener("change", resize);
    return () => compact.removeEventListener("change", resize);
  }, []);

  // Keep scroll updates local to the viewport outline, even for large graphs.
  useLayoutEffect(() => {
    if (!open) return;
    const area = scroll.current;
    function sync() {
      const board = plane.current.getBoundingClientRect();
      const view = area.getBoundingClientRect();
      const x = (view.left - board.left) / zoom;
      const y = (view.top - board.top) / zoom;
      const width = area.clientWidth / zoom;
      const height = area.clientHeight / zoom;
      const rect = frame.current;
      for (const [attr, value] of Object.entries({ x, y, width, height }))
        rect.setAttribute(attr, value);
      // Include empty space when panning beyond the graph. Freeze the map under the pointer.
      if (!drag.current) {
        const left = Math.min(x, 0),
          top = Math.min(y, 0);
        const spanX = Math.max(w, x + width) - left;
        const spanY = Math.max(h, y + height) - top;
        const pad = Math.max(spanX, spanY) * 0.04;
        svg.current.setAttribute(
          "viewBox",
          [left - pad, top - pad, spanX + 2 * pad, spanY + 2 * pad].join(" "),
        );
      }
    }
    update.current = sync;
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(area);
    area.addEventListener("scroll", sync);
    return () => {
      if (!svg.current) drag.current = null;
      observer.disconnect();
      area.removeEventListener("scroll", sync);
    };
  }, [open, zoom, w, h, scroll, plane]);

  function point(e) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse());
  }
  function locate(x, y) {
    centerOn(Math.max(0, Math.min(w, x)), Math.max(0, Math.min(h, y)));
  }
  function start(e) {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    const { x, y } = point(e);
    const box = frame.current.getBBox();
    const inside = x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: inside ? box.x + box.width / 2 - x : 0,
      dy: inside ? box.y + box.height / 2 - y : 0,
      node: visible.find((n) => n.id === e.target.dataset.node),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 3) return;
    d.moved = true;
    const p = point(e);
    locate(p.x + d.dx, p.y + d.dy);
  }
  function finish(e) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (e.type === "pointerup" && !d.moved) {
      if (d.node) {
        const pos = positions.get(d.node.id);
        select(d.node.id);
        centerOn(pos.x + nodeWidth / 2, pos.y + nodeHeight(d.node) / 2);
      } else {
        const p = point(e);
        locate(p.x, p.y);
      }
    }
    // A final scroll event may have fired before the pointer was released.
    update.current();
  }
  return (
    <div className="flow-map" data-open={open}>
      <button
        type="button"
        aria-expanded={open}
        title={open ? "收起小地图" : "展开小地图"}
        aria-label={open ? "收起小地图" : "展开小地图"}
        onClick={() => setOpen(!open)}
      >
        <RiMap2Line />
        {open && (
          <>
            <span>小地图</span>
            <small>{visible.length} 个节点</small>
            <RiSubtractLine />
          </>
        )}
      </button>
      {open && (
        <svg
          ref={svg}
          aria-label="积木分布和可视区域"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onLostPointerCapture={finish}
        >
          <title>点击积木选中并居中，拖动可视框平移画布</title>
          {links.map(({ from, to, source, slot }) => {
            const a = positions.get(from.id),
              b = positions.get(to.id);
            return (
              <line
                key={source.id + "-" + slot}
                x1={a.x + nodeWidth}
                y1={a.y + 142}
                x2={b.x}
                y2={b.y + 142}
              />
            );
          })}
          {visible.map((n) => {
            const folded = n.group?.collapsed;
            return (
              <rect
                key={n.id}
                data-node={n.id}
                data-folded={!!folded}
                data-active={folded ? groups.get(n.group.name).includes(active) : n === active}
                {...positions.get(n.id)}
                width={nodeWidth}
                height={nodeHeight(n)}
                rx="24"
              >
                <title>{folded ? n.group.name : n.name}</title>
              </rect>
            );
          })}
          <rect ref={frame} className="flow-map-view" />
        </svg>
      )}
    </div>
  );
}
