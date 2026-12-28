import { HeadTools } from "./head-tools";
import { petOptions, petPhoto } from "./heads.mjs";
import { skinImage } from "./puppet-art.mjs";
import { breeds, breedOf, furOf, furColors } from "../animals/breeds.mjs";
import { useEffect, useRef, useState } from "react";
import { animals, moods, defaults, paint } from "../animals/stickers.mjs";
import { prepare } from "../animals/animation.mjs";
import { pet, petName } from "./roles.mjs";
import { poses } from "./composition.mjs";

export function PetIcon({ i, mood = 0, breed, fur, headSwap }) {
  const ref = useRef(null);
  useEffect(() => {
    const g = ref.current.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 120, 120);
    g.setTransform(0.27, 0, 0, 0.27, -9, 0);
    let live = true;
    function draw(img) {
      if (!live) return;
      for (const k of ["body", "face", "eyes"])
        paint(g, k, animals[i], mood, img, { breed, fur, ...petOptions(headSwap) });
    }
    if (headSwap)
      skinImage(headSwap.photo)
        .then(draw)
        .catch(() => {});
    else draw(null);
    return () => {
      live = false;
    };
  }, [i, mood, breed, fur, headSwap]);
  return <canvas ref={ref} width={120} height={120} />;
}
export function PetEditor({ value, set, pick, ms, state, edit, apply, addActor, close }) {
  const canvas = useRef(null);
  const [playing, play] = useState(true),
    [notice, say] = useState("");
  const [angle, x, y] = poses[value.pose] ?? poses.自然;
  useEffect(() => {
    let done = false,
      id;
    petPhoto(value.headSwap)
      .then((opts) =>
        prepare({ ...defaults, ...value, ...opts, bg: "#242c30", duration: ms, caption: "" }),
      )
      .then((model) => {
        if (done) return;
        const start = performance.now();
        function draw(t) {
          model.draw(canvas.current, playing ? (t - start) % ms : 0);
          if (playing) id = requestAnimationFrame(draw);
        }
        draw(start);
      })
      .catch(() => {
        if (!done) say("头像读取失败，请恢复原头或重新上传");
      });
    return () => {
      done = true;
      cancelAnimationFrame(id);
    };
  }, [value, ms, playing]);
  const change = (patch) => {
    set({ ...value, ...patch });
    say("");
  };
  const choices = breeds[value.animal],
    breed = breedOf(value.animal, value.breed),
    fur = furOf(value.animal, breed, value.fur);
  const result = () => ({ ...value, name: value.name.trim() || petName(value.animal) });
  return (
    <>
      <div className="puppet-grid">
        <div className="puppet-pane">
          <label>
            角色名
            <input
              maxLength={12}
              value={value.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <HeadTools
            head={value.headSwap}
            change={(headSwap) => change({ headSwap })}
            {...{ state, edit }}
          />
          {choices && (
            <>
              <h4>品种</h4>
              <div className="pet-grid">
                {Object.keys(choices).map((b) => (
                  <button key={b} aria-pressed={breed === b} onClick={() => change({ breed: b })}>
                    <PetIcon i={value.animal} breed={b} mood={2} />
                    {b}
                  </button>
                ))}
              </div>
              <h4>毛色</h4>
              <div className="fur-row">
                {Object.entries(furColors).map(([name, v]) => (
                  <button
                    key={v}
                    title={name}
                    aria-label={name}
                    aria-pressed={fur === v}
                    style={{ backgroundColor: v }}
                    onClick={() => change({ fur: v })}
                  />
                ))}
              </div>
              <label className="fur-custom">
                自选毛色
                <input type="color" value={fur} onChange={(e) => change({ fur: e.target.value })} />
                <button onClick={() => change({ fur: undefined })}>品种原色</button>
              </label>
            </>
          )}
          <details open={!choices}>
            <summary>更多动物</summary>
            <div className="pet-grid">
              {animals.map(
                (a, i) =>
                  i >= 2 && (
                    <button
                      key={a[0]}
                      aria-pressed={value.animal === i}
                      onClick={() => {
                        pick(i);
                        say("");
                      }}
                    >
                      <PetIcon i={i} />
                      {petName(i)}
                    </button>
                  ),
              )}
            </div>
          </details>
        </div>
        <div className="puppet-center">
          <div className="puppet-tools">
            <button className="accent" onClick={() => play(!playing)}>
              {playing ? "暂停预览" : "播放预览"}
            </button>
            <span>{(ms / 1000).toFixed(2)} 秒 / 格</span>
          </div>
          <div className="puppet-stage pet-preview">
            <canvas
              ref={canvas}
              width="768"
              height="768"
              style={{
                transform:
                  "translate(" + x / 5.12 + "%," + y / 5.12 + "%) rotate(" + angle + "deg)",
              }}
            />
          </div>
          <p>动物可参与对白。加入分镜后，还可以在角色面板设置动作积木。</p>
        </div>
        <div className="puppet-pane">
          <h4>表情</h4>
          <div className="puppet-tools">
            {moods.map(([m], i) => (
              <button
                key={m}
                aria-pressed={value.mood === i}
                onClick={() => change({ mood: i, motion: "" })}
              >
                {m}
              </button>
            ))}
          </div>
          <label>
            表情力度 · {value.power}%
            <input
              type="range"
              min="0"
              max="150"
              value={value.power}
              onChange={(e) => change({ power: +e.target.value })}
            />
          </label>
          <h4>姿势</h4>
          <div className="puppet-tools">
            {Object.keys(poses).map((p) => (
              <button key={p} aria-pressed={value.pose === p} onClick={() => change({ pose: p })}>
                {p}
              </button>
            ))}
          </div>
          <h4>收藏的动物</h4>
          <div className="pet-grid">
            {state.library?.map(
              (a, i) =>
                !a.cut &&
                !a.photo && (
                  <button
                    key={i}
                    onClick={() => {
                      set(pet(a.animal, a));
                      say("");
                    }}
                  >
                    <PetIcon
                      i={a.animal}
                      headSwap={a.headSwap}
                      mood={a.mood}
                      breed={a.breed}
                      fur={a.fur}
                    />
                    {a.name}
                  </button>
                ),
            )}
          </div>
        </div>
      </div>
      <div className="puppet-bottom">
        <button
          onClick={() => {
            edit((p, e, b, d) => (d.library ??= []).push(result()));
            say("已收藏 · " + result().name);
          }}
        >
          收藏角色
        </button>
        <span role="status">{notice}</span>
        <button
          onClick={() => {
            addActor(result());
            close();
          }}
        >
          新增出场
        </button>
        <button
          className="accent"
          onClick={() => {
            apply(result());
            close();
          }}
        >
          应用到当前角色
        </button>
      </div>
    </>
  );
}
