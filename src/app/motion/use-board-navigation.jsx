import { useLayoutEffect, useRef, useState } from "react";

export function useBoardNavigation({ modal, scroll, plane, gesture, autoZoom }) {
  const [fullscreen, setFullscreen] = useState(false);
  const native = useRef(false);
  const [manual, setManual] = useState(null);
  const zoom = manual ?? autoZoom;
  const anchor = useRef(null);
  const hand = useRef(false);
  const pan = useRef(null);

  // A modal dialog cannot itself enter the browser's fullscreen top layer.
  function exitFullscreen() {
    setFullscreen(false);
    if (native.current && document.fullscreenElement === document.documentElement)
      document.exitFullscreen().catch(() => {});
    native.current = false;
  }
  function toggleFullscreen() {
    if (fullscreen) return exitFullscreen();
    setFullscreen(true);
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      native.current = true;
      root.requestFullscreen().catch(() => {
        // Keep the viewport-sized editor if the host blocks native fullscreen.
        native.current = false;
      });
    }
  }
  useLayoutEffect(() => {
    function sync() {
      if (native.current && !document.fullscreenElement) {
        native.current = false;
        setFullscreen(false);
      }
    }
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (native.current && document.fullscreenElement === document.documentElement)
        document.exitFullscreen().catch(() => {});
    };
  }, []);

  function fitWidth() {
    anchor.current = null;
    setManual(null);
    scroll.current.scrollTo(0, 0);
  }
  function zoomAt(value, x, y, target) {
    const area = scroll.current.getBoundingClientRect();
    const rect = plane.current.getBoundingClientRect();
    x ??= area.left + area.width / 2;
    y ??= area.top + area.height / 2;
    const next = Math.min(1.6, Math.max(Math.min(0.15, autoZoom), value));
    if (manual === next) return;
    // Keep the origin stable when entering or leaving fullscreen in manual view.
    if (manual === null) {
      scroll.current.style.setProperty(
        "--pan-space",
        window.innerHeight + "px " + window.innerWidth + "px",
      );
    }
    anchor.current = {
      x,
      y,
      next,
      u: target?.u ?? (x - rect.left) / zoom,
      v: target?.v ?? (y - rect.top) / zoom,
    };
    setManual(next);
  }
  function centerOn(u, v) {
    const area = scroll.current;
    const view = area.getBoundingClientRect();
    const x = view.left + area.clientWidth / 2;
    const y = view.top + area.clientHeight / 2;
    if (manual === null) {
      zoomAt(zoom, x, y, { u, v });
    } else {
      const rect = plane.current.getBoundingClientRect();
      area.scrollBy(rect.left + u * zoom - x, rect.top + v * zoom - y);
    }
  }
  // Measure after React has applied the new scale and the space around the plane.
  useLayoutEffect(() => {
    if (!anchor.current) return;
    const { x, y, u, v } = anchor.current;
    anchor.current = null;
    const rect = plane.current.getBoundingClientRect();
    scroll.current.scrollBy(rect.left + u * zoom - x, rect.top + v * zoom - y);
    if (pan.current) {
      pan.current.left = scroll.current.scrollLeft;
      pan.current.top = scroll.current.scrollTop;
    }
  }, [manual, zoom]);

  useLayoutEffect(() => {
    const area = scroll.current;
    function wheel(e) {
      if (!e.deltaY || e.shiftKey) return;
      const list = e.target.closest(".flow-stack");
      if (list && list.scrollHeight > list.clientHeight && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (gesture.current || pan.current) return;
      const pixels =
        e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? area.clientHeight : 1);
      const delta = Math.max(-160, Math.min(160, pixels));
      zoomAt((anchor.current?.next ?? zoom) * Math.exp(-delta * 0.0016), e.clientX, e.clientY);
    }
    area.addEventListener("wheel", wheel, { passive: false });
    return () => area.removeEventListener("wheel", wheel);
  }, [zoom, manual, autoZoom]);

  useLayoutEffect(() => {
    const area = scroll.current;
    function press(e) {
      if (
        e.code !== "Space" ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.isComposing ||
        e.target.closest?.("dialog") !== modal.current ||
        e.target.closest?.("input,textarea,select,[contenteditable=true]") ||
        modal.current.querySelector('.board-preview[data-large="true"]') ||
        gesture.current
      )
        return;
      e.preventDefault();
      hand.current = true;
      if (!pan.current) area.dataset.hand = "ready";
    }
    function release(e) {
      if (e.type === "keyup" && e.code !== "Space") return;
      hand.current = false;
      if (pan.current && area.hasPointerCapture(pan.current.id))
        area.releasePointerCapture(pan.current.id);
      pan.current = null;
      delete area.dataset.hand;
    }
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  }, []);
  const handlers = {
    onPointerDownCapture(e) {
      if (!hand.current || e.button !== 0 || !e.isPrimary) return;
      e.preventDefault();
      e.stopPropagation();
      const area = e.currentTarget;
      area.setPointerCapture(e.pointerId);
      area.dataset.hand = "moving";
      pan.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        left: area.scrollLeft,
        top: area.scrollTop,
      };
      if (manual === null) zoomAt(zoom, e.clientX, e.clientY);
    },
    onPointerMove(e) {
      const p = pan.current;
      if (p?.id !== e.pointerId) return;
      e.currentTarget.scrollTo(p.left + p.x - e.clientX, p.top + p.y - e.clientY);
    },
    onLostPointerCapture(e) {
      if (pan.current?.id !== e.pointerId) return;
      pan.current = null;
      if (hand.current) e.currentTarget.dataset.hand = "ready";
    },
  };
  return {
    fullscreen,
    toggleFullscreen,
    exitFullscreen,
    zoom,
    zoomAt,
    centerOn,
    fitWidth,
    manual,
    handlers,
  };
}
