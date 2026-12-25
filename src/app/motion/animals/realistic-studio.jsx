"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RiAddLine,
  RiArrowDownLine,
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiArrowRightLine,
  RiArrowUpLine,
  RiBookmarkLine,
  RiBrushLine,
  RiContrast2Fill,
  RiDeleteBinLine,
  RiDownloadLine,
  RiDragMove2Line,
  RiEyeLine,
  RiEyeOffLine,
  RiFileCopyLine,
  RiFilmLine,
  RiFolderOpenLine,
  RiImageAddLine,
  RiLockLine,
  RiLockUnlockLine,
  RiMagicLine,
  RiPauseFill,
  RiPlayFill,
  RiRestartLine,
  RiScissorsCutLine,
  RiSkipBackFill,
  RiSparkling2Line,
  RiZoomInLine,
  RiZoomOutLine,
} from "@remixicon/react";
import { REALISTIC_SPECIES, getRealisticSpecies, realisticArt } from "../../../../motion/realistic-art.mjs";
import { normalize, toRemotionTSX } from "../../../../motion/core.mjs";
import {
  ATMOSPHERE_TYPES,
  BACKDROPS,
  TEXTURE_PRESETS,
  compositePartCanvas,
  drawBackdrop,
  getTextureThumbUrl,
  synthesizePartCanvas,
} from "./realistic-textures.mjs";
import { BRUSH_TYPES, drawBrushSegment, sampleCanvasColor } from "./brush-engine.mjs";
import {
  BEHAVIORS,
  WAVE_SHAPES,
  applyFollowThrough,
  buildRealisticDoc,
  defaultPartMotion,
  samplePose,
  waveAt,
} from "./realistic-motion.mjs";
import CutoutModal from "./cutout-modal";

const STAGE_W = 800;
const STAGE_H = 640;
const WORKS_STORAGE = "motion-realistic-works-v1";

function makeBlankCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(32, Math.round(w));
  c.height = Math.max(32, Math.round(h));
  return c;
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 12000);
}

function createInitialTexture(preset = "none") {
  return {
    preset,
    opacity: 0.68,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    blendMode: "overlay",
    preserveShading: true,
    fitMode: "repeat",
    flipX: false,
    flipY: false,
    edgeFeather: 0,
    customUrl: null,
  };
}

function createInitialGrading() {
  return {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hue: 0,
    rimLight: 0,
    rimColor: "#a8d4ff",
  };
}

function deriveToneSwatches(hex) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "d8c8b4";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const toHex = (nr, ng, nb) =>
    "#" +
    [nr, ng, nb]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("");
  return [
    { label: "高光", hex: toHex(r + (255 - r) * 0.42, g + (255 - g) * 0.4, b + (255 - b) * 0.36) },
    { label: "亮面", hex: toHex(r + (255 - r) * 0.2, g + (255 - g) * 0.18, b + (255 - b) * 0.16) },
    { label: "固有", hex: "#" + clean },
    { label: "暗面", hex: toHex(r * 0.72, g * 0.7, b * 0.74) },
    { label: "投影", hex: toHex(r * 0.44, g * 0.42, b * 0.48) },
  ];
}

function MotionWavePreview({ motion, progress }) {
  if (!motion?.enabled || motion?.isBlink) return null;
  const shape = motion.waveShape || "sine";
  const cycles = motion.cycles || 1;
  const phase = motion.phaseOffset || 0;
  const pts = Array.from({ length: 65 }, (_, i) => {
    const pct = (i / 64) * 100;
    const y = 22 - waveAt(pct, cycles, phase, shape) * 16;
    return `${pct.toFixed(1)},${y.toFixed(2)}`;
  }).join(" ");
  const headX = Math.max(0, Math.min(100, progress * 100));
  return (
    <svg viewBox="0 0 100 44" className="ra-wave-svg" aria-label="部位动效波形">
      <path d="M0 22 H100 M50 2 V42" stroke="#31363b" strokeWidth="0.8" fill="none" />
      <polyline points={pts} fill="none" stroke="#c5ed94" strokeWidth="1.6" />
      <line x1={headX} y1="2" x2={headX} y2="42" stroke="#8edaff" strokeWidth="1" strokeDasharray="2 2" />
    </svg>
  );
}

function PartThumb({ canvas, version }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !canvas) return;
    const ctx = el.getContext("2d");
    ctx.clearRect(0, 0, el.width, el.height);
    const scale = Math.min((el.width - 4) / canvas.width, (el.height - 4) / canvas.height);
    const dw = canvas.width * scale;
    const dh = canvas.height * scale;
    ctx.drawImage(canvas, (el.width - dw) / 2, (el.height - dh) / 2, dw, dh);
  }, [canvas, version]);
  return <canvas ref={ref} width={44} height={36} className="ra-part-thumb" />;
}

export default function RealisticStudio({ onSwitchCartoon }) {
  const [speciesId, setSpeciesId] = useState("leopard");
  const [behavior, setBehavior] = useState("prowl");
  const [duration, setDuration] = useState(3600);
  const [power, setPower] = useState(100);
  const [backdrop, setBackdrop] = useState("snow-night");
  const [customBg, setCustomBg] = useState("#101822");
  const [atmosphere, setAtmosphere] = useState("snow");

  const [parts, setParts] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [tool, setTool] = useState("paint"); // "rig" | "paint" | "texture" | "pan"
  const [inspectorTab, setInspectorTab] = useState("paint"); // "paint" | "texture" | "motion"
  const [playing, setPlaying] = useState(true);
  const [dimOthers, setDimOthers] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [onionSkin, setOnionSkin] = useState(false);
  const [showRawBase, setShowRawBase] = useState(false);
  const [showLanes, setShowLanes] = useState(true);
  const [cutoutOpen, setCutoutOpen] = useState(false);
  const [worksOpen, setWorksOpen] = useState(false);
  const [savedWorks, setSavedWorks] = useState([]);
  const [refPhoto, setRefPhoto] = useState(null); // { url, img, mode: "float" | "overlay", opacity: 0.35 }

  // Viewport Zoom & Pan
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const [brush, setBrush] = useState({
    type: "fur",
    size: 24,
    opacity: 0.8,
    softness: 0.72,
    furLength: 1.2,
    stabilizer: 0.35,
    color: "#eef0f2",
    angle: -0.2,
    lockAngle: false,
    fixedAngle: -0.2,
  });
  const [mirrorX, setMirrorX] = useState(false);
  const [busyMsg, setBusyMsg] = useState("");
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  const buffersRef = useRef(new Map());
  const customBackdropImgRef = useRef(null);
  const stageCanvasRef = useRef(null);
  const seekSliderRef = useRef(null);
  const timeReadoutRef = useRef(null);
  const timeRef = useRef(0);
  const dragRef = useRef(null);
  const texFileRef = useRef(null);
  const bgFileRef = useRef(null);
  const refFileRef = useRef(null);
  const [cursorPt, setCursorPt] = useState(null);

  const species = useMemo(() => getRealisticSpecies(speciesId), [speciesId]);
  const selectedPart = useMemo(() => parts.find((p) => p.id === selectedId) || parts[0], [parts, selectedId]);

  const textureThumbs = useMemo(() => {
    if (typeof document === "undefined") return {};
    const out = {};
    for (const t of TEXTURE_PRESETS) {
      if (t.id !== "none") out[t.id] = getTextureThumbUrl(t.id);
    }
    return out;
  }, []);

  const speciesThumbs = useMemo(() => {
    const out = {};
    for (const sp of REALISTIC_SPECIES) {
      const head = sp.parts.find((p) => p.key === "head") || sp.parts[0];
      out[sp.id] = realisticArt(`${sp.id}-${head.key}`);
    }
    return out;
  }, []);

  useEffect(() => {
    try {
      setSavedWorks(JSON.parse(localStorage.getItem(WORKS_STORAGE) || "[]"));
    } catch {
      setSavedWorks([]);
    }
  }, []);

  const recompositePart = useCallback((part) => {
    const buf = buffersRef.current.get(part.id);
    if (!buf) return;
    compositePartCanvas(
      buf.composite,
      buf.base,
      buf.paint,
      part.texture,
      buf.customTexImg,
      part.grading,
      part.flipH,
      !!part.alphaLock,
    );
    setVersion((v) => v + 1);
  }, []);

  const loadSpecies = useCallback(async (id) => {
    setError("");
    setBusyMsg("正在合成写实毛羽与骨骼图层…");
    try {
      if (id === "blank") {
        buffersRef.current.clear();
        const blankPart = {
          id: "主体绘制",
          key: "custom",
          x: 180,
          y: 110,
          w: 440,
          h: 420,
          px: 220,
          py: 260,
          mountAngle: 0,
          mountScale: 1,
          visible: true,
          locked: false,
          flipH: false,
          alphaLock: false,
          texture: createInitialTexture("none"),
          grading: createInitialGrading(),
          motion: {
            enabled: true,
            ampX: 0,
            ampY: 5,
            ampRotate: 2.5,
            ampScale: 0.02,
            phaseOffset: 0,
            cycles: 1,
            ease: "inOutSine",
            isBlink: false,
          },
        };
        const base = makeBlankCanvas(blankPart.w, blankPart.h);
        const paint = makeBlankCanvas(blankPart.w, blankPart.h);
        const composite = makeBlankCanvas(blankPart.w, blankPart.h);
        buffersRef.current.set(blankPart.id, {
          base,
          paint,
          composite,
          customTexImg: null,
          undo: [],
          redo: [],
        });
        setSpeciesId("blank");
        setBackdrop("studio-dark");
        setAtmosphere("dust");
        setParts([blankPart]);
        setSelectedId(blankPart.id);
        setTool("paint");
        setInspectorTab("paint");
        setPlaying(false);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setVersion((v) => v + 1);
        return;
      }

      const sp = getRealisticSpecies(id);
      const nextBuffers = new Map();
      const synthesized = await Promise.all(
        sp.parts.map(async (p) => {
          const base = await synthesizePartCanvas(sp, p);
          const paint = makeBlankCanvas(base.width, base.height);
          const composite = makeBlankCanvas(base.width, base.height);
          const texture = createInitialTexture("none");
          const grading = createInitialGrading();
          compositePartCanvas(composite, base, paint, texture, null, grading, false, !p.isEyelid);
          nextBuffers.set(p.id, {
            base,
            paint,
            composite,
            customTexImg: null,
            undo: [],
            redo: [],
          });
          return {
            id: p.id,
            key: p.key,
            x: p.x + 15,
            y: p.y + 18,
            w: p.w,
            h: p.h,
            px: p.px,
            py: p.py,
            mountAngle: 0,
            mountScale: 1,
            visible: true,
            locked: false,
            flipH: false,
            alphaLock: !p.isEyelid,
            isEyelid: !!p.isEyelid,
            texture,
            grading,
            motion: defaultPartMotion(sp.archetype, p.key, sp.defaultBehavior, !!p.isEyelid),
          };
        }),
      );

      buffersRef.current = nextBuffers;
      setSpeciesId(sp.id);
      setBehavior(sp.defaultBehavior);
      setBackdrop(sp.backdrop);
      setAtmosphere(
        sp.id === "leopard" || sp.id === "owl"
          ? "snow"
          : sp.id === "koi"
            ? "caustics"
            : sp.id === "fox" || sp.id === "deer" || sp.id === "tiger" || sp.id === "horse"
              ? "firefly"
              : "dust",
      );
      setBrush((b) => ({
        ...b,
        type: sp.archetype === "bird" ? "feather" : sp.archetype === "aquatic" ? "pen" : "fur",
        color: sp.palette[0],
      }));
      setParts(synthesized);
      setSelectedId(synthesized.find((p) => p.key === "head")?.id || synthesized[0]?.id || "");
      setPlaying(true);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message || "动物模型初始化失败");
    } finally {
      setBusyMsg("");
    }
  }, []);

  useEffect(() => {
    loadSpecies("leopard");
  }, [loadSpecies]);

  const activeScene = useMemo(() => {
    if (!parts.length) return null;
    try {
      const dummy = new Map(parts.map((p) => [p.id, "data:image/png;base64,iVBORw0KGgo="]));
      const doc = buildRealisticDoc({
        canvasWidth: STAGE_W,
        canvasHeight: STAGE_H,
        duration,
        power,
        backdrop,
        customBg,
        atmosphere: "none",
        parts,
        partBitmaps: dummy,
        groupName: speciesId === "blank" ? "手绘动物" : species.name,
      });
      return normalize(doc);
    } catch {
      return null;
    }
  }, [parts, duration, power, backdrop, customBg, speciesId, species.name]);

  const renderPartsAtTime = useCallback(
    (ctx, time, alphaScale = 1, tint = null, forcePoseZero = false) => {
      const paintingNow = !playing && tool === "paint";
      for (const p of parts) {
        if (!p.visible) continue;
        const buf = buffersRef.current.get(p.id);
        if (!buf) continue;
        const sceneLayer = activeScene?.layers.find((l) => l.id === p.id);
        const pose = forcePoseZero
          ? { x: 0, y: 0, rotate: 0, scale: 1, opacity: p.isEyelid ? 0 : 1 }
          : samplePose(sceneLayer?.tracks, time);

        if (pose.opacity <= 0.005) continue;

        ctx.save();
        let alpha = pose.opacity * alphaScale;
        if (!tint && paintingNow && dimOthers && selectedPart && p.id !== selectedPart.id) {
          alpha *= 0.34;
        }
        ctx.globalAlpha = alpha;
        const px = p.px ?? p.w / 2;
        const py = p.py ?? p.h / 2;
        ctx.translate(p.x + px + pose.x, p.y + py + pose.y);
        ctx.rotate((((p.mountAngle ?? 0) + pose.rotate) * Math.PI) / 180);
        const sc = (p.mountScale ?? 1) * pose.scale;
        ctx.scale(sc, sc);
        ctx.drawImage(showRawBase ? buf.base : buf.composite, -px, -py, p.w, p.h);
        ctx.restore();
      }
    },
    [parts, activeScene, playing, tool, dimOthers, selectedPart, showRawBase],
  );

  const drawFrame = useCallback(
    (ctx, time, showGuides = true) => {
      drawBackdrop(
        ctx,
        backdrop,
        customBg,
        STAGE_W,
        STAGE_H,
        time,
        duration,
        atmosphere,
        customBackdropImgRef.current,
      );

      if (showGuides && refPhoto?.img && refPhoto.mode === "overlay") {
        ctx.save();
        ctx.globalAlpha = refPhoto.opacity ?? 0.35;
        const scale = Math.min(STAGE_W / refPhoto.img.width, STAGE_H / refPhoto.img.height) * 0.9;
        const dw = refPhoto.img.width * scale;
        const dh = refPhoto.img.height * scale;
        ctx.drawImage(refPhoto.img, (STAGE_W - dw) / 2, (STAGE_H - dh) / 2, dw, dh);
        ctx.restore();
      }

      // Onion skin ghosts when paused & enabled
      if (showGuides && !playing && onionSkin && tool !== "paint") {
        const prevT = (time - 160 + duration) % duration;
        const nextT = (time + 160) % duration;
        renderPartsAtTime(ctx, prevT, 0.2, "prev", false);
        renderPartsAtTime(ctx, nextT, 0.16, "next", false);
      }

      const forceRest = !playing && (tool === "paint" || tool === "rig" || tool === "texture");
      renderPartsAtTime(ctx, time, 1, null, forceRest);

      // Optional full skeleton overlay
      if (showGuides && showSkeleton) {
        const joints = parts
          .filter((p) => p.visible && !p.isEyelid)
          .map((p) => {
            const sceneLayer = activeScene?.layers.find((l) => l.id === p.id);
            const pose = forceRest
              ? { x: 0, y: 0 }
              : samplePose(sceneLayer?.tracks, time);
            return {
              id: p.id,
              key: p.key,
              x: p.x + (p.px ?? p.w / 2) + pose.x,
              y: p.y + (p.py ?? p.h / 2) + pose.y,
            };
          });
        const hub = joints.find((j) => j.key === "body") || joints[0];
        if (hub) {
          ctx.save();
          ctx.strokeStyle = "rgba(138, 214, 241, 0.55)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 4]);
          for (const j of joints) {
            if (j === hub) continue;
            ctx.beginPath();
            ctx.moveTo(hub.x, hub.y);
            ctx.lineTo(j.x, j.y);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          for (const j of joints) {
            ctx.fillStyle = j.id === selectedPart?.id ? "#c5ed94" : "#8edaff";
            ctx.strokeStyle = "#0e1418";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(j.x, j.y, j.id === selectedPart?.id ? 6 : 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      if (showGuides && !playing && selectedPart && tool !== "pan") {
        const p = selectedPart;
        const px = p.px ?? p.w / 2;
        const py = p.py ?? p.h / 2;
        ctx.save();
        ctx.translate(p.x + px, p.y + py);
        ctx.rotate(((p.mountAngle ?? 0) * Math.PI) / 180);
        const sc = p.mountScale ?? 1;
        ctx.scale(sc, sc);

        ctx.strokeStyle = tool === "paint" ? "rgba(197, 237, 148, 0.55)" : "rgba(145, 220, 255, 0.85)";
        ctx.lineWidth = 1.4 / sc;
        ctx.setLineDash([6 / sc, 4 / sc]);
        ctx.strokeRect(-px, -py, p.w, p.h);
        ctx.setLineDash([]);

        if (tool === "rig") {
          // Rotation stem & knob above top-center
          const topX = p.w / 2 - px;
          const topY = -py;
          const knobY = topY - 28 / sc;
          ctx.strokeStyle = "#8edaff";
          ctx.lineWidth = 1.6 / sc;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.lineTo(topX, knobY);
          ctx.stroke();

          ctx.fillStyle = "#8edaff";
          ctx.strokeStyle = "#111618";
          ctx.lineWidth = 1.8 / sc;
          ctx.beginPath();
          ctx.arc(topX, knobY, 6.5 / sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Bottom-right scale handle
          const brX = p.w - px;
          const brY = p.h - py;
          const hs = 9 / sc;
          ctx.fillStyle = "#c5ed94";
          ctx.fillRect(brX - hs / 2, brY - hs / 2, hs, hs);
          ctx.strokeRect(brX - hs / 2, brY - hs / 2, hs, hs);

          // Pivot crosshair
          ctx.fillStyle = "#c5ed94";
          ctx.strokeStyle = "#111618";
          ctx.lineWidth = 2 / sc;
          ctx.beginPath();
          ctx.arc(0, 0, 7 / sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#c5ed94";
          ctx.lineWidth = 1.8 / sc;
          ctx.beginPath();
          ctx.moveTo(-14 / sc, 0);
          ctx.lineTo(14 / sc, 0);
          ctx.moveTo(0, -14 / sc);
          ctx.lineTo(0, 14 / sc);
          ctx.stroke();
        }
        ctx.restore();
      }
    },
    [
      backdrop,
      customBg,
      duration,
      atmosphere,
      playing,
      onionSkin,
      tool,
      renderPartsAtTime,
      showSkeleton,
      parts,
      activeScene,
      selectedPart,
      refPhoto,
    ],
  );

  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const tick = (now) => {
      const dt = Math.min(80, now - prev);
      prev = now;
      if (playing) {
        timeRef.current = (timeRef.current + dt) % Math.max(100, duration);
      }
      const c = stageCanvasRef.current;
      if (c) drawFrame(c.getContext("2d"), timeRef.current, true);
      if (seekSliderRef.current) seekSliderRef.current.value = Math.round(timeRef.current);
      if (timeReadoutRef.current) {
        timeReadoutRef.current.textContent = `${Math.round(timeRef.current)} / ${duration} ms`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [drawFrame, playing, duration, version]);

  function switchBehavior(nextBehavior) {
    setBehavior(nextBehavior);
    const sp = getRealisticSpecies(speciesId);
    setParts((prev) =>
      prev.map((p) => ({
        ...p,
        motion:
          p.key === "custom" || p.key === "cutout"
            ? p.motion
            : defaultPartMotion(sp.archetype, p.key, nextBehavior, p.isEyelid),
      })),
    );
  }

  function updatePart(id, patch) {
    setParts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...patch };
        if ("flipH" in patch || "alphaLock" in patch) {
          const buf = buffersRef.current.get(id);
          if (buf) {
            compositePartCanvas(
              buf.composite,
              buf.base,
              buf.paint,
              next.texture,
              buf.customTexImg,
              next.grading,
              next.flipH,
              !!next.alphaLock,
            );
          }
        }
        return next;
      }),
    );
    if ("flipH" in patch || "alphaLock" in patch) setVersion((v) => v + 1);
  }

  function updatePartTexture(id, patch) {
    setParts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, texture: { ...p.texture, ...patch } };
        const buf = buffersRef.current.get(id);
        if (buf) {
          compositePartCanvas(
            buf.composite,
            buf.base,
            buf.paint,
            next.texture,
            buf.customTexImg,
            next.grading,
            next.flipH,
            !!next.alphaLock,
          );
        }
        return next;
      }),
    );
    setVersion((v) => v + 1);
  }

  function updatePartGrading(id, patch) {
    setParts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, grading: { ...(p.grading || createInitialGrading()), ...patch } };
        const buf = buffersRef.current.get(id);
        if (buf) {
          compositePartCanvas(
            buf.composite,
            buf.base,
            buf.paint,
            next.texture,
            buf.customTexImg,
            next.grading,
            next.flipH,
            !!next.alphaLock,
          );
        }
        return next;
      }),
    );
    setVersion((v) => v + 1);
  }

  function applyTextureToAll(sourceTexture, sourceGrading, customTexImg) {
    setParts((prev) =>
      prev.map((p) => {
        if (p.isEyelid) return p;
        const next = {
          ...p,
          texture: { ...sourceTexture },
          grading: { ...(sourceGrading || createInitialGrading()) },
        };
        const buf = buffersRef.current.get(p.id);
        if (buf) {
          buf.customTexImg = customTexImg;
          compositePartCanvas(
            buf.composite,
            buf.base,
            buf.paint,
            next.texture,
            buf.customTexImg,
            next.grading,
            next.flipH,
            !!next.alphaLock,
          );
        }
        return next;
      }),
    );
    setVersion((v) => v + 1);
  }

  function pushPaintUndo(partId) {
    const buf = buffersRef.current.get(partId);
    if (!buf) return;
    const snap = buf.paint.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, buf.paint.width, buf.paint.height);
    buf.undo = [...buf.undo.slice(-24), snap];
    buf.redo = [];
  }

  function undoPaint() {
    if (!selectedPart) return;
    const buf = buffersRef.current.get(selectedPart.id);
    if (!buf?.undo?.length) return;
    const pctx = buf.paint.getContext("2d", { willReadFrequently: true });
    buf.redo.push(pctx.getImageData(0, 0, buf.paint.width, buf.paint.height));
    pctx.putImageData(buf.undo.pop(), 0, 0);
    recompositePart(selectedPart);
  }

  function redoPaint() {
    if (!selectedPart) return;
    const buf = buffersRef.current.get(selectedPart.id);
    if (!buf?.redo?.length) return;
    const pctx = buf.paint.getContext("2d", { willReadFrequently: true });
    buf.undo.push(pctx.getImageData(0, 0, buf.paint.width, buf.paint.height));
    pctx.putImageData(buf.redo.pop(), 0, 0);
    recompositePart(selectedPart);
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input,textarea,select")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redoPaint();
        else undoPaint();
      } else if (e.key === "[") {
        setBrush((b) => ({ ...b, size: Math.max(2, b.size - 4) }));
      } else if (e.key === "]") {
        setBrush((b) => ({ ...b, size: Math.min(90, b.size + 4) }));
      } else if (e.code === "Space" && !e.target.closest?.("button")) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function stageToLocal(stageX, stageY, part) {
    const px = part.px ?? part.w / 2;
    const py = part.py ?? part.h / 2;
    const dx = stageX - (part.x + px);
    const dy = stageY - (part.y + py);
    const a = (-(part.mountAngle ?? 0) * Math.PI) / 180;
    const sc = part.mountScale ?? 1;
    let lx = (dx * Math.cos(a) - dy * Math.sin(a)) / sc + px;
    const ly = (dx * Math.sin(a) + dy * Math.cos(a)) / sc + py;
    if (part.flipH) lx = part.w - lx;
    return { x: lx, y: ly };
  }

  function localToStage(lx, ly, part) {
    const px = part.px ?? part.w / 2;
    const py = part.py ?? part.h / 2;
    const rx = (part.flipH ? part.w - lx : lx) - px;
    const ry = ly - py;
    const a = ((part.mountAngle ?? 0) * Math.PI) / 180;
    const sc = part.mountScale ?? 1;
    return {
      x: part.x + px + sc * (rx * Math.cos(a) - ry * Math.sin(a)),
      y: part.y + py + sc * (rx * Math.sin(a) + ry * Math.cos(a)),
    };
  }

  function stagePointFromEvent(e) {
    const rect = stageCanvasRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * STAGE_W,
      y: ((e.clientY - rect.top) / rect.height) * STAGE_H,
    };
  }

  function handleStagePointerDown(e) {
    if (e.button === 1 || tool === "pan") {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        kind: "pan",
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    if (e.button !== 0 || !selectedPart) return;
    setPlaying(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = stagePointFromEvent(e);

    if (tool === "paint") {
      if (brush.type === "eyedropper" || e.altKey) {
        const picked = sampleCanvasColor(stageCanvasRef.current, pt.x, pt.y);
        if (picked) {
          setBrush((b) => ({
            ...b,
            color: picked,
            type: b.type === "eyedropper" ? "fur" : b.type,
          }));
        }
        return;
      }
      if (selectedPart.locked) {
        setError(`部位「${selectedPart.id}」已锁定，请先在左侧骨骼树解锁后再绘制`);
        return;
      }
      setError("");
      const buf = buffersRef.current.get(selectedPart.id);
      if (!buf) return;
      pushPaintUndo(selectedPart.id);
      const local = stageToLocal(pt.x, pt.y, selectedPart);
      const scaleX = buf.paint.width / selectedPart.w;
      const scaleY = buf.paint.height / selectedPart.h;
      const scaledPt = { x: local.x * scaleX, y: local.y * scaleY };
      drawBrushSegment(buf.paint, scaledPt, scaledPt, brush, mirrorX, buf.composite);
      recompositePart(selectedPart);
      dragRef.current = { kind: "paint", last: scaledPt, scaleX, scaleY };
      return;
    }

    if (tool === "texture") {
      if (selectedPart.locked) return;
      dragRef.current = {
        kind: "texture",
        startX: pt.x,
        startY: pt.y,
        origOX: selectedPart.texture.offsetX ?? 0,
        origOY: selectedPart.texture.offsetY ?? 0,
      };
      return;
    }

    // Rig tool: check rotation knob, scale handle, pivot crosshair, then body hit
    const pivotStageX = selectedPart.x + (selectedPart.px ?? selectedPart.w / 2);
    const pivotStageY = selectedPart.y + (selectedPart.py ?? selectedPart.h / 2);
    const sc = selectedPart.mountScale ?? 1;
    const rotKnob = localToStage(
      selectedPart.flipH ? selectedPart.w / 2 : selectedPart.w / 2,
      -28 / sc,
      selectedPart,
    );
    const scaleKnob = localToStage(
      selectedPart.flipH ? 0 : selectedPart.w,
      selectedPart.h,
      selectedPart,
    );

    if (Math.hypot(pt.x - rotKnob.x, pt.y - rotKnob.y) < 16) {
      if (selectedPart.locked) return;
      dragRef.current = {
        kind: "rotate",
        pivotX: pivotStageX,
        pivotY: pivotStageY,
        startAngle: Math.atan2(pt.y - pivotStageY, pt.x - pivotStageX),
        origMountAngle: selectedPart.mountAngle ?? 0,
      };
    } else if (Math.hypot(pt.x - scaleKnob.x, pt.y - scaleKnob.y) < 16) {
      if (selectedPart.locked) return;
      dragRef.current = {
        kind: "scale",
        pivotX: pivotStageX,
        pivotY: pivotStageY,
        startDist: Math.max(12, Math.hypot(pt.x - pivotStageX, pt.y - pivotStageY)),
        origScale: sc,
      };
    } else if (Math.hypot(pt.x - pivotStageX, pt.y - pivotStageY) < 18) {
      if (selectedPart.locked) return;
      dragRef.current = {
        kind: "pivot",
        startX: pt.x,
        startY: pt.y,
        origPx: selectedPart.px ?? selectedPart.w / 2,
        origPy: selectedPart.py ?? selectedPart.h / 2,
      };
    } else {
      let hit = selectedPart;
      for (const p of [...parts].reverse()) {
        if (!p.visible) continue;
        const local = stageToLocal(pt.x, pt.y, p);
        if (local.x >= 0 && local.x <= p.w && local.y >= 0 && local.y <= p.h) {
          const buf = buffersRef.current.get(p.id);
          const bx = Math.min(buf.composite.width - 1, Math.max(0, Math.round((local.x / p.w) * buf.composite.width)));
          const by = Math.min(buf.composite.height - 1, Math.max(0, Math.round((local.y / p.h) * buf.composite.height)));
          const alpha = buf.composite.getContext("2d", { willReadFrequently: true }).getImageData(bx, by, 1, 1).data[3];
          if (alpha > 20) {
            hit = p;
            break;
          }
        }
      }
      if (hit.id !== selectedPart.id) setSelectedId(hit.id);
      if (hit.locked) return;
      dragRef.current = {
        kind: "move",
        targetId: hit.id,
        startX: pt.x,
        startY: pt.y,
        origX: hit.x,
        origY: hit.y,
      };
    }
  }

  function handleStagePointerMove(e) {
    const pt = stagePointFromEvent(e);
    setCursorPt(pt);
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === "pan") {
      setPan({
        x: drag.origPanX + (e.clientX - drag.startX),
        y: drag.origPanY + (e.clientY - drag.startY),
      });
      return;
    }

    if (!selectedPart) return;

    if (drag.kind === "paint") {
      const buf = buffersRef.current.get(selectedPart.id);
      if (!buf) return;
      const local = stageToLocal(pt.x, pt.y, selectedPart);
      const rawPt = { x: local.x * drag.scaleX, y: local.y * drag.scaleY };
      const smooth = 1 - Math.min(0.85, (brush.stabilizer ?? 0) * 0.85);
      const nextPt = {
        x: drag.last.x + (rawPt.x - drag.last.x) * smooth,
        y: drag.last.y + (rawPt.y - drag.last.y) * smooth,
      };
      drawBrushSegment(buf.paint, drag.last, nextPt, brush, mirrorX, buf.composite);
      drag.last = nextPt;
      recompositePart(selectedPart);
    } else if (drag.kind === "rotate") {
      const curAngle = Math.atan2(pt.y - drag.pivotY, pt.x - drag.pivotX);
      let deg = drag.origMountAngle + ((curAngle - drag.startAngle) * 180) / Math.PI;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      updatePart(selectedPart.id, { mountAngle: Math.round(deg) });
    } else if (drag.kind === "scale") {
      const curDist = Math.max(8, Math.hypot(pt.x - drag.pivotX, pt.y - drag.pivotY));
      const nextScale = Math.max(0.25, Math.min(2.5, +(drag.origScale * (curDist / drag.startDist)).toFixed(2)));
      updatePart(selectedPart.id, { mountScale: nextScale });
    } else if (drag.kind === "texture") {
      updatePartTexture(selectedPart.id, {
        offsetX: Math.round(drag.origOX + (pt.x - drag.startX)),
        offsetY: Math.round(drag.origOY + (pt.y - drag.startY)),
      });
    } else if (drag.kind === "move") {
      updatePart(drag.targetId, {
        x: Math.round(drag.origX + (pt.x - drag.startX)),
        y: Math.round(drag.origY + (pt.y - drag.startY)),
      });
    } else if (drag.kind === "pivot") {
      const sc = selectedPart.mountScale ?? 1;
      const a = (-(selectedPart.mountAngle ?? 0) * Math.PI) / 180;
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      const dlx = (dx * Math.cos(a) - dy * Math.sin(a)) / sc;
      const dly = (dx * Math.sin(a) + dy * Math.cos(a)) / sc;
      updatePart(selectedPart.id, {
        px: Math.round(drag.origPx + dlx),
        py: Math.round(drag.origPy + dly),
      });
    }
  }

  function handleStagePointerUp() {
    dragRef.current = null;
  }

  function addBlankDrawnPart() {
    let n = 1;
    const names = new Set(parts.map((p) => p.id));
    while (names.has(`手绘部位 ${n}`)) n++;
    const id = `手绘部位 ${n}`;
    const part = {
      id,
      key: "custom",
      x: 240,
      y: 170,
      w: 320,
      h: 300,
      px: 160,
      py: 150,
      mountAngle: 0,
      mountScale: 1,
      visible: true,
      locked: false,
      flipH: false,
      texture: createInitialTexture("none"),
      grading: createInitialGrading(),
      motion: {
        enabled: true,
        ampX: 0,
        ampY: 6,
        ampRotate: 6,
        ampScale: 0,
        phaseOffset: 20,
        cycles: 1,
        ease: "inOutSine",
        isBlink: false,
      },
    };
    buffersRef.current.set(id, {
      base: makeBlankCanvas(part.w, part.h),
      paint: makeBlankCanvas(part.w, part.h),
      composite: makeBlankCanvas(part.w, part.h),
      customTexImg: null,
      undo: [],
      redo: [],
    });
    setParts((prev) => [...prev, part]);
    setSelectedId(id);
    setTool("paint");
    setInspectorTab("paint");
    setPlaying(false);
    setVersion((v) => v + 1);
  }

  function duplicatePart(part) {
    const used = new Set(parts.map((p) => p.id));
    let n = 2;
    let id = `${part.id} 副本`;
    while (used.has(id)) id = `${part.id} 副本 ${n++}`;
    const src = buffersRef.current.get(part.id);
    if (!src) return;
    const cloneCanvas = (c) => {
      const ncan = makeBlankCanvas(c.width, c.height);
      ncan.getContext("2d").drawImage(c, 0, 0);
      return ncan;
    };
    const base = cloneCanvas(src.base);
    const paint = cloneCanvas(src.paint);
    const composite = makeBlankCanvas(src.composite.width, src.composite.height);
    const nextPart = {
      ...structuredClone(part),
      id,
      x: part.x + 18,
      y: part.y + 14,
      locked: false,
    };
    compositePartCanvas(
      composite,
      base,
      paint,
      nextPart.texture,
      src.customTexImg,
      nextPart.grading,
      nextPart.flipH,
      !!nextPart.alphaLock,
    );
    buffersRef.current.set(id, {
      base,
      paint,
      composite,
      customTexImg: src.customTexImg,
      undo: [],
      redo: [],
    });
    setParts((prev) => [...prev, nextPart]);
    setSelectedId(id);
    setVersion((v) => v + 1);
  }

  function commitRename(oldId) {
    const nextId = renameDraft.trim();
    setRenamingId(null);
    if (!nextId || nextId === oldId || parts.some((p) => p.id === nextId)) return;
    const buf = buffersRef.current.get(oldId);
    if (buf) {
      buffersRef.current.delete(oldId);
      buffersRef.current.set(nextId, buf);
    }
    setParts((prev) => prev.map((p) => (p.id === oldId ? { ...p, id: nextId } : p)));
    if (selectedId === oldId) setSelectedId(nextId);
  }

  function handleCutoutApply({ action, name, canvas, pivotRatio }) {
    if (action === "texture" && selectedPart) {
      const buf = buffersRef.current.get(selectedPart.id);
      if (!buf) return;
      buf.customTexImg = canvas;
      updatePartTexture(selectedPart.id, {
        preset: "none",
        opacity: 0.85,
        blendMode: "source-atop",
        fitMode: "cover",
      });
      setTool("texture");
      setInspectorTab("texture");
      return;
    }

    if (action === "replace" && selectedPart) {
      const buf = buffersRef.current.get(selectedPart.id);
      if (!buf) return;
      buf.base = makeBlankCanvas(selectedPart.w, selectedPart.h);
      const bctx = buf.base.getContext("2d");
      const scale = Math.min(selectedPart.w / canvas.width, selectedPart.h / canvas.height);
      const dw = canvas.width * scale;
      const dh = canvas.height * scale;
      bctx.drawImage(canvas, (selectedPart.w - dw) / 2, (selectedPart.h - dh) / 2, dw, dh);
      recompositePart(selectedPart);
      return;
    }

    let id = name;
    let n = 1;
    const used = new Set(parts.map((p) => p.id));
    while (used.has(id)) id = `${name} ${++n}`;
    const maxSide = 320;
    const scale = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
    const w = Math.max(40, Math.round(canvas.width * scale));
    const h = Math.max(40, Math.round(canvas.height * scale));
    const base = makeBlankCanvas(w, h);
    base.getContext("2d").drawImage(canvas, 0, 0, w, h);
    const paint = makeBlankCanvas(w, h);
    const composite = makeBlankCanvas(w, h);
    const texture = createInitialTexture("none");
    const grading = createInitialGrading();
    compositePartCanvas(composite, base, paint, texture, null, grading, false, true);

    buffersRef.current.set(id, {
      base,
      paint,
      composite,
      customTexImg: null,
      undo: [],
      redo: [],
    });
    const newPart = {
      id,
      key: "cutout",
      x: Math.round((STAGE_W - w) / 2),
      y: Math.round((STAGE_H - h) / 2),
      w,
      h,
      px: Math.round(w * pivotRatio.x),
      py: Math.round(h * pivotRatio.y),
      mountAngle: 0,
      mountScale: 1,
      visible: true,
      locked: false,
      flipH: false,
      alphaLock: true,
      texture,
      grading,
      motion: {
        enabled: true,
        ampX: 0,
        ampY: 5,
        ampRotate: 7,
        ampScale: 0,
        phaseOffset: 15,
        cycles: 1,
        ease: "inOutSine",
        isBlink: false,
      },
    };
    setParts((prev) => [...prev, newPart]);
    setSelectedId(id);
    setTool("rig");
    setVersion((v) => v + 1);
  }

  async function handleCustomTextureFile(file) {
    if (!file || !selectedPart) return;
    setError("");
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
      const c = makeBlankCanvas(bmp.width * scale, bmp.height * scale);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      const buf = buffersRef.current.get(selectedPart.id);
      if (buf) {
        buf.customTexImg = c;
        updatePartTexture(selectedPart.id, {
          preset: "none",
          opacity: 0.78,
          blendMode: "overlay",
          customUrl: file.name,
        });
      }
    } catch {
      setError("无法解码贴图图片，请选择 JPG、PNG 或 WebP 文件");
    }
  }

  async function handleRefPhotoFile(file) {
    if (!file) return;
    setError("");
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
      const c = makeBlankCanvas(bmp.width * scale, bmp.height * scale);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      setRefPhoto({
        url: c.toDataURL("image/webp", 0.88),
        img: c,
        mode: "float",
        opacity: 0.35,
      });
    } catch {
      setError("无法读取参考图，请选择 JPG、PNG 或 WebP 图片");
    }
  }

  function exportPngSnapshot() {
    const snap = makeBlankCanvas(STAGE_W, STAGE_H);
    drawFrame(snap.getContext("2d"), timeRef.current, false);
    snap.toBlob((blob) => {
      if (blob) {
        const name = (speciesId === "blank" ? "手绘动物" : species.name) + "-写实静帧.png";
        downloadBlob(name, blob);
      }
    }, "image/png");
  }

  async function handleCustomBackdropFile(file) {
    if (!file) return;
    setError("");
    try {
      const bmp = await createImageBitmap(file);
      const c = makeBlankCanvas(STAGE_W, STAGE_H);
      const scale = Math.max(STAGE_W / bmp.width, STAGE_H / bmp.height);
      const dw = bmp.width * scale;
      const dh = bmp.height * scale;
      c.getContext("2d").drawImage(bmp, (STAGE_W - dw) / 2, (STAGE_H - dh) / 2, dw, dh);
      bmp.close();
      customBackdropImgRef.current = c;
      setBackdrop("custom-image");
      setVersion((v) => v + 1);
    } catch {
      setError("无法加载背景照片，请选择 JPG、PNG 或 WebP 图片");
    }
  }

  function saveCurrentWork() {
    try {
      const snap = makeBlankCanvas(240, 192);
      const full = makeBlankCanvas(STAGE_W, STAGE_H);
      drawFrame(full.getContext("2d"), timeRef.current, false);
      snap.getContext("2d").drawImage(full, 0, 0, 240, 192);

      const serializedParts = parts.map((p) => {
        const buf = buffersRef.current.get(p.id);
        return {
          ...p,
          baseData: buf?.base?.toDataURL("image/webp", 0.88),
          paintData: buf?.paint?.toDataURL("image/webp", 0.88),
        };
      });
      const entry = {
        id: Date.now().toString(36),
        title: `${speciesId === "blank" ? "手绘动物" : species.name} · ${BEHAVIORS.find((b) => b.id === behavior)?.name || "作品"}`,
        savedAt: new Date().toLocaleTimeString(),
        thumb: snap.toDataURL("image/webp", 0.82),
        speciesId,
        behavior,
        duration,
        power,
        backdrop,
        customBg,
        atmosphere,
        parts: serializedParts,
      };
      const next = [entry, ...savedWorks.slice(0, 11)];
      localStorage.setItem(WORKS_STORAGE, JSON.stringify(next));
      setSavedWorks(next);
      setWorksOpen(true);
    } catch {
      setError("本地存储空间不足，请先清理部分作品或导出 JSON 项目备份");
    }
  }

  async function loadSavedWork(entry) {
    setError("");
    setBusyMsg("正在恢复写实工程图层…");
    try {
      const loadImg = (url) =>
        new Promise((resolve) => {
          if (!url) return resolve(null);
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = url;
        });
      const nextBuffers = new Map();
      for (const p of entry.parts) {
        const base = makeBlankCanvas(p.w, p.h);
        const paint = makeBlankCanvas(p.w, p.h);
        const composite = makeBlankCanvas(p.w, p.h);
        const [bImg, pImg] = await Promise.all([loadImg(p.baseData), loadImg(p.paintData)]);
        if (bImg) base.getContext("2d").drawImage(bImg, 0, 0, base.width, base.height);
        if (pImg) paint.getContext("2d").drawImage(pImg, 0, 0, paint.width, paint.height);
        compositePartCanvas(
          composite,
          base,
          paint,
          p.texture,
          null,
          p.grading,
          p.flipH,
          !!p.alphaLock,
        );
        nextBuffers.set(p.id, { base, paint, composite, customTexImg: null, undo: [], redo: [] });
      }
      buffersRef.current = nextBuffers;
      setSpeciesId(entry.speciesId);
      setBehavior(entry.behavior);
      setDuration(entry.duration);
      setPower(entry.power);
      setBackdrop(entry.backdrop === "custom-image" ? "studio-dark" : entry.backdrop);
      setCustomBg(entry.customBg || "#101822");
      setAtmosphere(entry.atmosphere || "none");
      const cleanParts = entry.parts.map(({ baseData, paintData, ...rest }) => rest);
      setParts(cleanParts);
      setSelectedId(cleanParts[0]?.id || "");
      setWorksOpen(false);
      setVersion((v) => v + 1);
    } catch {
      setError("载入作品失败");
    } finally {
      setBusyMsg("");
    }
  }

  function exportMotionDocument() {
    const bitmaps = new Map();
    for (const p of parts) {
      if (!p.visible) continue;
      const buf = buffersRef.current.get(p.id);
      if (!buf) continue;
      let dataUrl = buf.composite.toDataURL("image/webp", 0.92);
      if (!dataUrl.startsWith("data:image/webp")) dataUrl = buf.composite.toDataURL("image/png");
      bitmaps.set(p.id, dataUrl);
    }
    return buildRealisticDoc({
      canvasWidth: STAGE_W,
      canvasHeight: STAGE_H,
      duration,
      power,
      backdrop: backdrop === "custom-image" ? "studio-dark" : backdrop,
      customBg,
      atmosphere,
      parts,
      partBitmaps: bitmaps,
      groupName: speciesId === "blank" ? "手绘动物" : species.name,
    });
  }

  function openInMotionStudio() {
    try {
      const doc = exportMotionDocument();
      const title = (speciesId === "blank" ? "手绘动物" : species.name) + " · 写实动效";
      sessionStorage.setItem("motion-realistic", JSON.stringify({ name: title, doc }));
      window.location.href = "/motion?realistic=1";
    } catch (err) {
      setError(err.message || "载入 Motion Studio 失败");
    }
  }

  async function exportGif() {
    setBusyMsg("正在逐帧渲染 GIF…");
    setError("");
    try {
      const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
      const outW = 480;
      const outH = 384;
      const off = makeBlankCanvas(outW, outH);
      const octx = off.getContext("2d", { willReadFrequently: true });
      const stageSnap = makeBlankCanvas(STAGE_W, STAGE_H);
      const sctx = stageSnap.getContext("2d");

      const encoder = GIFEncoder();
      const step = 50;
      const frames = Math.max(12, Math.round(duration / step));
      for (let i = 0; i < frames; i++) {
        drawFrame(sctx, i * step, false);
        octx.clearRect(0, 0, outW, outH);
        octx.drawImage(stageSnap, 0, 0, outW, outH);
        const data = octx.getImageData(0, 0, outW, outH).data;
        const palette = quantize(data, 128);
        encoder.writeFrame(applyPalette(data, palette), outW, outH, { palette, delay: step, repeat: 0 });
        if (i % 4 === 0) {
          setBusyMsg(`正在渲染 GIF (${Math.round(((i + 1) / frames) * 100)}%)…`);
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      encoder.finish();
      const name = (speciesId === "blank" ? "手绘动物" : species.name) + "-写实动效.gif";
      downloadBlob(name, new Blob([encoder.bytes()], { type: "image/gif" }));
    } catch (err) {
      setError(err.message || "GIF 导出失败");
    } finally {
      setBusyMsg("");
    }
  }

  async function exportFormat(fmt) {
    setError("");
    try {
      const doc = exportMotionDocument();
      const baseName = speciesId === "blank" ? "realistic-animal" : species.id;
      if (fmt === "json") {
        downloadBlob(`${baseName}.json`, new Blob([JSON.stringify(doc, null, 2) + "\n"], { type: "application/json" }));
      } else if (fmt === "tsx") {
        downloadBlob(`${baseName}-Video.tsx`, new Blob([toRemotionTSX(doc)], { type: "text/plain" }));
      } else if (fmt === "mp4") {
        setBusyMsg("正在调用 Remotion 渲染 MP4…");
        const res = await fetch("/api/motion/render", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(doc),
        });
        if (!res.ok) throw new Error((await res.text()).slice(0, 300));
        downloadBlob(`${baseName}.mp4`, await res.blob());
      }
    } catch (err) {
      setError(err.message || "导出失败");
    } finally {
      setBusyMsg("");
    }
  }

  const activeBuf = selectedPart ? buffersRef.current.get(selectedPart.id) : null;
  const grading = selectedPart?.grading || createInitialGrading();

  return (
    <main className="ra">
      <header className="ra-top">
        <div className="ra-brand">
          <i>
            <RiContrast2Fill />
          </i>
          <div>
            <strong>写实动物动效 · 贴图与绘制工坊</strong>
            <small>关节骨骼 · 11种专业毛羽光影笔刷 · 纹理贴图与调色 · 智能抠图 · Remotion / MP4</small>
          </div>
        </div>

        <div className="ra-mode-switch" role="tablist" aria-label="工坊模式切换">
          <button aria-selected="true">写实绘制与动效</button>
          <button aria-selected="false" onClick={onSwitchCartoon}>
            卡通表情工坊
          </button>
        </div>

        <div className="ra-tool-bar" role="toolbar" aria-label="画布工具">
          <button
            aria-pressed={tool === "rig"}
            onClick={() => {
              setTool("rig");
              setInspectorTab("motion");
              setPlaying(false);
            }}
            title="拖拽部位位置与绿色关节旋转轴心"
          >
            <RiDragMove2Line />
            姿态与轴心
          </button>
          <button
            aria-pressed={tool === "paint"}
            onClick={() => {
              setTool("paint");
              setInspectorTab("paint");
              setPlaying(false);
            }}
            title="直接在选中部位上用毛发/羽毛/涂抹/光影笔刷绘制"
          >
            <RiBrushLine />
            画笔绘制
          </button>
          <button
            aria-pressed={tool === "texture"}
            onClick={() => {
              setTool("texture");
              setInspectorTab("texture");
              setPlaying(false);
            }}
            title="在画布上拖拽偏移贴图并调整纹理与调色"
          >
            <RiImageAddLine />
            贴图映射
          </button>
          <button onClick={() => setCutoutOpen(true)} title="魔棒/套索/画笔从真实动物照片抠图拆解部位">
            <RiScissorsCutLine />
            智能抠图
          </button>
        </div>

        <div className="ra-top-actions">
          <button className="ra-icon-btn" onClick={undoPaint} disabled={!activeBuf?.undo?.length} title="撤销绘制 (Ctrl/Cmd+Z)">
            <RiArrowGoBackLine />
          </button>
          <button className="ra-icon-btn" onClick={redoPaint} disabled={!activeBuf?.redo?.length} title="重做绘制 (Ctrl/Cmd+Shift+Z)">
            <RiArrowGoForwardLine />
          </button>
          <input
            ref={refFileRef}
            type="file"
            hidden
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              handleRefPhotoFile(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <button
            onClick={() => (refPhoto ? setRefPhoto(null) : refFileRef.current.click())}
            title="上传真实动物参考图，用于浮窗对照取色或画布描摹"
          >
            <RiImageAddLine />
            {refPhoto ? "关闭参考图" : "参考图"}
          </button>
          <button onClick={saveCurrentWork} title="保存工程到当前浏览器作品库">
            <RiBookmarkLine />
            保存
          </button>
          <button onClick={() => setWorksOpen((v) => !v)} title="打开已保存的写实作品">
            <RiFolderOpenLine />
            作品 ({savedWorks.length})
          </button>
          <button onClick={exportPngSnapshot} disabled={!!busyMsg} title="导出当前帧高清透明/实景 PNG">
            PNG
          </button>
          <button onClick={exportGif} disabled={!!busyMsg}>
            <RiDownloadLine />
            GIF
          </button>
          <button onClick={() => exportFormat("json")} disabled={!!busyMsg}>
            JSON
          </button>
          <button onClick={() => exportFormat("tsx")} disabled={!!busyMsg}>
            TSX
          </button>
          <button onClick={() => exportFormat("mp4")} disabled={!!busyMsg}>
            <RiFilmLine />
            MP4
          </button>
          <button className="ra-primary-btn" onClick={openInMotionStudio} disabled={!!busyMsg}>
            进入工作台时间轴
            <RiArrowRightLine />
          </button>
        </div>
      </header>

      {(error || busyMsg) && (
        <div className={error ? "ra-banner ra-error" : "ra-banner"} role="status">
          <span>{error || busyMsg}</span>
          {error && <button onClick={() => setError("")}>关闭</button>}
        </div>
      )}

      <div className="ra-workspace">
        {/* Left Sidebar */}
        <aside className="ra-left">
          <section className="ra-panel">
            <div className="ra-panel-head">
              <h2>写实动物库</h2>
              <small>{REALISTIC_SPECIES.length} 种写实原型</small>
            </div>
            <div className="ra-species-grid">
              {REALISTIC_SPECIES.map((sp) => (
                <button
                  key={sp.id}
                  aria-pressed={speciesId === sp.id}
                  onClick={() => loadSpecies(sp.id)}
                >
                  <span className="ra-species-portrait" style={{ background: `radial-gradient(circle at 30% 30%, ${sp.palette[0]}33, #171a1e)` }}>
                    <img src={speciesThumbs[sp.id]} alt="" />
                  </span>
                  <div>
                    <b>{sp.name}</b>
                    <small>{sp.englishName}</small>
                  </div>
                </button>
              ))}
              <button aria-pressed={speciesId === "blank"} onClick={() => loadSpecies("blank")}>
                <span className="ra-species-swatch ra-blank-swatch">+</span>
                <div>
                  <b>空白画布</b>
                  <small>从零手绘</small>
                </div>
              </button>
            </div>
          </section>

          <section className="ra-panel ra-parts-panel">
            <div className="ra-panel-head">
              <h2>部位骨骼树 ({parts.length})</h2>
              <div className="ra-inline-actions">
                <button onClick={addBlankDrawnPart} title="新建手绘部位">
                  <RiAddLine />
                  手绘
                </button>
                <button onClick={() => setCutoutOpen(true)} title="照片智能抠图新部位">
                  <RiScissorsCutLine />
                  抠图
                </button>
              </div>
            </div>
            <div className="ra-parts-list">
              {[...parts].reverse().map((p) => {
                const idx = parts.findIndex((item) => item.id === p.id);
                const selected = p.id === selectedPart?.id;
                const buf = buffersRef.current.get(p.id);
                return (
                  <div
                    key={p.id}
                    className="ra-part-row"
                    data-selected={selected}
                    onClick={() => setSelectedId(p.id)}
                  >
                    <PartThumb canvas={buf?.composite} version={version} />
                    <div
                      className="ra-part-name"
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setRenamingId(p.id);
                        setRenameDraft(p.id);
                      }}
                    >
                      {renamingId === p.id ? (
                        <input
                          autoFocus
                          className="ra-rename-input"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onBlur={() => commitRename(p.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRename(p.id);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                        />
                      ) : (
                        <b title="双击重命名部位">{p.id}</b>
                      )}
                      <small>
                        {p.texture?.preset !== "none" || buf?.customTexImg ? "贴图 · " : ""}
                        {p.locked ? "已锁定" : `轴 (${Math.round(p.px)}, ${Math.round(p.py)})`}
                      </small>
                    </div>
                    <div className="ra-part-ops">
                      <button
                        className="ra-icon-sm"
                        title={p.visible ? "隐藏" : "显示"}
                        onClick={(e) => {
                          e.stopPropagation();
                          updatePart(p.id, { visible: !p.visible });
                        }}
                      >
                        {p.visible ? <RiEyeLine /> : <RiEyeOffLine />}
                      </button>
                      <button
                        className="ra-icon-sm"
                        title={p.locked ? "解锁部位" : "锁定防止误操作"}
                        onClick={(e) => {
                          e.stopPropagation();
                          updatePart(p.id, { locked: !p.locked });
                        }}
                      >
                        {p.locked ? <RiLockLine /> : <RiLockUnlockLine />}
                      </button>
                      <button
                        className="ra-icon-sm"
                        title="复制此部位（可搭配水平镜像制作对称肢体）"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicatePart(p);
                        }}
                      >
                        <RiFileCopyLine />
                      </button>
                      <button
                        className="ra-icon-sm"
                        title="上移图层"
                        disabled={idx >= parts.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          setParts((prev) => {
                            const next = prev.slice();
                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                            return next;
                          });
                        }}
                      >
                        <RiArrowUpLine />
                      </button>
                      <button
                        className="ra-icon-sm"
                        title="下移图层"
                        disabled={idx <= 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setParts((prev) => {
                            const next = prev.slice();
                            [next[idx], next[idx - 1]] = [next[idx - 1], next[idx]];
                            return next;
                          });
                        }}
                      >
                        <RiArrowDownLine />
                      </button>
                      <button
                        className="ra-icon-sm"
                        title="删除部位"
                        disabled={parts.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          buffersRef.current.delete(p.id);
                          const remaining = parts.filter((item) => item.id !== p.id);
                          setParts(remaining);
                          if (selected) setSelectedId(remaining[0]?.id || "");
                        }}
                      >
                        <RiDeleteBinLine />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>

        {/* Center Stage */}
        <section className="ra-center">
          <div className="ra-stage-head">
            <div className="ra-stage-title">
              <strong>{speciesId === "blank" ? "自定义手绘动物" : `${species.name} · ${BEHAVIORS.find((b) => b.id === behavior)?.name}`}</strong>
              <span>
                {selectedPart?.id || "未选择"} ·{" "}
                {playing ? "动效播放中" : tool === "paint" ? "画笔绘制（Alt+点击吸色 · [ / ] 缩放笔刷）" : tool === "texture" ? "拖拽平移贴图位置" : tool === "pan" ? "拖拽平移视口" : "拖拽部位或绿色十字轴心"}
              </span>
            </div>
            <div className="ra-stage-controls">
              <label className="ra-dim-toggle" title="仅显示动物原始基底，对比当前贴图与手绘改造效果">
                <input type="checkbox" checked={showRawBase} onChange={(e) => setShowRawBase(e.target.checked)} />
                对比原基底
              </label>
              <label className="ra-dim-toggle">
                <input type="checkbox" checked={showSkeleton} onChange={(e) => setShowSkeleton(e.target.checked)} />
                骨骼连线
              </label>
              <label className="ra-dim-toggle">
                <input type="checkbox" checked={onionSkin} onChange={(e) => setOnionSkin(e.target.checked)} />
                洋葱皮
              </label>
              <label className="ra-dim-toggle">
                <input type="checkbox" checked={dimOthers} onChange={(e) => setDimOthers(e.target.checked)} />
                淡化非选部位
              </label>
              <div className="ra-zoom-bar">
                <button title="缩小" onClick={() => setZoom((z) => Math.max(0.35, +(z - 0.15).toFixed(2)))}>
                  <RiZoomOutLine />
                </button>
                <button
                  title="重置视口 (100%)"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button title="放大细节绘制" onClick={() => setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)))}>
                  <RiZoomInLine />
                </button>
                <button
                  className="ra-pan-pill"
                  aria-pressed={tool === "pan"}
                  onClick={() => setTool((t) => (t === "pan" ? "paint" : "pan"))}
                  title="抓手平移视口"
                >
                  抓手
                </button>
              </div>
            </div>
          </div>

          <div
            className="ra-canvas-wrap"
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                setZoom((z) => Math.max(0.35, Math.min(3, +(z + (e.deltaY < 0 ? 0.12 : -0.12)).toFixed(2))));
              }
            }}
          >
            <div
              className="ra-canvas-viewport"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            >
              <canvas
                ref={stageCanvasRef}
                width={STAGE_W}
                height={STAGE_H}
                className={`ra-stage-canvas ra-tool-${tool}`}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
                onPointerLeave={() => {
                  setCursorPt(null);
                  handleStagePointerUp();
                }}
              />
            {!playing && tool === "paint" && cursorPt && brush.type !== "eyedropper" && (
                <div
                  className="ra-brush-cursor"
                  style={{
                    left: (cursorPt.x / STAGE_W) * 100 + "%",
                    top: (cursorPt.y / STAGE_H) * 100 + "%",
                    width: ((brush.size * (selectedPart?.mountScale ?? 1)) / STAGE_W) * 100 + "%",
                    borderColor: brush.type === "eraser" ? "#ff9e8a" : brush.type === "dodge" ? "#ffe98a" : "#c5ed94",
                  }}
                />
              )}
            </div>
            {refPhoto && (
              <div className="ra-ref-card">
                <div className="ra-ref-head">
                  <b>参考图</b>
                  <button
                    onClick={() =>
                      setRefPhoto((r) => ({ ...r, mode: r.mode === "float" ? "overlay" : "float" }))
                    }
                  >
                    {refPhoto.mode === "float" ? "叠层描摹" : "浮窗对照"}
                  </button>
                  <button onClick={() => setRefPhoto(null)}>×</button>
                </div>
                {refPhoto.mode === "float" ? (
                  <img
                    src={refPhoto.url}
                    alt="参考照片，点击吸取颜色"
                    title="点击参考图直接吸取颜色到画笔"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const px = ((e.clientX - rect.left) / rect.width) * refPhoto.img.width;
                      const py = ((e.clientY - rect.top) / rect.height) * refPhoto.img.height;
                      const picked = sampleCanvasColor(refPhoto.img, px, py);
                      if (picked) setBrush((b) => ({ ...b, color: picked }));
                    }}
                  />
                ) : (
                  <label className="ra-slider" style={{ padding: "4px 6px" }}>
                    <span>透明度 {Math.round((refPhoto.opacity ?? 0.35) * 100)}%</span>
                    <input
                      type="range"
                      min="0.1"
                      max="0.85"
                      step="0.05"
                      value={refPhoto.opacity ?? 0.35}
                      onChange={(e) => setRefPhoto((r) => ({ ...r, opacity: Number(e.target.value) }))}
                    />
                  </label>
                )}
              </div>
            )}
          </div>

          <div className="ra-transport">
            <button
              className="ra-icon-btn"
              aria-label="回到开头"
              onClick={() => {
                setPlaying(false);
                timeRef.current = 0;
              }}
            >
              <RiSkipBackFill />
            </button>
            <button
              className="ra-play-btn"
              aria-label={playing ? "暂停" : "播放"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <RiPauseFill /> : <RiPlayFill />}
              {playing ? "暂停预览" : "播放动效"}
            </button>
            <input
              ref={seekSliderRef}
              type="range"
              min="0"
              max={duration}
              defaultValue={0}
              aria-label="时间轴位置"
              onChange={(e) => {
                setPlaying(false);
                timeRef.current = Number(e.target.value);
              }}
            />
            <code ref={timeReadoutRef}>0 / {duration} ms</code>
            <button className="ra-lane-toggle" onClick={() => setShowLanes((v) => !v)}>
              {showLanes ? "收起轨道" : "展开动效轨道"}
            </button>
          </div>

          {showLanes && (
            <div className="ra-lanes">
              {parts.filter((p) => p.visible).map((p) => {
                const m = p.motion || {};
                const lag = m.phaseOffset ?? 0;
                const active = p.id === selectedPart?.id;
                const tags = [];
                if (m.enabled) {
                  if (m.isBlink) tags.push("眨眼");
                  if (m.ampRotate) tags.push(`↻${m.ampRotate}°`);
                  if (m.ampX || m.ampY) tags.push("↕位移");
                  if (m.ampScale) tags.push("⊕缩放");
                }
                return (
                  <button
                    key={p.id}
                    className="ra-lane-row"
                    data-active={active}
                    onClick={() => {
                      setSelectedId(p.id);
                      setInspectorTab("motion");
                    }}
                  >
                    <span className="ra-lane-label">{p.id}</span>
                    <div className="ra-lane-track">
                      {m.enabled && (
                        <div
                          className="ra-lane-bar"
                          style={{
                            left: `${lag * 0.45}%`,
                            width: `${Math.max(18, 55 / (m.cycles || 1))}%`,
                          }}
                        >
                          <span>{tags.join(" · ") || "待配置"}</span>
                        </div>
                      )}
                    </div>
                    <small className="ra-lane-phase">{m.enabled ? `相位 ${lag}%` : "静止"}</small>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Inspector */}
        <aside className="ra-right">
          <div className="ra-inspector-tabs">
            {[
              ["paint", "画笔绘制"],
              ["texture", "贴图调色"],
              ["motion", "动效舞台"],
            ].map(([k, label]) => (
              <button
                key={k}
                aria-pressed={inspectorTab === k}
                onClick={() => {
                  setInspectorTab(k);
                  if (k === "paint") {
                    setTool("paint");
                    setPlaying(false);
                  } else if (k === "texture") {
                    setTool("texture");
                    setPlaying(false);
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ra-inspector-body">
            {inspectorTab === "paint" && (
              <>
                <div className="ra-group">
                  <h3>专业写实笔刷 ({BRUSH_TYPES.length})</h3>
                  <div className="ra-brush-grid">
                    {BRUSH_TYPES.map((b) => (
                      <button
                        key={b.id}
                        aria-pressed={brush.type === b.id}
                        title={b.desc}
                        onClick={() => {
                          setBrush((prev) => ({ ...prev, type: b.id }));
                          setTool("paint");
                          setPlaying(false);
                        }}
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ra-group">
                  <h3>色彩与物种色板</h3>
                  <div className="ra-palette">
                    {(speciesId === "blank"
                      ? ["#f3f4f6", "#c95824", "#7a5338", "#2c3037", "#d8ab4c", "#e84a27", "#ffffff"]
                      : species.palette
                    ).map((c) => (
                      <button
                        key={c}
                        style={{ background: c }}
                        aria-pressed={brush.color.toLowerCase() === c.toLowerCase()}
                        onClick={() => setBrush((b) => ({ ...b, color: c }))}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="自选画笔颜色"
                      value={brush.color}
                      onChange={(e) => setBrush((b) => ({ ...b, color: e.target.value }))}
                    />
                  </div>
                  <div className="ra-tone-strip" aria-label="自动明暗色阶">
                    {deriveToneSwatches(brush.color).map((t) => (
                      <button
                        key={t.label}
                        title={`${t.label} ${t.hex}`}
                        onClick={() => setBrush((b) => ({ ...b, color: t.hex }))}
                      >
                        <i style={{ background: t.hex }} />
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ra-group">
                  <h3>笔刷参数</h3>
                  <label className="ra-slider">
                    <span>笔刷大小 <output>{brush.size} px</output></span>
                    <input
                      type="range"
                      min="2"
                      max="90"
                      value={brush.size}
                      onChange={(e) => setBrush((b) => ({ ...b, size: Number(e.target.value) }))}
                    />
                  </label>
                  <label className="ra-slider">
                    <span>不透明度 <output>{Math.round(brush.opacity * 100)}%</output></span>
                    <input
                      type="range"
                      min="0.05"
                      max="1"
                      step="0.05"
                      value={brush.opacity}
                      onChange={(e) => setBrush((b) => ({ ...b, opacity: Number(e.target.value) }))}
                    />
                  </label>
                  <label className="ra-slider">
                    <span>笔迹平滑（防抖） <output>{Math.round((brush.stabilizer ?? 0) * 100)}%</output></span>
                    <input
                      type="range"
                      min="0"
                      max="0.9"
                      step="0.05"
                      value={brush.stabilizer ?? 0.35}
                      onChange={(e) => setBrush((b) => ({ ...b, stabilizer: Number(e.target.value) }))}
                    />
                  </label>
                  {["fur", "whisker", "smudge"].includes(brush.type) && (
                    <label className="ra-slider">
                      <span>毛发长度倍率 <output>{brush.furLength.toFixed(2)}x</output></span>
                      <input
                        type="range"
                        min="0.5"
                        max="2.5"
                        step="0.05"
                        value={brush.furLength}
                        onChange={(e) => setBrush((b) => ({ ...b, furLength: Number(e.target.value) }))}
                      />
                    </label>
                  )}
                  {selectedPart && (
                    <label className="ra-check">
                      <input
                        type="checkbox"
                        checked={!!selectedPart.alphaLock}
                        onChange={(e) => updatePart(selectedPart.id, { alphaLock: e.target.checked })}
                      />
                      锁定轮廓边界（绘制不溢出外形）
                    </label>
                  )}
                  <label className="ra-check">
                    <input
                      type="checkbox"
                      checked={brush.lockAngle}
                      onChange={(e) => setBrush((b) => ({ ...b, lockAngle: e.target.checked }))}
                    />
                    固定毛流方向角度
                  </label>
                  {brush.lockAngle && (
                    <label className="ra-slider">
                      <span>毛流角度 <output>{Math.round((brush.fixedAngle * 180) / Math.PI)}°</output></span>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={Math.round((brush.fixedAngle * 180) / Math.PI)}
                        onChange={(e) => setBrush((b) => ({ ...b, fixedAngle: (Number(e.target.value) * Math.PI) / 180 }))}
                      />
                    </label>
                  )}
                  <label className="ra-check">
                    <input type="checkbox" checked={mirrorX} onChange={(e) => setMirrorX(e.target.checked)} />
                    启用左右镜像对称绘制
                  </label>
                </div>

                <div className="ra-group">
                  <h3>部位绘制操作 · {selectedPart?.id}</h3>
                  <div className="ra-action-stack">
                    <button
                      onClick={() => {
                        if (!selectedPart || !activeBuf) return;
                        pushPaintUndo(selectedPart.id);
                        activeBuf.paint.getContext("2d").clearRect(0, 0, activeBuf.paint.width, activeBuf.paint.height);
                        recompositePart(selectedPart);
                      }}
                    >
                      <RiRestartLine />
                      清空手绘层（保留写实基底）
                    </button>
                    <button
                      onClick={async () => {
                        if (!selectedPart || !activeBuf) return;
                        if (selectedPart.key === "custom" || selectedPart.key === "cutout") {
                          activeBuf.base.getContext("2d").clearRect(0, 0, activeBuf.base.width, activeBuf.base.height);
                          recompositePart(selectedPart);
                          return;
                        }
                        const sp = getRealisticSpecies(speciesId);
                        const partSpec = sp.parts.find((p) => p.key === selectedPart.key);
                        if (!partSpec) return;
                        activeBuf.base = await synthesizePartCanvas(sp, partSpec);
                        recompositePart(selectedPart);
                      }}
                    >
                      <RiMagicLine />
                      {selectedPart?.key === "custom" || selectedPart?.key === "cutout" ? "清空底层像素" : "重新合成写实毛羽基底"}
                    </button>
                    <button
                      onClick={() => {
                        if (!selectedPart || !activeBuf) return;
                        activeBuf.base.getContext("2d").clearRect(0, 0, activeBuf.base.width, activeBuf.base.height);
                        recompositePart(selectedPart);
                      }}
                    >
                      清空基底（纯手绘此部位）
                    </button>
                  </div>
                </div>
              </>
            )}

            {inspectorTab === "texture" && selectedPart && (
              <>
                <div className="ra-group">
                  <h3>写实材质贴图库</h3>
                  <div className="ra-tex-swatch-grid">
                    {TEXTURE_PRESETS.map((t) => {
                      const thumb = textureThumbs[t.id];
                      const active = selectedPart.texture.preset === t.id && !activeBuf?.customTexImg;
                      return (
                        <button
                          key={t.id}
                          aria-pressed={active}
                          title={t.desc}
                          onClick={() => {
                            if (activeBuf) activeBuf.customTexImg = null;
                            updatePartTexture(selectedPart.id, {
                              preset: t.id,
                              customUrl: null,
                              blendMode: t.id === "none" ? "overlay" : selectedPart.texture.blendMode,
                            });
                          }}
                        >
                          <span
                            className="ra-tex-tile"
                            style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined}
                          >
                            {!thumb && "原"}
                          </span>
                          <span>{t.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="ra-group">
                  <h3>自定义照片 / 皮毛贴图</h3>
                  <input
                    ref={texFileRef}
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      handleCustomTextureFile(e.target.files[0]);
                      e.target.value = "";
                    }}
                  />
                  <div className="ra-action-stack">
                    <button onClick={() => texFileRef.current.click()}>
                      <RiImageAddLine />
                      {selectedPart.texture.customUrl ? `更换 (${selectedPart.texture.customUrl})` : "上传自定义贴图图片"}
                    </button>
                    <button onClick={() => setCutoutOpen(true)}>
                      <RiScissorsCutLine />
                      魔棒/套索抠图映射
                    </button>
                  </div>
                </div>

                <div className="ra-group">
                  <h3>贴图映射参数 · {selectedPart.id}</h3>
                  <div className="ra-pair">
                    <label className="ra-field">
                      <span>混合模式</span>
                      <select
                        value={selectedPart.texture.blendMode}
                        onChange={(e) => updatePartTexture(selectedPart.id, { blendMode: e.target.value })}
                      >
                        <option value="overlay">叠加 Overlay</option>
                        <option value="soft-light">柔光 Soft-Light</option>
                        <option value="multiply">正片叠底 Multiply</option>
                        <option value="source-atop">直接覆盖 Cover</option>
                        <option value="color">色彩替换 Color</option>
                      </select>
                    </label>
                    <label className="ra-field">
                      <span>铺设方式</span>
                      <select
                        value={selectedPart.texture.fitMode || "repeat"}
                        onChange={(e) => updatePartTexture(selectedPart.id, { fitMode: e.target.value })}
                      >
                        <option value="repeat">无缝平铺</option>
                        <option value="cover">单图适配</option>
                      </select>
                    </label>
                  </div>
                  <label className="ra-slider">
                    <span>贴图强度 <output>{Math.round(selectedPart.texture.opacity * 100)}%</output></span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.02"
                      value={selectedPart.texture.opacity}
                      onChange={(e) => updatePartTexture(selectedPart.id, { opacity: Number(e.target.value) })}
                    />
                  </label>
                  <label className="ra-slider">
                    <span>纹理缩放 <output>{selectedPart.texture.scale.toFixed(2)}x</output></span>
                    <input
                      type="range"
                      min="0.2"
                      max="3.5"
                      step="0.05"
                      value={selectedPart.texture.scale}
                      onChange={(e) => updatePartTexture(selectedPart.id, { scale: Number(e.target.value) })}
                    />
                  </label>
                  <div className="ra-pair">
                    <label className="ra-slider">
                      <span>旋转 <output>{selectedPart.texture.rotation}°</output></span>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={selectedPart.texture.rotation}
                        onChange={(e) => updatePartTexture(selectedPart.id, { rotation: Number(e.target.value) })}
                      />
                    </label>
                    <label className="ra-slider">
                      <span>边缘羽化 <output>{selectedPart.texture.edgeFeather ?? 0}px</output></span>
                      <input
                        type="range"
                        min="0"
                        max="16"
                        value={selectedPart.texture.edgeFeather ?? 0}
                        onChange={(e) => updatePartTexture(selectedPart.id, { edgeFeather: Number(e.target.value) })}
                      />
                    </label>
                  </div>
                  <div className="ra-pair">
                    <label className="ra-check">
                      <input
                        type="checkbox"
                        checked={!!selectedPart.texture.flipX}
                        onChange={(e) => updatePartTexture(selectedPart.id, { flipX: e.target.checked })}
                      />
                      纹理水平翻转
                    </label>
                    <label className="ra-check">
                      <input
                        type="checkbox"
                        checked={selectedPart.texture.preserveShading !== false}
                        onChange={(e) => updatePartTexture(selectedPart.id, { preserveShading: e.target.checked })}
                      />
                      保留立体高光
                    </label>
                  </div>
                </div>

                <div className="ra-group">
                  <div className="ra-group-head">
                    <h3>部位调色与轮廓光</h3>
                    <button
                      className="ra-link-btn"
                      onClick={() => updatePartGrading(selectedPart.id, createInitialGrading())}
                    >
                      重置调色
                    </button>
                  </div>
                  <div className="ra-pair">
                    <label className="ra-slider">
                      <span>亮度 <output>{grading.brightness}%</output></span>
                      <input
                        type="range"
                        min="60"
                        max="150"
                        value={grading.brightness}
                        onChange={(e) => updatePartGrading(selectedPart.id, { brightness: Number(e.target.value) })}
                      />
                    </label>
                    <label className="ra-slider">
                      <span>对比 <output>{grading.contrast}%</output></span>
                      <input
                        type="range"
                        min="60"
                        max="160"
                        value={grading.contrast}
                        onChange={(e) => updatePartGrading(selectedPart.id, { contrast: Number(e.target.value) })}
                      />
                    </label>
                    <label className="ra-slider">
                      <span>饱和 <output>{grading.saturation}%</output></span>
                      <input
                        type="range"
                        min="0"
                        max="180"
                        value={grading.saturation}
                        onChange={(e) => updatePartGrading(selectedPart.id, { saturation: Number(e.target.value) })}
                      />
                    </label>
                    <label className="ra-slider">
                      <span>色相 <output>{grading.hue}°</output></span>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={grading.hue}
                        onChange={(e) => updatePartGrading(selectedPart.id, { hue: Number(e.target.value) })}
                      />
                    </label>
                  </div>
                  <div className="ra-rim-row">
                    <label className="ra-slider" style={{ flex: 1 }}>
                      <span>逆光边缘辉光 <output>{grading.rimLight}%</output></span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={grading.rimLight}
                        onChange={(e) => updatePartGrading(selectedPart.id, { rimLight: Number(e.target.value) })}
                      />
                    </label>
                    <input
                      type="color"
                      aria-label="轮廓光颜色"
                      value={grading.rimColor}
                      onChange={(e) => updatePartGrading(selectedPart.id, { rimColor: e.target.value })}
                    />
                  </div>
                  <label className="ra-check">
                    <input
                      type="checkbox"
                      checked={!!selectedPart.flipH}
                      onChange={(e) => updatePart(selectedPart.id, { flipH: e.target.checked })}
                    />
                    水平镜像翻转整个部位
                  </label>
                  <button
                    className="ra-secondary-btn"
                    onClick={() => applyTextureToAll(selectedPart.texture, grading, activeBuf?.customTexImg || null)}
                  >
                    将贴图与调色同步至全身部位
                  </button>
                </div>
              </>
            )}

            {inspectorTab === "motion" && (
              <>
                <div className="ra-group">
                  <h3>动物行为预设</h3>
                  <div className="ra-behavior-grid">
                    {BEHAVIORS.map((b) => (
                      <button
                        key={b.id}
                        aria-pressed={behavior === b.id}
                        title={b.desc}
                        onClick={() => switchBehavior(b.id)}
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                  <label className="ra-slider">
                    <span>循环时长 <output>{(duration / 1000).toFixed(1)} s</output></span>
                    <input
                      type="range"
                      min="1200"
                      max="6000"
                      step="100"
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                    />
                  </label>
                  <label className="ra-slider">
                    <span>全局动作幅度 <output>{power}%</output></span>
                    <input
                      type="range"
                      min="20"
                      max="160"
                      step="5"
                      value={power}
                      onChange={(e) => setPower(Number(e.target.value))}
                    />
                  </label>
                  <button
                    className="ra-secondary-btn"
                    onClick={() => setParts((prev) => applyFollowThrough(prev))}
                    title="按躯干→头部→双耳→长尾的解剖顺序自动配置运动滞后相位"
                  >
                    <RiMagicLine />
                    一键自然滞后动作链
                  </button>
                </div>

                {selectedPart && (
                  <div className="ra-group">
                    <div className="ra-group-head">
                      <h3>部位动效 · {selectedPart.id}</h3>
                      <label className="ra-check-inline">
                        <input
                          type="checkbox"
                          checked={selectedPart.motion.enabled}
                          onChange={(e) =>
                            updatePart(selectedPart.id, {
                              motion: { ...selectedPart.motion, enabled: e.target.checked },
                            })
                          }
                        />
                        启用
                      </label>
                    </div>
                    <MotionWavePreview
                      motion={selectedPart.motion}
                      progress={duration > 0 ? (timeRef.current % duration) / duration : 0}
                    />

                    {selectedPart.motion.isBlink ? (
                      <label className="ra-slider">
                        <span>眨眼时机 <output>{selectedPart.motion.blinkAt}%</output></span>
                        <input
                          type="range"
                          min="10"
                          max="80"
                          value={selectedPart.motion.blinkAt}
                          onChange={(e) =>
                            updatePart(selectedPart.id, {
                              motion: { ...selectedPart.motion, blinkAt: Number(e.target.value) },
                            })
                          }
                        />
                      </label>
                    ) : (
                      <>
                        <label className="ra-slider">
                          <span>旋转摆幅 <output>±{selectedPart.motion.ampRotate}°</output></span>
                          <input
                            type="range"
                            min="-45"
                            max="45"
                            step="0.5"
                            value={selectedPart.motion.ampRotate}
                            onChange={(e) =>
                              updatePart(selectedPart.id, {
                                motion: { ...selectedPart.motion, ampRotate: Number(e.target.value) },
                              })
                            }
                          />
                        </label>
                        <label className="ra-slider">
                          <span>上下起伏 Y <output>±{selectedPart.motion.ampY} px</output></span>
                          <input
                            type="range"
                            min="-40"
                            max="40"
                            step="1"
                            value={selectedPart.motion.ampY}
                            onChange={(e) =>
                              updatePart(selectedPart.id, {
                                motion: { ...selectedPart.motion, ampY: Number(e.target.value) },
                              })
                            }
                          />
                        </label>
                        <label className="ra-slider">
                          <span>左右位移 X <output>±{selectedPart.motion.ampX} px</output></span>
                          <input
                            type="range"
                            min="-40"
                            max="40"
                            step="1"
                            value={selectedPart.motion.ampX}
                            onChange={(e) =>
                              updatePart(selectedPart.id, {
                                motion: { ...selectedPart.motion, ampX: Number(e.target.value) },
                              })
                            }
                          />
                        </label>
                        <label className="ra-slider">
                          <span>呼吸缩放幅度 <output>±{Math.round(selectedPart.motion.ampScale * 1000) / 10}%</output></span>
                          <input
                            type="range"
                            min="0"
                            max="0.15"
                            step="0.002"
                            value={selectedPart.motion.ampScale}
                            onChange={(e) =>
                              updatePart(selectedPart.id, {
                                motion: { ...selectedPart.motion, ampScale: Number(e.target.value) },
                              })
                            }
                          />
                        </label>
                        <label className="ra-slider">
                          <span>跟随滞后相位 <output>{selectedPart.motion.phaseOffset}%</output></span>
                          <input
                            type="range"
                            min="0"
                            max="95"
                            step="5"
                            value={selectedPart.motion.phaseOffset}
                            onChange={(e) =>
                              updatePart(selectedPart.id, {
                                motion: { ...selectedPart.motion, phaseOffset: Number(e.target.value) },
                              })
                            }
                          />
                        </label>
                        <div className="ra-pair">
                          <label className="ra-field">
                            <span>周期倍频</span>
                            <select
                              value={selectedPart.motion.cycles}
                              onChange={(e) =>
                                updatePart(selectedPart.id, {
                                  motion: { ...selectedPart.motion, cycles: Number(e.target.value) },
                                })
                              }
                            >
                              <option value="1">1x（常规）</option>
                              <option value="2">2x（迈步/耳动）</option>
                              <option value="3">3x（振翅/颤动）</option>
                            </select>
                          </label>
                          <label className="ra-field">
                            <span>波动曲线</span>
                            <select
                              value={selectedPart.motion.waveShape || "sine"}
                              onChange={(e) =>
                                updatePart(selectedPart.id, {
                                  motion: { ...selectedPart.motion, waveShape: e.target.value },
                                })
                              }
                            >
                              {WAVE_SHAPES.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </>
                    )}

                    <div className="ra-pair">
                      <label className="ra-slider">
                        <span>基础倾角 <output>{selectedPart.mountAngle ?? 0}°</output></span>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          value={selectedPart.mountAngle ?? 0}
                          onChange={(e) => updatePart(selectedPart.id, { mountAngle: Number(e.target.value) })}
                        />
                      </label>
                      <label className="ra-slider">
                        <span>部件缩放 <output>{Math.round((selectedPart.mountScale ?? 1) * 100)}%</output></span>
                        <input
                          type="range"
                          min="0.3"
                          max="2"
                          step="0.05"
                          value={selectedPart.mountScale ?? 1}
                          onChange={(e) => updatePart(selectedPart.id, { mountScale: Number(e.target.value) })}
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="ra-group">
                  <h3>自然舞台与背景贴图</h3>
                  <div className="ra-backdrop-grid">
                    {BACKDROPS.map((b) => (
                      <button
                        key={b.id}
                        aria-pressed={backdrop === b.id}
                        onClick={() => setBackdrop(b.id)}
                      >
                        <i style={{ background: `linear-gradient(${b.skyTop}, ${b.skyBottom})` }} />
                        {b.name}
                      </button>
                    ))}
                    <label className="ra-custom-bg">
                      <input
                        type="color"
                        value={customBg}
                        onChange={(e) => {
                          setCustomBg(e.target.value);
                          setBackdrop("custom");
                        }}
                      />
                      纯色背景
                    </label>
                    <input
                      ref={bgFileRef}
                      type="file"
                      hidden
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        handleCustomBackdropFile(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                    <button
                      aria-pressed={backdrop === "custom-image"}
                      onClick={() => bgFileRef.current.click()}
                    >
                      <RiImageAddLine />
                      上传实景底图
                    </button>
                  </div>
                  <label className="ra-field">
                    <span>
                      <RiSparkling2Line /> 氛围粒子（同步导出至 TSX / MP4）
                    </span>
                    <select value={atmosphere} onChange={(e) => setAtmosphere(e.target.value)}>
                      {ATMOSPHERE_TYPES.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {worksOpen && (
        <div
          className="ms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="我的写实动物作品库"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWorksOpen(false);
          }}
        >
          <div className="ms-modal" style={{ maxWidth: 760 }}>
            <header className="ms-modal-head">
              <div className="ms-modal-title">
                <RiFolderOpenLine />
                <div>
                  <strong>我的写实动物作品库</strong>
                  <small>完整保留每个部位的手绘笔触、贴图配置、调色光影与动效参数</small>
                </div>
              </div>
              <button className="ms-icon" onClick={() => setWorksOpen(false)}>
                ×
              </button>
            </header>
            <div className="ms-modal-body">
              {!savedWorks.length ? (
                <p style={{ color: "#9da4aa" }}>暂无保存作品，点击顶部「保存」即可保留当前手绘与动效工程。</p>
              ) : (
                <div className="ra-works-grid">
                  {savedWorks.map((w) => (
                    <article className="ra-work-card" key={w.id}>
                      <img src={w.thumb} alt={w.title} />
                      <div>
                        <strong>{w.title}</strong>
                        <small>{w.parts.length} 个部位 · {w.savedAt}</small>
                      </div>
                      <div className="ra-work-actions">
                        <button className="ra-primary-btn" onClick={() => loadSavedWork(w)}>
                          载入编辑
                        </button>
                        <button
                          onClick={() => {
                            const next = savedWorks.filter((item) => item.id !== w.id);
                            localStorage.setItem(WORKS_STORAGE, JSON.stringify(next));
                            setSavedWorks(next);
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <CutoutModal
        open={cutoutOpen}
        currentPartName={selectedPart?.id}
        onClose={() => setCutoutOpen(false)}
        onApplyPart={handleCutoutApply}
      />
    </main>
  );
}
