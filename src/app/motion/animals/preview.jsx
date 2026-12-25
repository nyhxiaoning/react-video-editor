"use client";
import { useEffect, useRef, useState } from "react";
import { RiPauseFill, RiPlayFill } from "@remixicon/react";
import { animals, paint } from "./stickers.mjs";
import { prepare } from "./animation.mjs";

export const storage = "motion-animals-v1";
export function Face({ animal, mood = 2 }) {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current.getContext("2d");
    ctx.setTransform(0.4, 0, 0, 0.4, -22, -7);
    ctx.clearRect(0, 0, 512, 512);
    for (const key of ["face", "eyes"]) paint(ctx, key, animals[animal], mood);
  }, [animal, mood]);
  return <canvas width="160" height="160" ref={ref} />;
}

export function Player({ settings, small = false }) {
  const canvas = useRef(),
    seek = useRef(),
    time = useRef(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    let frame,
      dead = false,
      observer;
    prepare(settings).then(({ draw }) => {
      if (dead) return;
      let prev = performance.now();
      function tick(now) {
        if (playing) time.current = (time.current + Math.min(100, now - prev)) % settings.duration;
        prev = now;
        draw(canvas.current, time.current);
        if (seek.current) seek.current.value = time.current;
        frame = requestAnimationFrame(tick);
      }
      if (small) {
        observer = new IntersectionObserver(([entry]) => {
          cancelAnimationFrame(frame);
          if (entry.isIntersecting && !dead) frame = requestAnimationFrame(tick);
        });
        observer.observe(canvas.current);
      } else frame = requestAnimationFrame(tick);
    });
    return () => {
      dead = true;
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [settings, playing]);
  return (
    <>
      <canvas
        className="aw-preview"
        ref={canvas}
        width={small ? 240 : 512}
        height={small ? 240 : 512}
        aria-label="动画预览"
      />
      {!small && (
        <div className="aw-player">
          <button aria-label={playing ? "暂停" : "播放"} onClick={() => setPlaying(!playing)}>
            {playing ? <RiPauseFill /> : <RiPlayFill />}
          </button>
          <input
            type="range"
            min="0"
            max={settings.duration}
            ref={seek}
            aria-label="预览位置"
            onChange={(e) => {
              setPlaying(false);
              time.current = +e.target.value;
            }}
          />
          <span>{(settings.duration / 1000).toFixed(1)} s</span>
        </div>
      )}
    </>
  );
}
