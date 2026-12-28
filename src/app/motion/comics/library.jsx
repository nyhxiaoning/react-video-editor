import { PetIcon } from "./pet-editor";
import { removeItem } from "./composition.mjs";
import { Workshop } from "./workshop";
import { puppetThumb } from "./puppet-art.mjs";
import { useState, useEffect, useRef } from "react";
import { person, portraitPreview, photoData, importImage, storeImage } from "./characters.mjs";
import PortraitPanel from "../portrait-panel";
import { moods } from "../animals/stickers.mjs";

function Thumbnail({ c }) {
  const [src, set] = useState("");
  useEffect(() => {
    let stop = false;
    if (c.photo)
      photoData(c.photo)
        .then((url) => {
          if (!stop) set(url);
        })
        .catch(() => set(""));
    else if (c.rig)
      puppetThumb(c)
        .then((url) => {
          if (!stop) set(url);
        })
        .catch(() => {
          if (!stop) set("");
        });
    else if (c.cut) set(portraitPreview(c));
    return () => {
      stop = true;
    };
  }, [c.rig, c.photo, c.hair, c.skin, c.cut, c.mood]);
  if (!c.photo && !c.cut)
    return <PetIcon i={c.animal} headSwap={c.headSwap} mood={c.mood} breed={c.breed} fur={c.fur} />;
  return src ? <img src={src} alt={c.name} /> : null;
}
export function Library({ addActor, state, page, edit, choose, selected, picked, fail }) {
  const [workshop, openWorkshop] = useState(false);
  const [form, set] = useState(person),
    [busy, wait] = useState(false);
  const creator = useRef(null),
    [creating, show] = useState(false);
  const dialog = useRef(null),
    input = useRef(null);
  const slot = selected;
  const change = (field, v) => set((c) => ({ ...c, [field]: v }));
  function apply(c, save = false) {
    edit((p, e, b, d) => {
      if (save) (d.library ??= []).push(c);
      p.hidden = p.hidden?.filter((k) => k !== "actor" + slot);
      p.cast[slot] = {
        ...structuredClone(c),
        enabled: true,
        castId: p.cast[slot].castId,
        layout: p.cast[slot].layout,
      };
    });
    choose("actor" + slot);
  }
  async function save() {
    wait(true);
    try {
      const c = form.photo ? { ...form, photo: await storeImage(form.photo) } : form;
      apply(c, true);
      dialog.current.close();
    } catch {
      dialog.current.close();
      fail("角色保存失败，请检查浏览器本地存储空间后重试。");
    } finally {
      wait(false);
    }
  }
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    wait(true);
    try {
      const photo = await importImage(file);
      set({
        ...person,
        cut: undefined,
        photo,
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 12) || "照片角色",
      });
      dialog.current.showModal();
    } catch {
      fail("照片创建失败，请选择有效的 PNG、JPG 或 WebP 图片。");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="comic-library">
      <button
        className="wide"
        onClick={() => {
          choose("actor" + slot);
          openWorkshop(true);
        }}
      >
        角色工坊
      </button>
      {page.props?.length > 0 && (
        <>
          <h3>本格物件</h3>
          <div className="puppet-tools">
            {page.props.map((item, i) => (
              <button
                key={i}
                aria-pressed={picked === "prop" + i}
                onClick={() => choose("prop" + i)}
              >
                {item.name}
              </button>
            ))}
          </div>
          {picked.startsWith("prop") && page.props[+picked.slice(4)] && (
            <button
              className="wide"
              onClick={() => {
                edit((p) => removeItem(p, "prop", +picked.slice(4)));
                choose("");
              }}
            >
              移除所选物件
            </button>
          )}
        </>
      )}
      {workshop && (
        <Workshop
          actor={page.cast[slot]}
          choose={choose}
          page={page}
          state={state}
          edit={edit}
          apply={apply}
          addActor={addActor}
          close={() => openWorkshop(false)}
        />
      )}
      <button
        className="wide"
        onClick={() => {
          show(true);
          creator.current.showModal();
        }}
      >
        ✦ AI 漫画大头小人
      </button>
      <dialog ref={creator} className="portrait-dialog" onClose={() => show(false)}>
        <h3>
          漫画大头小人<button onClick={() => creator.current.close()}>关闭</button>
        </h3>
        {creating && (
          <PortraitPanel
            action="收藏并新增出场"
            apply={async (data, name, rig) => {
              const photo = await storeImage(data);
              const parts =
                rig &&
                (await Promise.all(
                  rig.layers.map(async ({ bitmap, ...layer }) => ({
                    ...layer,
                    photo: await storeImage(bitmap),
                  })),
                ));
              addActor(
                { ...person, cut: undefined, photo, name, parts, acting: rig?.acting },
                true,
              );
              creator.current.close();
            }}
          />
        )}
      </dialog>
      <h3>
        我的角色库 <small>{state.library?.length ?? 0} 位</small>
      </h3>
      <div className="choices">
        {page.cast.map((c, i) => (
          <button key={i} aria-pressed={slot === i} onClick={() => choose("actor" + i)}>
            {i > 1 ? "角色 " + (i + 1) : i ? "右侧角色" : "左侧角色"}
          </button>
        ))}
      </div>
      <div className="choices">
        <button
          disabled={busy}
          onClick={() => {
            set(person);
            dialog.current.showModal();
          }}
        >
          ＋ 自定义人物
        </button>
        <button disabled={busy} onClick={() => input.current.click()}>
          {busy ? "读取中…" : "↑ 上传照片"}
        </button>
      </div>
      <input
        ref={input}
        aria-label="上传角色图片"
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={upload}
      />
      <div className="comic-gallery">
        {state.library?.map((c, i) => (
          <div key={i}>
            <button title={"应用到角色 " + (slot + 1)} onClick={() => apply(c)}>
              <Thumbnail c={c} />
              <span>{c.name}</span>
            </button>
            <button
              className="gallery-add"
              title={"新增出场 · " + c.name}
              onClick={() => addActor(c)}
            >
              ＋
            </button>
            <button
              aria-label={"移出角色库 " + c.name}
              title="移出角色库，保留已用分镜"
              onClick={() => edit((p, e, b, d) => d.library.splice(i, 1))}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <p>点头像替换当前角色，点 ＋ 新增出场。照片保留原背景，推荐透明 PNG。</p>
      <dialog
        ref={dialog}
        className="script person-editor"
        aria-label="创建角色"
        onCancel={(e) => busy && e.preventDefault()}
        onClose={() => set(person)}
      >
        <h3>{form.photo ? "照片角色" : "自定义人物"}</h3>
        {form.photo ? <img src={form.photo} alt={form.name} /> : <Thumbnail c={form} />}
        <label>
          角色名称
          <input
            maxLength={12}
            value={form.name}
            onChange={(e) => change("name", e.target.value)}
          />
        </label>
        {!form.photo && (
          <>
            <label>
              发型
              <select value={form.cut} onChange={(e) => change("cut", e.target.value)}>
                {["短发", "长发", "双髻"].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <div className="row">
              {[
                ["skin", "肤色"],
                ["hair", "发色"],
                ["shirt", "衣服"],
              ].map(([k, n]) => (
                <label key={k}>
                  {n}
                  <input type="color" value={form[k]} onChange={(e) => change(k, e.target.value)} />
                </label>
              ))}
            </div>
            <label>
              表情
              <select value={form.mood} onChange={(e) => change("mood", +e.target.value)}>
                {moods.map(([name], i) => (
                  <option value={i} key={name}>
                    {i > 1 ? "角色 " + (i + 1) : i ? "右侧角色" : "左侧角色"}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="row">
          <button disabled={busy} onClick={() => dialog.current.close()}>
            取消
          </button>
          <button className="accent" disabled={busy || !form.name.trim()} onClick={save}>
            保存并使用
          </button>
        </div>
      </dialog>
    </div>
  );
}
