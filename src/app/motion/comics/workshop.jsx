import { HeadTools } from "./head-tools";
import { PetIcon, PetEditor } from "./pet-editor";
import { ObjectEditor } from "./object-editor";
import { peopleTypes, human, pet, petName, builds, wardrobes, dress } from "./roles.mjs";
import { useEffect, useRef, useState } from "react";
import { person } from "./characters.mjs";
import { duration } from "./story.mjs";
import {
  newRig,
  mirror,
  names,
  dragJoint,
  skeleton,
  sampleClip,
  presets,
  rest,
} from "./skeleton.mjs";
import { BindingEditor } from "./binding-editor";
import { paintPuppet, loadSkins } from "./puppet-art.mjs";
import "./workshop.css";

const parts = {
  face: ["脸型", "圆脸", "方脸", "鹅蛋脸", "宽脸", "心形脸"],
  cut: ["发型", "短发", "长发", "双髻", "寸头", "卷发", "齐刘海", "丸子头"],
  eye: ["眼睛", "圆眼", "豆豆眼", "弯眼"],
  accessory: ["配饰", "无", "眼镜", "发夹"],
  coat: ["上衣", "卫衣", "衬衫", "条纹衫", "西装", "棒球服", "针织衫"],
  pants: ["下装", "长裤", "短裤"],
  hand: ["手型", "手掌", "握拳"],
  shoe: ["鞋型", "球鞋", "短靴"],
};
const colors = { skin: "肤色", hair: "发色", shirt: "上衣色", trousers: "裤色", shoes: "鞋色" };
const proportions = { headSize: "头部", width: "肩宽", arm: "臂长", leg: "腿长" };
function draft(actor) {
  const c = { ...person, rig: newRig() };
  if (actor?.cut)
    for (const key of ["name", "skin", "hair", "shirt", "cut", "mood", "rig", "headSwap"])
      if (actor[key] != null) c[key] = structuredClone(actor[key]);
  return c;
}
function Preview({ c, frame, playing, ms, stop }) {
  const ref = useRef(null);
  const [art, loaded] = useState(null);
  useEffect(() => {
    let live = true;
    loadSkins(c)
      .then((m) => {
        if (live) loaded(m);
      })
      .catch(() => {
        if (live) loaded(null);
      });
    return () => {
      live = false;
    };
  }, [c.rig.body.skins, c.headSwap?.photo]);
  useEffect(() => {
    const canvas = ref.current;
    if (!playing) {
      paintPuppet(canvas, c, frame, art);
      return;
    }
    let id;
    const start = performance.now();
    function draw(now) {
      const t = Math.max(0, now - start) / ms;
      if (t >= 1 && !c.rig.clip.loop) {
        stop();
        return;
      }
      paintPuppet(canvas, c, sampleClip(c.rig.clip, t % 1), art);
      id = requestAnimationFrame(draw);
    }
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [c, frame, ms, playing, stop, art]);
  const size = ms ? 1024 : 144;
  return <canvas width={size} height={size} ref={ref} />;
}

export function Workshop({ actor, page, state, edit, apply, addActor, close, choose }) {
  const ref = useRef(null),
    stage = useRef(null),
    drag = useRef(null);
  const [mode, modeTo] = useState(!actor.cut && !actor.photo ? "pet" : "human");
  const [animal, setAnimal] = useState(() =>
    pet(actor.animal, !actor.cut && !actor.photo ? actor : null),
  );
  const [c, set] = useState(() => draft(actor)),
    [index, select] = useState(0),
    [playing, play] = useState(false),
    [guides, guide] = useState(true),
    [assets, view] = useState(false),
    [notice, message] = useState("");
  const { body, clip } = c.rig,
    frames = clip.frames,
    frame = frames[index],
    ms = duration(page);
  const { handles, bones, chains } = skeleton(body, frame);
  const [binding, bind] = useState(false);
  const [past, record] = useState([]);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  function update(key, value) {
    play(false);
    message("");
    set(
      Object.hasOwn(body, key)
        ? { ...c, rig: { ...c.rig, body: { ...body, [key]: value } } }
        : { ...c, [key]: value },
    );
  }
  const kind = peopleTypes.includes(body.kind) ? body.kind : null;
  function changeBody(patch) {
    play(false);
    message("");
    set({ ...c, rig: { body: { ...body, ...patch }, clip } });
  }
  function remember() {
    record((list) => [...list.slice(-39), { clip, index }]);
  }
  function change(patch, i = index, save = true) {
    if (save) remember();
    play(false);
    select(i);
    message("");
    set({ ...c, rig: { body, clip: { ...clip, ...patch } } });
  }
  function pose(f, save = true) {
    change({ frames: frames.map((v, i) => (i === index ? f : v)) }, index, save);
  }
  function start(e, k) {
    if (e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      k,
      frame,
      x: e.clientX,
      y: e.clientY,
      p: handles[k],
      width: stage.current.clientWidth,
    };
  }
  function move(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      remember();
      d.moved = true;
    }
    pose(
      dragJoint(body, d.frame, d.k, [
        d.p[0] + ((e.clientX - d.x) * 512) / d.width,
        d.p[1] + ((e.clientY - d.y) * 512) / d.width,
      ]),
      false,
    );
  }
  function save(action) {
    const asset = structuredClone(action ? clip : c);
    asset.name = asset.name.trim() || (action ? "我的动作" : "我的人物");
    edit((p, e, b, d) => (d[action ? "actions" : "library"] ??= []).push(asset));
    message("已收藏 · " + asset.name);
    view(true);
  }
  function useCharacter(source) {
    const next = draft(source);
    next.rig.clip = clip;
    set(next);
    play(false);
    message("已换装，保留当前动作");
  }
  function result() {
    return structuredClone({ ...c, name: c.name.trim() || "我的人物" });
  }
  const drafts = useRef(new Map());
  const pets = useRef(new Map());
  function pickPet(i) {
    play(false);
    pets.current.set(animal.animal, animal);
    setAnimal(pets.current.get(i) ?? pet(i));
    modeTo("pet");
  }
  function pickHuman(kind) {
    play(false);
    view(false);
    modeTo("human");
    if (body.kind === kind) return;
    drafts.current.set(body.kind ?? "原角色", c);
    const next = drafts.current.get(kind) ?? human(kind, c);
    set({ ...next, rig: { ...next.rig, clip } });
    message("");
  }
  const people = (state.library ?? [])
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => item.rig);
  return (
    <dialog ref={ref} className="puppet" aria-label="角色工坊" onCancel={close}>
      <div className="puppet-top">
        <strong>角色工坊</strong>
        <div className="role-types">
          {peopleTypes.map((kind) => (
            <button
              key={kind}
              aria-pressed={mode === "human" && body.kind === kind}
              onClick={() => pickHuman(kind)}
            >
              <RoleIcon kind={kind} />
              {kind}
            </button>
          ))}
          {[0, 1].map((i) => (
            <button
              key={i}
              aria-pressed={mode === "pet" && animal.animal === i}
              onClick={() => pickPet(i)}
            >
              <PetIcon i={i} />
              {petName(i)}
            </button>
          ))}
        </div>
        <button
          aria-pressed={mode === "objects"}
          onClick={() => {
            play(false);
            modeTo("objects");
          }}
        >
          场景物件
        </button>
        <button onClick={close}>取消</button>
      </div>
      {mode === "objects" ? (
        <ObjectEditor {...{ edit, choose, close }} />
      ) : mode === "pet" ? (
        <PetEditor
          value={animal}
          set={setAnimal}
          pick={pickPet}
          {...{ ms, state, edit, apply, addActor, close }}
        />
      ) : (
        <>
          <div className="puppet-grid">
            <div className="puppet-pane">
              <div className="puppet-tools">
                <button aria-pressed={!assets} onClick={() => view(false)}>
                  自由组合
                </button>
                <button aria-pressed={assets} onClick={() => view(true)}>
                  人物资产库
                </button>
              </div>
              {assets ? (
                <>
                  <h4>人物 · {people.length}</h4>
                  <p>点选人物只替换外观。完整人物可在角色面板复用。</p>
                  {people.map(({ item, i }) => (
                    <div className="puppet-asset" key={i}>
                      <button onClick={() => useCharacter(item)}>
                        <Preview c={item} frame={item.rig.clip.frames[0]} />
                        {item.name}
                      </button>
                      <button
                        aria-label={"删除人物" + item.name}
                        onClick={() => edit((p, e, b, d) => d.library.splice(i, 1))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <h4>动作 · {state.actions?.length ?? 0}</h4>
                  <p>点选动作替换全部姿势帧，保留外观。</p>
                  {state.actions?.map((a, i) => (
                    <div className="puppet-asset" key={i}>
                      <button onClick={() => change(structuredClone(a), 0)}>
                        {a.name} · {a.frames.length} 帧
                      </button>
                      <button
                        aria-label={"删除动作" + a.name}
                        onClick={() => edit((p, e, b, d) => d.actions.splice(i, 1))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <p>收藏仅保存在当前浏览器。</p>
                </>
              ) : (
                <>
                  <HeadTools
                    head={c.headSwap}
                    change={(v) => update("headSwap", v)}
                    {...{ state, edit }}
                  />
                  {kind && (
                    <>
                      <h4>{kind}造型</h4>
                      <div className="look-grid">
                        {Object.keys(wardrobes[kind]).map((style, i) => (
                          <button
                            key={style}
                            aria-pressed={body.style ? body.style === style : i === 0}
                            onClick={() => {
                              play(false);
                              set(dress(kind, style, c));
                              message("已套用" + style + "，保留姓名、动作和绑定");
                            }}
                          >
                            <Preview c={dress(kind, style)} frame={rest} />
                            {style}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <label>
                    角色名
                    <input
                      maxLength={12}
                      value={c.name}
                      onChange={(e) => update("name", e.target.value)}
                    />
                  </label>
                  {actor.cut && drafts.current.has("原角色") && body.kind && (
                    <button className="bind-entry" onClick={() => pickHuman("原角色")}>
                      返回原人物
                    </button>
                  )}
                  <button
                    className="bind-entry"
                    onClick={() => {
                      play(false);
                      bind(true);
                    }}
                  >
                    上传素材 · 绑定骨骼 {Object.keys(body.skins ?? {}).length}/14
                  </button>
                  {binding && (
                    <BindingEditor
                      ms={ms}
                      c={c}
                      source={actor?.photo}
                      close={() => bind(false)}
                      commit={(next) => {
                        set({
                          ...c,
                          headSwap:
                            JSON.stringify(body.skins?.head) === JSON.stringify(next.skins?.head)
                              ? c.headSwap
                              : undefined,
                          rig: { body: next, clip },
                        });
                        bind(false);
                        message("已更新骨骼与部件");
                      }}
                    />
                  )}
                  {Object.keys(body.skins ?? {}).length > 0 && (
                    <p>已绑定的部件优先显示照片，可在绑定窗口恢复默认部件。</p>
                  )}
                  <div className="puppet-parts">
                    <label>
                      体型
                      <select
                        aria-label="体型"
                        value={
                          Object.keys(builds).find((n) =>
                            Object.entries(builds[n]).every(([k, v]) => body[k] === v),
                          ) ?? ""
                        }
                        onChange={(e) => changeBody(builds[e.target.value])}
                      >
                        <option value="" disabled>
                          自定义
                        </option>
                        {Object.keys(builds).map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      胡须
                      <select
                        aria-label="胡须"
                        value={(body.beard ?? body.kind === "老人") ? "短须" : "无"}
                        onChange={(e) => changeBody({ beard: e.target.value === "短须" })}
                      >
                        <option>无</option>
                        <option>短须</option>
                      </select>
                    </label>
                    {Object.entries(parts).map(([k, [title, ...options]]) => (
                      <label key={k}>
                        {title}
                        <select
                          aria-label={title}
                          value={body[k] ?? c[k]}
                          onChange={(e) => update(k, e.target.value)}
                        >
                          {options.map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <h4>配色</h4>
                  <div className="puppet-colors">
                    {Object.entries(colors).map(([k, title]) => (
                      <label key={k}>
                        <input
                          type="color"
                          value={body[k] ?? c[k]}
                          onChange={(e) => update(k, e.target.value)}
                        />
                        {title}
                      </label>
                    ))}
                  </div>
                  <h4>身形比例</h4>
                  {Object.entries(proportions).map(([k, title]) => (
                    <label key={k} className="puppet-range">
                      {title}
                      <input
                        type="range"
                        min={75}
                        max={120}
                        value={body[k]}
                        onChange={(e) => update(k, +e.target.value)}
                      />
                      {body[k]}%
                    </label>
                  ))}
                </>
              )}
            </div>
            <div className="puppet-center">
              <div className="puppet-tools">
                <button className="accent" onClick={() => play(!playing)}>
                  {playing ? "停止预览" : "播放动作"}
                </button>
                <button aria-pressed={guides} onClick={() => guide(!guides)}>
                  显示关节
                </button>
                <span>{(ms / 1000).toFixed(2)} 秒 / 格</span>
              </div>
              <div ref={stage} className="puppet-stage">
                <Preview
                  c={c}
                  frame={frame}
                  playing={playing}
                  ms={ms}
                  stop={() => {
                    select(frames.length - 1);
                    play(false);
                  }}
                />
                {guides && !playing && (
                  <>
                    <svg viewBox="0 0 512 512">
                      {Object.entries(handles).map(([key, p]) => {
                        const from = chains[key]
                          ? bones[key].p
                          : key === "head"
                            ? handles.body
                            : handles.root;
                        return <line key={key} x1={from[0]} y1={from[1]} x2={p[0]} y2={p[1]} />;
                      })}
                    </svg>
                    {Object.entries(handles).map(([key, [x, y]]) => (
                      <button
                        key={key}
                        title={names[key]}
                        aria-label={names[key]}
                        data-joint={key}
                        style={{
                          left: Math.max(1, Math.min(99, x / 5.12)) + "%",
                          top: Math.max(1, Math.min(99, y / 5.12)) + "%",
                        }}
                        onPointerDown={(e) => start(e, key)}
                        onPointerMove={move}
                        onLostPointerCapture={(e) => {
                          if (drag.current?.id === e.pointerId) drag.current = null;
                        }}
                      />
                    ))}
                  </>
                )}
              </div>
              <p>拖手腕或脚踝弯曲四肢，拖腰部移动全身。拖肩颈和头部调整倾斜。</p>
            </div>
            <div className="puppet-pane">
              <label>
                动作名
                <input
                  maxLength={16}
                  value={clip.name}
                  onChange={(e) => change({ name: e.target.value }, index, false)}
                />
              </label>
              <h4>动作预设</h4>
              <div className="puppet-tools">
                {Object.entries(presets).map(([name, list]) => (
                  <button
                    key={name}
                    onClick={() => change({ name, frames: structuredClone(list), loop: true }, 0)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <h4>
                姿势帧 · {index + 1} / {frames.length}
              </h4>
              <div className="puppet-frames">
                {frames.map((f, i) => (
                  <button
                    key={i}
                    aria-label={"第" + (i + 1) + "帧"}
                    aria-pressed={i === index}
                    onClick={() => {
                      play(false);
                      select(i);
                    }}
                  >
                    <Preview c={c} frame={f} />
                    {i + 1}
                  </button>
                ))}
              </div>
              <div className="puppet-tools">
                <button
                  disabled={frames.length >= 16}
                  onClick={() =>
                    change({ frames: frames.toSpliced(index + 1, 0, { ...frame }) }, index + 1)
                  }
                >
                  ＋ 复制帧
                </button>
                <button
                  disabled={frames.length === 1}
                  onClick={() =>
                    change({ frames: frames.filter((_, i) => i !== index) }, Math.max(0, index - 1))
                  }
                >
                  删帧
                </button>
                <button onClick={() => pose(mirror(frame))}>镜像</button>
                <button onClick={() => pose({ ...rest })}>重置帧</button>
                <button
                  disabled={!past.length}
                  onClick={() => {
                    const prev = past.at(-1);
                    record(past.slice(0, -1));
                    change(prev.clip, prev.index, false);
                  }}
                >
                  撤销动作
                </button>
              </div>
              <h4>播放方式</h4>
              <div className="puppet-tools">
                {[true, false].map((loop) => (
                  <button
                    key={String(loop)}
                    aria-pressed={clip.loop === loop}
                    onClick={() => change({ loop })}
                  >
                    {loop ? "首尾循环" : "停在末帧"}
                  </button>
                ))}
              </div>
              <p>每格播放一遍，姿势帧均分分镜时长。最多 16 帧。</p>
            </div>
          </div>
          <div className="puppet-bottom">
            <button onClick={() => save(false)}>收藏人物</button>
            <button onClick={() => save(true)}>收藏动作</button>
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
      )}
    </dialog>
  );
}

function RoleIcon({ kind }) {
  const [model] = useState(() => human(kind));
  return <Preview c={model} frame={rest} />;
}
