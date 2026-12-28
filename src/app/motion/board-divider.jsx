"use client";
import { useLayoutEffect, useRef, useState } from "react";

export function BoardDivider({ sidebar = false }) {
  const handle = useRef(null);
  const drag = useRef(null);
  const [limits, setLimits] = useState(null);
  const [preferred, setPreferred] = useState(null);
  useLayoutEffect(() => {
    const dock = handle.current.parentElement;
    const board = dock.closest(".flow-board");
    const header = board.querySelector("header");
    const footer = board.querySelector("footer");
    function measure() {
      const narrow = window.matchMedia("(max-width: 770px)").matches;
      const mode = narrow ? "compact" : "wide";
      if (sidebar) {
        const initial = narrow ? 184 : window.matchMedia("(max-width: 1100px)").matches ? 164 : 176;
        // On phones the sidebar overlays the canvas. Leave room to reach the canvas edge.
        const available = narrow ? board.clientWidth - 48 : board.clientWidth * 0.42;
        const max = Math.max(152, Math.min(420, Math.floor(available)));
        setLimits({ min: 152, max, initial, key: "motion.sidebarWidth." + mode });
        return;
      }
      const available = board.clientHeight - header.offsetHeight - footer.offsetHeight;
      const min = narrow ? 214 : 166;
      const max = Math.max(min, Math.round(available * 0.62));
      const key = "motion.previewHeight." + mode;
      setLimits({ min, max, key, initial: narrow ? 300 : 208 });
    }
    const observer = new ResizeObserver(measure);
    for (const el of sidebar ? [board] : [board, header, footer]) observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [sidebar]);
  const key = limits?.key;
  useLayoutEffect(() => {
    if (!key) return;
    try {
      setPreferred(Number(localStorage.getItem(key)) || null);
    } catch {
      setPreferred(null);
    }
  }, [key]);
  const { min, max, initial } = limits ?? { min: 166, max: 208, initial: 208 };
  const clamp = (value) => Math.max(min, Math.min(max, Math.round(value)));
  const size = clamp(preferred ?? initial);
  const position = (e) => (sidebar ? e.clientX : -e.clientY);
  const label = sidebar ? "调整积木面板宽度" : "调整预览高度";
  useLayoutEffect(() => {
    const dock = handle.current.parentElement;
    dock.style.setProperty(sidebar ? "--sidebar-width" : "--preview-height", size + "px");
    if (!sidebar) dock.dataset.tall = String(size >= 268);
  }, [size, sidebar]);
  function save(value) {
    setPreferred(value);
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, String(value));
    } catch {
      // Keep resizing available when browser storage is disabled.
    }
  }
  return (
    <div
      ref={handle}
      className={sidebar ? "flow-sidebar-divider" : "bp-divider"}
      role="separator"
      aria-label={label}
      aria-orientation={sidebar ? "vertical" : "horizontal"}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={size}
      aria-valuetext={size + " 像素"}
      tabIndex={0}
      title={(sidebar ? "左右" : "上下") + "拖动" + label + "，双击恢复默认"}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, offset: size - position(e) };
      }}
      onPointerMove={(e) => {
        if (drag.current?.id === e.pointerId)
          setPreferred(clamp(drag.current.offset + position(e)));
      }}
      onLostPointerCapture={(e) => {
        if (drag.current?.id !== e.pointerId) return;
        drag.current = null;
        save(size);
      }}
      onDoubleClick={() => save(null)}
      onKeyDown={(e) => {
        const sizes = {
          [sidebar ? "ArrowRight" : "ArrowUp"]: size + 16,
          [sidebar ? "ArrowLeft" : "ArrowDown"]: size - 16,
          Home: min,
          End: max,
        };
        if (!Object.hasOwn(sizes, e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        save(clamp(sizes[e.key]));
      }}
    />
  );
}
