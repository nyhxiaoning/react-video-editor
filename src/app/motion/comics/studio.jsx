"use client";
import { StylePicker } from "./style-picker";
import { comicStyles } from "./comic-styles.mjs";
import { validHead } from "./heads.mjs";
import { breeds, validFur } from "../animals/breeds.mjs";
import { petName } from "./roles.mjs";
import { validObject } from "./objects.mjs";
import { validRig } from "./skeleton.mjs";
import { useState, useEffect, useRef, useEffectEvent } from "react";
import { copyObject, pasteObject, shortcut } from "./clipboard.mjs";
import { deletionFor } from "./delete-selection.mjs";
import {
  RiArrowLeftLine,
  RiArrowRightLine,
  RiPlayFill,
  RiPauseFill,
  RiBookOpenLine,
  RiAddLine,
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiDeleteBin6Line,
  RiFileCopyLine,
  RiScissorsLine,
  RiClipboardLine,
} from "@remixicon/react";
import { animals, moods } from "../animals/stickers.mjs";
import {
  actor,
  templates,
  palettes,
  motions,
  frames,
  duration,
  line,
  comicDocument,
} from "./story.mjs";

import {
  dialogueModes,
  dialogueKey,
  objectLine,
  multi,
  stack,
  groupKey,
  poses,
  removeItem,
  nextSpeaker,
  matchingActor,
} from "./composition.mjs";
import { PortraitActions } from "../portrait-actions";
import { feeling, feelings } from "../portrait-motion.mjs";
import {
  stripTimes,
  moveLine,
  blankPanel,
  fourPanels as fresh,
  printTime,
  sheetImage,
} from "./sheets.mjs";
import { SeriesMemory } from "./series-memory";
import { ComicWriter } from "./ai-comic";
import { places } from "./screenplay.mjs";
import { Library } from "./library";
import { Layers, Layout, layoutNames, writeLayout, PositionControls } from "./canvas-editor";
import { backupBook, restorePhotos } from "./characters.mjs";

const key = "motion.comics.v1";

const initial = {
  books: [
    { name: "猫柴日记", episodes: [fresh(templates[2]), fresh(templates[1])] },
    { name: "屋顶奇遇", episodes: [fresh(templates[0])] },
  ],
  book: 0,
  episode: 0,
  index: 0,
};
const sec = (n) => +(n / 1000).toFixed(2) + " s";
const swap = (a, i, j) => {
  [a[i], a[j]] = [a[j], a[i]];
};
function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Stage({ page, time, small = false, sheet = false, ...props }) {
  const canvas = useRef(null),
    [model, setModel] = useState(null),
    [error, fail] = useState("");
  const data = JSON.stringify(page);
  useEffect(() => {
    let cancelled = false;
    frames({ panels: [JSON.parse(data)] })
      .then((m) => {
        if (!cancelled) {
          setModel(m);
          fail("");
        }
      })
      .catch((e) => {
        if (!cancelled) fail(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [data]);
  useEffect(() => {
    if (small && model && canvas.current) model.draw(canvas.current, time);
  }, [model, time]);
  if (!small && !error) return <Layout {...props} page={page} time={time} model={model} />;
  return error ? (
    <span role="alert">{error}</span>
  ) : (
    <canvas ref={canvas} width={sheet ? 840 : 280} height={sheet ? 540 : 180} />
  );
}
function Icon({ name, children, ...props }) {
  return (
    <button title={name} aria-label={name} {...props}>
      {children}
    </button>
  );
}
export default function Comics() {
  const [state, set] = useState(initial),
    [ready, load] = useState(false),
    [error, fail] = useState(""),
    [tab, show] = useState("台词"),
    [template, choose] = useState(3);
  const [clipboard, setClipboard] = useState(null);
  const [notice, setNotice] = useState(null);
  function notify(text) {
    setNotice({ text });
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2000);
    return () => clearTimeout(timer);
  }, [notice]);
  const [writer, openWriter] = useState(null);
  const [grid, view] = useState(true);
  const [snap, setSnap] = useState(true);
  const [selected, select] = useState("");
  const [time, seek] = useState(0),
    [playing, play] = useState(false),
    [busy, wait] = useState(false);
  const dialogue = useRef(null),
    [script, write] = useState("");
  const undo = useRef([]),
    redo = useRef([]),
    file = useRef(null);
  const { books, book, episode, index } = state;
  const series = books[book],
    chapter = series.episodes[episode],
    pages = chapter.panels,
    page = pages[index];
  const first = Math.floor(index / 4) * 4;
  const countSheets = Math.ceil(pages.length / 4);
  const slot =
    selected.startsWith("actor") && page.cast[+selected.slice(5)]
      ? +selected.slice(5)
      : Math.max(
          0,
          page.cast.findIndex((c) => c.enabled),
        );
  const nameOf = (c, i) =>
    c.name?.trim() ||
    animals[c.animal][1] +
      (i > 1
        ? " " + (i + 1)
        : page.cast[0].animal === page.cast[1].animal
          ? i
            ? "乙"
            : "甲"
          : "");
  function appendScript() {
    const additions = script
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => {
        const match = s.match(/^([^：:]{1,20})[：:](.*)$/u);
        const index = match
          ? page.cast.findIndex((c, i) => c.enabled && nameOf(c, i) === match[1].trim())
          : -1;
        const narration = match?.[1] === "旁白";
        const text = (index >= 0 || narration ? match[2] : s).trim();
        return {
          ...line(text, index >= 0 ? index : page.cast.findIndex((c) => c.enabled)),
          style: narration ? "旁白" : "对白",
        };
      });
    if (!additions.length || additions.some((l) => !l.text || l.text.length > 100)) return;
    const replace = page.lines.length === 1 && !page.lines[0].text.trim();
    edit((p) => {
      p.lines = replace ? additions : [...p.lines, ...additions];
    });
    select("");
    seek(
      page.dialogueMode === "accumulate"
        ? (replace ? 0 : duration(page)) + additions.slice(0, -1).reduce((n, l) => n + l.ms, 0)
        : replace
          ? 0
          : duration(page),
    );
    write("");
    dialogue.current.close();
  }
  const starts = [];
  let total = 0;
  for (const p of pages) {
    starts.push(total);
    total += duration(p);
  }
  const local = Math.min(time, duration(page) - 1);
  const at = starts[index] + local;
  const current = page.lines.findIndex(
    (_, i) => page.lines.slice(0, i + 1).reduce((v, l) => v + l.ms, 0) > local,
  );
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) set(JSON.parse(saved));
    } catch {
      fail("无法读取本地草稿");
    }
    load(true);
  }, []);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        fail("浏览器存储空间不足，请下载故事备份");
      }
  }, [ready, state]);
  function edit(fn) {
    play(false);
    const d = structuredClone(state),
      book = d.books[d.book],
      e = book.episodes[d.episode];
    fn(e.panels[d.index], e, book, d);
    undo.current = [...undo.current.slice(-79), { state, time: local, selected }];
    redo.current = [];
    fail("");
    set(d);
  }
  function travel(from, to) {
    if (!from.current.length) return;
    play(false);
    to.current.push({ state, time: local, selected });
    const previous = from.current.pop();
    seek(previous.time);
    select(previous.selected);
    fail("");
    setNotice(null);
    set(previous.state);
  }
  function navigate(values) {
    select("");
    play(false);
    seek(0);
    set({ ...state, index: 0, ...values });
  }
  function position(t) {
    const i = Math.max(
      0,
      starts.findLastIndex((n) => n <= t),
    );
    if (i !== index) {
      select("");
      set((s) => ({ ...s, index: i }));
    }
    seek(t - starts[i]);
  }
  useEffect(() => {
    if (!playing) return;
    let frame;
    const begin = performance.now() - at;
    function tick(now) {
      const t = Math.max(0, now - begin);
      if (t >= total) {
        position(total - 1);
        play(false);
        return;
      }
      position(t);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, index]);
  function toggle() {
    select("");
    if (!playing && at >= total - 2) position(0);
    play(!playing);
  }
  function newStory(asBook) {
    const story = fresh(templates[template]);
    view(true);
    select("");
    show("台词");
    edit((p, e, b, d) => {
      if (asBook) {
        d.book = d.books.push({ name: "新系列 " + (d.books.length + 1), episodes: [story] }) - 1;
        d.episode = 0;
      } else d.episode = b.episodes.push(story) - 1;
      d.index = 0;
    });
    seek(0);
  }
  function addPage(copy, append = false) {
    edit((p, e, b, d) => {
      const next = copy ? structuredClone(p) : blankPanel(append ? e.panels.at(-1) : p);
      d.index = append ? e.panels.length : d.index + 1;
      e.panels.splice(d.index, 0, next);
    });
    select("");
    seek(0);
  }
  function moveEpisode(step) {
    edit((p, e, b, d) => {
      swap(b.episodes, d.episode, d.episode + step);
      d.episode += step;
    });
  }
  function acceptStory(story, sequel, line) {
    if (writer === "single") {
      edit((p, e) => {
        e.panels[index] = {
          ...story.panels[0],
          comicStyle: p.comicStyle,
          dialogueMode: p.dialogueMode,
        };
      });
      openWriter(null);
      select("");
      focusLine(line);
      return;
    }
    edit((p, e, b, d) => {
      if (sequel)
        for (const next of story.panels) {
          next.comicStyle = e.panels.at(-1).comicStyle;
          next.dialogueMode = e.panels.at(-1).dialogueMode;
        }
      d.episode = sequel ? d.episode + 1 : b.episodes.length;
      b.episodes.splice(d.episode, 0, story);
      d.index = 0;
    });
    openWriter(null);
    select("");
    seek(0);
    view(true);
    show("台词");
  }
  function continueSeries() {
    edit((p, e, b, d) => {
      const last = e.panels.at(-1);
      const next = {
        title: "未命名续篇",
        panels: Array.from({ length: 4 }, () => blankPanel(last)),
      };
      b.episodes.splice(episode + 1, 0, next);
      d.episode++;
      d.index = 0;
    });
    select("");
    seek(0);
    view(true);
    show("台词");
  }
  function move(step) {
    edit((p, e, b, d) => {
      swap(e.panels, index, index + step);
      d.index += step;
    });
  }
  function openStudio(single) {
    try {
      const id = crypto.randomUUID();
      sessionStorage.setItem(
        "motion-comic-" + id,
        JSON.stringify({ ...chapter, panels: single ? [page] : pages }),
      );
      window.open("/motion?comic=" + id, "_blank");
    } catch (e) {
      fail(e.message);
    }
  }
  async function exportFile(type) {
    play(false);
    wait(true);
    try {
      if (type === "sheet") {
        download(
          series.name + "-第" + (episode + 1) + "话-" + chapter.title + ".png",
          await sheetImage(series, episode, frames),
        );
      } else if (type === "strip") {
        const count = pages.reduce((n, p) => n + stripTimes(p).length, 0);
        const w = Math.min(1120, Math.floor(((15000 / count) * 1120) / 720));
        if (w < 240) throw Error("篇章过长，请分篇导出");
        const c = document.createElement("canvas"),
          one = document.createElement("canvas");
        one.width = w;
        one.height = Math.round((w * 720) / 1120);
        c.width = w + 32;
        c.height = 16 + (one.height + 16) * count;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff6dd";
        ctx.fillRect(0, 0, c.width, c.height);
        let y = 16;
        for (const p of pages) {
          const f = await frames({ panels: [p] });
          for (const t of stripTimes(p)) {
            f.draw(one, t);
            ctx.drawImage(one, 16, y);
            y += one.height + 16;
          }
        }
        const blob = await new Promise((r) => c.toBlob(r));
        if (!blob) throw Error("长图生成失败，请减少分镜数量");
        download(chapter.title + ".png", blob);
      } else {
        const data = type === "project" ? await comicDocument(chapter) : await backupBook(series);
        download(
          (type === "project" ? chapter.title : series.name) + ".json",
          new Blob([JSON.stringify(data)], { type: "application/json" }),
        );
      }
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  async function restore(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.name || !data.episodes?.length) throw Error();
      await restorePhotos(data);
      for (const story of data.episodes) {
        if (typeof story.title !== "string" || !story.panels.length) throw Error();
        for (const p of story.panels) {
          if (
            !Number.isFinite(p.font) ||
            p.font < 26 ||
            p.font > 64 ||
            typeof p.caption !== "string" ||
            !palettes[p.bg] ||
            (p.dialogueMode != null && !Object.hasOwn(dialogueModes, p.dialogueMode)) ||
            (p.comicStyle != null && !comicStyles.some((t) => t.id === p.comicStyle)) ||
            !p.cast.some((c) => c.enabled) ||
            (p.props != null && (!Array.isArray(p.props) || !p.props.every(validObject))) ||
            p.cast.length < 2 ||
            p.cast.some(
              (c) =>
                !animals[c.animal] ||
                !validHead(c.headSwap) ||
                (c.breed != null &&
                  (typeof c.breed !== "string" ||
                    !Object.hasOwn(breeds[c.animal] ?? {}, c.breed))) ||
                (c.fur != null && !validFur(c.fur)) ||
                (c.rig && (!c.cut || !validRig(c.rig))) ||
                (c.pose != null && !Object.hasOwn(poses, c.pose)) ||
                !moods[c.mood] ||
                !Number.isFinite(c.power) ||
                typeof (c.name ?? "") !== "string",
            ) ||
            !p.lines.length ||
            p.lines.some(
              (l) =>
                typeof l.text !== "string" ||
                l.text.length > 100 ||
                (l.font != null && (!Number.isFinite(l.font) || l.font < 26 || l.font > 64)) ||
                (l.ink != null && !/^#[0-9a-f]{6}$/i.test(l.ink)) ||
                !Number.isInteger(l.speaker) ||
                !p.cast[l.speaker]?.enabled ||
                (l.tail &&
                  (!Number.isFinite(l.tail.x) ||
                    !Number.isFinite(l.tail.y) ||
                    Math.abs(l.tail.x) > 1120 ||
                    Math.abs(l.tail.y) > 720)) ||
                !Number.isFinite(l.ms) ||
                l.ms < 100,
            )
          )
            throw Error();
        }
        await comicDocument(story);
      }
      edit((p, e, b, d) => {
        const lib = (d.library ??= []);
        for (const c of data.episodes.flatMap((s) => s.panels.flatMap((p) => p.cast))) {
          if (
            (c.photo || c.cut) &&
            !lib.some((t) => (c.photo ? t.photo === c.photo : t.name === c.name && t.cut === c.cut))
          )
            lib.push({ ...c, layout: undefined });
        }
        d.book = d.books.push(data) - 1;
        d.episode = d.index = 0;
      });
      select("");
      seek(0);
    } catch {
      fail("无法读取，请导入漫画工作台导出的系列备份 JSON");
    }
  }
  function focusLine(i) {
    if (groupKey(selected) === "bubble" && i !== objectLine(selected, current)) select("");
    play(false);
    seek(page.lines.slice(0, i).reduce((s, l) => s + l.ms, 0));
  }
  const names = layoutNames(page, current);
  const activeLine = names[selected] ? objectLine(selected, current) : current;
  const bubbleKey = dialogueKey(page, "bubble", activeLine);
  const deletion = names[selected] ? deletionFor(page, selected, current) : null;
  function deleteSelection() {
    if (!deletion || busy || playing || writer) return;
    if (deletion.reason) {
      fail(deletion.reason);
      return;
    }
    edit(deletion.run);
    if (deletion.time != null) seek(deletion.time);
    select("");
  }
  const canCopy = !!names[selected] && !page.hidden?.includes(groupKey(selected));
  const pasteBlocked =
    clipboard?.kind === "bubble" &&
    (page.locked?.includes("bubble") || page.hidden?.includes("bubble"));
  function copySelection(cut = false) {
    if (cut && !deletion?.run) {
      if (deletion?.reason) fail(deletion.reason);
      return;
    }
    const object = copyObject(page, selected, current);
    if (!object) return;
    setClipboard({ ...object, label: names[selected] });
    if (cut) deleteSelection();
    else fail("");
    notify((cut ? "已剪切" : "已复制") + names[selected] + "，可切换分格粘贴");
  }
  function pasteSelection() {
    if (!clipboard) return;
    if (pasteBlocked) {
      fail("请先显示并解锁目标格的气泡图层");
      return;
    }
    let result;
    edit((p) => {
      result = pasteObject(p, clipboard, current);
    });
    select(
      result.key === "bubble"
        ? dialogueKey(
            page,
            "bubble",
            page.lines.length === 1 && !page.lines[0].text.trim() ? 0 : current + 1,
          )
        : result.key,
    );
    if (result.time != null) seek(result.time);
    const speaker =
      result.speaker != null && clipboard.value.style !== "旁白"
        ? " · " + nameOf(page.cast[result.speaker], result.speaker)
        : "";
    notify("已粘贴到第 " + (index + 1) + " 格" + speaker);
  }
  const onShortcut = useEffectEvent((event) => {
    const cmd = shortcut(event);
    if (!cmd || !ready || busy || writer || playing) return;
    const el = event.target;
    if (
      !(el instanceof HTMLElement) ||
      el.isContentEditable ||
      el.closest('input,textarea,select:not([data-object-picker]),[role="textbox"],dialog') ||
      document.querySelector("dialog[open]") ||
      (el !== document.body && !el.closest("main.comic"))
    )
      return;
    if ((cmd === "copy" || cmd === "cut") && (!canCopy || !window.getSelection()?.isCollapsed))
      return;
    if ((cmd === "paste" && !clipboard) || (cmd === "delete" && !deletion)) return;
    event.preventDefault();
    switch (cmd) {
      case "delete":
        deleteSelection();
        break;
      case "copy":
        copySelection();
        break;
      case "cut":
        copySelection(true);
        break;
      case "paste":
        pasteSelection();
        break;
      case "undo":
        travel(undo, redo);
        break;
      case "redo":
        travel(redo, undo);
        break;
    }
  });
  useEffect(() => {
    const handle = (e) => onShortcut(e);
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  function addActor(source, save = false) {
    const n = page.cast.length;
    const scale = 0.7;
    const shift = (((n - 2) * 219 + 450) % 900) - 450;
    edit((p, e, b, d) => {
      if (save) (d.library ??= []).push(source);
      const order = stack(p);
      p.cast.push({
        ...(structuredClone(source) ?? actor(n % animals.length)),
        enabled: true,
        castId: crypto.randomUUID(),
        layout: { x: 246 * (1 - scale) + shift, y: 440 * (1 - scale), scale },
      });
      order.splice(order.indexOf("bubble"), 0, "actor" + n);
      p.order = order;
    });
    chooseObject("actor" + n);
  }
  function chooseObject(k) {
    select(k);
    play(false);
  }
  return (
    <main className="comic">
      {writer === "memory" ? (
        <SeriesMemory
          series={series}
          close={() => openWriter(null)}
          save={(memory, summaries) => {
            edit((p, e, b) => {
              b.memory = memory;
              b.episodes.forEach((ch, i) => (ch.summary = summaries[i]));
            });
            openWriter(null);
          }}
        />
      ) : (
        writer && (
          <ComicWriter
            chapter={chapter}
            {...{ series, episode, index, current }}
            single={writer === "single"}
            library={state.library ?? []}
            continuing={writer === "continue"}
            Stage={Stage}
            close={() => openWriter(null)}
            accept={acceptStory}
          />
        )
      )}
      <header>
        <a href="/motion" title="返回制作台">
          <RiBookOpenLine />
          漫画工作台
        </a>
        <span className="save">{ready ? "本地草稿" : "加载中"}</span>
        <Icon
          name="撤销"
          title="撤销 · ⌘ / Ctrl + Z"
          aria-keyshortcuts="Meta+Z Control+Z"
          disabled={!undo.current.length}
          onClick={() => travel(undo, redo)}
        >
          <RiArrowGoBackLine />
        </Icon>
        <Icon
          name="重做"
          title="重做 · ⌘ / Ctrl + Shift + Z 或 Ctrl + Y"
          aria-keyshortcuts="Meta+Shift+Z Control+Shift+Z Control+Y"
          disabled={!redo.current.length}
          onClick={() => travel(redo, undo)}
        >
          <RiArrowGoForwardLine />
        </Icon>
        <div className="comic-clipboard" role="group" aria-label="画布剪贴板">
          <Icon
            name="复制选中对象"
            title="复制选中对象 · ⌘ / Ctrl + C"
            aria-keyshortcuts="Meta+C Control+C"
            disabled={!canCopy || busy || playing}
            onClick={() => copySelection()}
          >
            <RiFileCopyLine />
          </Icon>
          <Icon
            name="剪切选中对象"
            title="剪切选中对象 · ⌘ / Ctrl + X"
            aria-keyshortcuts="Meta+X Control+X"
            disabled={!deletion?.run || busy || playing}
            onClick={() => copySelection(true)}
          >
            <RiScissorsLine />
          </Icon>
          <Icon
            name="粘贴到当前格"
            title={"粘贴到当前格 · ⌘ / Ctrl + V" + (clipboard ? " · " + clipboard.label : "")}
            aria-keyshortcuts="Meta+V Control+V"
            disabled={!clipboard || busy || playing || pasteBlocked}
            onClick={pasteSelection}
          >
            <RiClipboardLine />
          </Icon>
        </div>
        <div className="gap" />
        <button onClick={() => file.current.click()}>导入系列</button>
        <input hidden ref={file} type="file" accept=".json" onChange={restore} />
        <button onClick={() => exportFile("backup")}>备份系列</button>
        <button disabled={busy} onClick={() => exportFile("sheet")}>
          导出双列漫画
        </button>
        <button disabled={busy} onClick={() => exportFile("strip")}>
          {busy ? "生成中…" : "导出漫画长图"}
        </button>
        <button className="accent" onClick={() => openStudio(false)}>
          整篇送到制作台 <RiArrowRightLine />
        </button>
      </header>
      {error && (
        <div role="alert" onClick={() => fail("")}>
          {error} ×
        </div>
      )}
      {notice && !error && (
        <div role="status" className="comic-notice">
          {notice.text}
        </div>
      )}
      <aside className="books">
        <h3>
          故事系列
          <Icon name="新建系列" onClick={() => newStory(true)}>
            <RiAddLine />
          </Icon>
        </h3>
        <select
          aria-label="切换系列"
          value={book}
          onChange={(e) => navigate({ book: +e.target.value, episode: 0 })}
        >
          {books.map((b, i) => (
            <option key={i} value={i}>
              {b.name}
            </option>
          ))}
        </select>
        <button
          className="wide accent"
          onClick={() => {
            play(false);
            openWriter("story");
          }}
        >
          ✦ AI 生成四格
        </button>
        <button
          className="wide"
          onClick={() => {
            play(false);
            openWriter("memory");
          }}
        >
          系列记忆
        </button>
        <label>
          系列名称
          <input
            value={series.name}
            onChange={(e) => edit((p, s, b) => (b.name = e.target.value))}
          />
        </label>
        <h3>
          篇章 <small>{series.episodes.length} 篇</small>
        </h3>
        {series.episodes.map((story, i) => (
          <button
            className="episode"
            key={i}
            aria-pressed={i === episode}
            onClick={() => navigate({ episode: i })}
          >
            <em>{String(i + 1).padStart(2, "0")}</em>
            <span>
              {story.title || "未命名"}
              <small>
                {story.panels.length} 格 · {sec(story.panels.reduce((s, p) => s + duration(p), 0))}
              </small>
            </span>
          </button>
        ))}
        <button
          className="wide accent"
          onClick={() => {
            play(false);
            openWriter("continue");
          }}
        >
          ✦ AI 续写下一话
        </button>
        <button
          className="wide"
          onClick={continueSeries}
          title="沿用本话最后一格的人物、位置和背景，插入四格新篇章"
        >
          ＋ 续写下一话
        </button>
        <div className="row">
          <Icon name="本话前移" disabled={episode === 0} onClick={() => moveEpisode(-1)}>
            <RiArrowLeftLine />
          </Icon>
          <small>第 {episode + 1} 话</small>
          <Icon
            name="本话后移"
            disabled={episode === series.episodes.length - 1}
            onClick={() => moveEpisode(1)}
          >
            <RiArrowRightLine />
          </Icon>
        </div>
        <h3>创作模板</h3>
        <div className="choices">
          {templates.map((t, i) => (
            <button key={i} aria-pressed={i === template} onClick={() => choose(i)}>
              {t.name}
            </button>
          ))}
        </div>
        <button className="wide" onClick={() => newStory(false)}>
          ＋ 新建篇章
        </button>
        <button className="wide" onClick={() => newStory(true)}>
          ＋ 新建系列
        </button>
        <button
          className="wide"
          disabled={series.episodes.length === 1}
          onClick={() => {
            edit((p, e, b, d) => {
              b.episodes.splice(episode, 1);
              d.episode = d.index = 0;
            });
            select("");
            seek(0);
          }}
        >
          删除当前篇章
        </button>
      </aside>
      <section className="comic-main" data-grid={grid}>
        <div className="row title">
          <input
            aria-label="篇章标题"
            value={chapter.title}
            onChange={(ev) => edit((p, e) => (e.title = ev.target.value))}
          />
          <small>
            第 {index + 1} / {pages.length} 格
          </small>
          <select
            data-object-picker=""
            aria-label="画布对象"
            value={names[selected] ? selected : ""}
            onChange={(e) => chooseObject(e.target.value)}
          >
            <option value="">选择对象</option>
            {Object.entries(names).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button
            title="还原选中对象的位置和大小"
            disabled={!names[selected] || page.locked?.includes(groupKey(selected))}
            onClick={() =>
              edit((p) => {
                writeLayout(p, selected, current, null);
              })
            }
          >
            复位
          </button>
          <Icon
            name="删除选中对象"
            title={
              deletion?.reason ?? (deletion?.label ?? "删除选中对象") + " · Delete / Backspace"
            }
            aria-keyshortcuts="Delete Backspace"
            disabled={!deletion?.run || busy || playing}
            onClick={deleteSelection}
          >
            <RiDeleteBin6Line />
          </Icon>
          <button onClick={() => openStudio(true)}>精修本格 ↗</button>
        </div>
        <div className="cinema">
          {grid ? (
            <div className="comic-sheet">
              {Array.from({ length: 4 }, (_, n) => {
                const i = first + n,
                  p = pages[i];
                if (!p)
                  return i === pages.length ? (
                    <button key={i} className="sheet-empty" onClick={() => addPage(false, true)}>
                      ＋ 第 {i + 1} 格
                    </button>
                  ) : (
                    <div key={i} />
                  );
                return (
                  <div key={i} className="sheet-cell" data-active={index === i}>
                    {i === index ? (
                      <Stage
                        page={page}
                        time={local}
                        snap={snap}
                        current={current}
                        selected={selected}
                        choose={chooseObject}
                        edit={edit}
                        pause={() => play(false)}
                      />
                    ) : (
                      <button
                        className="sheet-pick"
                        aria-label={"选择第 " + (i + 1) + " 格"}
                        onClick={() => navigate({ index: i })}
                      >
                        <Stage small sheet page={p} time={printTime(p)} />
                      </button>
                    )}
                    <button
                      className="sheet-number"
                      title="放大编辑"
                      onClick={() => {
                        navigate({ index: i });
                        view(false);
                      }}
                    >
                      {i + 1} {pages.length === 4 ? ["起", "承", "转", "合"][n] : ""}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <Stage
              page={page}
              time={local}
              snap={snap}
              current={current}
              selected={selected}
              choose={chooseObject}
              edit={edit}
              pause={() => play(false)}
            />
          )}
        </div>
        <div className="row transport">
          <Icon name={playing ? "暂停" : "播放整篇"} onClick={toggle}>
            {playing ? <RiPauseFill /> : <RiPlayFill />}
          </Icon>
          <small>{sec(at)}</small>
          <input
            type="range"
            aria-label="整篇进度"
            value={at}
            min="0"
            max={total - 1}
            onChange={(e) => {
              play(false);
              select("");
              position(+e.target.value);
            }}
          />
          <small>{sec(total)}</small>
        </div>
        <div className="strip">
          <div className="row">
            <button aria-pressed={grid} onClick={() => view(true)}>
              四格
            </button>
            <button aria-pressed={!grid} onClick={() => view(false)}>
              单格
            </button>
            {grid && countSheets > 1 && (
              <>
                <Icon
                  name="上一页"
                  disabled={!first}
                  onClick={() => navigate({ index: first - 4 })}
                >
                  <RiArrowLeftLine />
                </Icon>
                <small>
                  {first / 4 + 1} / {countSheets} 页
                </small>
                <Icon
                  name="下一页"
                  disabled={first + 4 >= pages.length}
                  onClick={() => navigate({ index: first + 4 })}
                >
                  <RiArrowRightLine />
                </Icon>
              </>
            )}
            <div className="gap" />
            <Icon name="前移分镜" disabled={!index} onClick={() => move(-1)}>
              <RiArrowLeftLine />
            </Icon>
            <Icon name="后移分镜" disabled={index === pages.length - 1} onClick={() => move(1)}>
              <RiArrowRightLine />
            </Icon>
            <Icon name="复制分镜" onClick={() => addPage(true)}>
              <RiFileCopyLine />
            </Icon>
            <Icon
              name="删除分镜"
              disabled={pages.length === 1}
              onClick={() => {
                edit((p, e, b, d) => {
                  e.panels.splice(index, 1);
                  d.index = Math.min(index, e.panels.length - 1);
                });
                select("");
                seek(0);
              }}
            >
              <RiDeleteBin6Line />
            </Icon>
            <button
              onClick={() => {
                play(false);
                openWriter("single");
              }}
            >
              ✦ AI 重写本格
            </button>
            <button onClick={() => addPage(false)} title="在当前格后插入">
              插入格
            </button>
            <button className="accent" onClick={() => addPage(false, true)}>
              ＋ 加格
            </button>
          </div>
          {!grid && (
            <div className="reel">
              {pages.map((p, i) => (
                <button key={i} aria-pressed={i === index} onClick={() => navigate({ index: i })}>
                  <Stage small page={p} time={printTime(p)} />
                  <span>
                    {String(i + 1).padStart(2, "0")}
                    <small>{sec(duration(p))}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
      <aside className="inspector">
        <div className="row tabs">
          {["台词", "角色", "画面", "布局", "图层"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => show(t)}>
              {t}
            </button>
          ))}
        </div>
        {tab === "台词" && (
          <>
            <h3>对白展示</h3>
            <div className="comic-dialogue-modes" role="group" aria-label="对白展示方式">
              {["static", "sequence", "accumulate"].map((mode) => (
                <button
                  key={mode}
                  aria-pressed={(page.dialogueMode ?? "sequence") === mode}
                  onClick={() => {
                    if ((page.dialogueMode ?? "sequence") === mode) return;
                    edit((p) => {
                      p.dialogueMode = mode;
                    });
                    select("");
                    if (mode === "accumulate") focusLine(page.lines.length - 1);
                  }}
                >
                  {dialogueModes[mode]}
                </button>
              ))}
            </div>
            <p>
              {page.dialogueMode === "static"
                ? "全部气泡同时显示。双列和长图每格输出一幅。"
                : page.dialogueMode === "accumulate"
                  ? "每句出现后保留到本格结束。双列导出显示完整对话。"
                  : "按停留时长逐句切换，上一句自动收起。"}
            </p>
            {multi(page) && (
              <p>拖动气泡移动，拖四角缩放，橙色圆点调整尾部。点击台词序号可选中对应气泡。</p>
            )}
            {page.lines.length > 1 && !multi(page) && (
              <label>
                双列导出显示的台词
                <select
                  aria-label="定格台词"
                  value={page.lines[page.printLine] ? page.printLine : 0}
                  onChange={(ev) => {
                    const i = +ev.target.value;
                    edit((p) => (p.printLine = i));
                    focusLine(i);
                  }}
                >
                  {page.lines.map((l, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {l.text.slice(0, 16) || "无对白"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              第 {index + 1} 格 · 分镜旁白
              <input
                placeholder="时间、地点、内心独白…"
                maxLength={34}
                value={page.caption}
                onChange={(e) => edit((p) => (p.caption = e.target.value))}
              />
            </label>
            <h3>
              对话顺序 <small>{sec(duration(page))}</small>
              <button
                onClick={() => {
                  play(false);
                  dialogue.current.showModal();
                }}
              >
                批量录入
              </button>
            </h3>
            <dialog ref={dialogue} className="script" aria-label="批量录入对白">
              <h3>批量录入对白</h3>
              <p>每行一句，按顺序追加到本镜。角色名后加冒号可指定说话人，旁白单独成行。</p>
              <textarea
                aria-label="批量台词"
                value={script}
                onChange={(e) => write(e.target.value)}
                placeholder={page.cast
                  .map((c, i) => (c.enabled ? nameOf(c, i) + "：今天去哪里？" : ""))
                  .filter(Boolean)
                  .concat("旁白：十分钟后")
                  .join("\n")}
              />
              <p>每句最多 100 字，未指定角色时由首位出场角色说话。</p>
              <div className="row">
                <button onClick={() => dialogue.current.close()}>取消</button>
                <button
                  className="accent"
                  disabled={
                    !script.trim() ||
                    script
                      .split("\n")
                      .some((s) => s.trim().length > 100 || /^[^：:]+[：:]\s*$/.test(s))
                  }
                  onClick={appendScript}
                >
                  加入分镜
                </button>
              </div>
            </dialog>
            {page.lines.map((l, i) => (
              <div
                key={i}
                className="speech"
                data-current={i === activeLine}
                onFocus={() => {
                  if (i !== current || i !== activeLine) focusLine(i);
                }}
              >
                <div className="row">
                  <button
                    title={"定位第 " + (i + 1) + " 句气泡"}
                    onClick={() => {
                      focusLine(i);
                      if (l.text.trim()) chooseObject(dialogueKey(page, "bubble", i));
                    }}
                  >
                    {i + 1}
                  </button>
                  <select
                    aria-label="说话角色"
                    disabled={l.style === "旁白"}
                    value={l.speaker}
                    onChange={(e) => edit((p) => (p.lines[i].speaker = +e.target.value))}
                  >
                    {page.cast.map(
                      (c, n) =>
                        c.enabled && (
                          <option value={n} key={n}>
                            {nameOf(c, n)}
                          </option>
                        ),
                    )}
                  </select>
                  <select
                    aria-label="台词形式"
                    value={l.style}
                    onChange={(e) => edit((p) => (p.lines[i].style = e.target.value))}
                  >
                    {["对白", "心声", "旁白"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </div>
                {page.cast[l.speaker]?.parts?.length > 0 && l.style !== "旁白" && (
                  <label>
                    对白表情
                    <select
                      aria-label={"对白表情 " + (i + 1)}
                      value={l.feeling ?? ""}
                      onChange={(e) => edit((p) => (p.lines[i].feeling = e.target.value))}
                    >
                      <option value="">自动 · {feeling(l.text)}</option>
                      {feelings.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                )}
                <textarea
                  aria-label={"台词 " + (i + 1)}
                  maxLength={100}
                  placeholder="输入台词…"
                  value={l.text}
                  onChange={(e) =>
                    edit((p) => (p.lines[i].text = e.target.value.replace(/[\r\n]+/g, " ")))
                  }
                />
                <div className="row">
                  <small>停留</small>
                  <select
                    aria-label="台词停留时长"
                    value={l.ms}
                    onChange={(e) => edit((p) => (p.lines[i].ms = +e.target.value))}
                  >
                    {[1000, 1500, 2200, 3000, 4000, 5000, 8000].map((n) => (
                      <option key={n} value={n}>
                        {sec(n)}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={!i}
                    onClick={() => {
                      select("");
                      edit((p) => moveLine(p, i, i - 1));
                      focusLine(i - 1);
                    }}
                  >
                    ↑
                  </button>
                  <button
                    disabled={i === page.lines.length - 1}
                    onClick={() => {
                      select("");
                      edit((p) => moveLine(p, i, i + 1));
                      seek(
                        page.lines.slice(0, i).reduce((s, l) => s + l.ms, 0) + page.lines[i + 1].ms,
                      );
                    }}
                  >
                    ↓
                  </button>
                  <Icon
                    name="删除台词"
                    disabled={page.lines.length === 1}
                    onClick={() => {
                      edit((p) => moveLine(p, i, null));
                      select("");
                      seek(0);
                    }}
                  >
                    <RiDeleteBin6Line />
                  </Icon>
                </div>
              </div>
            ))}
            <button
              className="wide"
              onClick={() => {
                select("");
                edit((p) => p.lines.push(line("", nextSpeaker(p, p.lines.at(-1).speaker))));
                seek(duration(page));
              }}
            >
              ＋ 添加台词
            </button>
            <label>
              文字大小 · {page.lines[activeLine].font ?? page.font} px
              <input
                type="range"
                min="26"
                max="64"
                value={page.lines[activeLine].font ?? page.font}
                onChange={(e) =>
                  edit((p) => {
                    const owner =
                      multi(p) || p.lines[activeLine].font != null ? p.lines[activeLine] : p;
                    owner.font = +e.target.value;
                  })
                }
              />
            </label>
            <label>
              文字颜色
              <input
                type="color"
                value={page.lines[activeLine].ink ?? page.ink}
                onChange={(e) =>
                  edit((p) => {
                    const owner =
                      multi(p) || p.lines[activeLine].ink != null ? p.lines[activeLine] : p;
                    owner.ink = e.target.value;
                  })
                }
              />
            </label>
          </>
        )}
        {tab === "角色" && (
          <>
            <button className="wide accent" onClick={() => addActor()}>
              ＋ 添加角色
            </button>
            <Library
              addActor={addActor}
              page={page}
              state={state}
              edit={edit}
              choose={chooseObject}
              selected={slot}
              picked={selected}
              fail={fail}
            />
          </>
        )}
        {tab === "角色" &&
          !selected.startsWith("prop") &&
          page.cast.map(
            (c, i) =>
              i === slot && (
                <div className="cast" key={i}>
                  <h3>
                    {i > 1 ? "角色 " + (i + 1) : i ? "右侧角色" : "左侧角色"}
                    {i > 1 && (
                      <button
                        disabled={!page.cast.some((t, j) => t.enabled && i !== j)}
                        onClick={() => {
                          edit((p) => removeItem(p, "actor", i));
                          select("");
                        }}
                      >
                        移除
                      </button>
                    )}
                    <button
                      disabled={c.enabled && !page.cast.some((t, j) => t.enabled && i !== j)}
                      onClick={() =>
                        edit((p) => {
                          p.cast[i].enabled = !c.enabled;
                          if (c.enabled)
                            p.lines.forEach((l) => {
                              if (l.speaker === i) l.speaker = nextSpeaker(p, i);
                            });
                        })
                      }
                    >
                      {c.enabled ? "隐藏" : "显示"}
                    </button>
                  </h3>
                  {c.enabled && (
                    <>
                      <label>
                        角色名
                        <input
                          maxLength={12}
                          placeholder={animals[c.animal][1]}
                          value={c.name ?? ""}
                          onChange={(e) => edit((p) => (p.cast[i].name = e.target.value))}
                        />
                      </label>
                      <select
                        aria-label={"角色" + (i + 1)}
                        value={c.photo || c.cut ? "custom" : c.animal}
                        onChange={(e) =>
                          edit((p) => {
                            const a = p.cast[i];
                            if (a.name === petName(a.animal)) delete a.name;
                            delete a.breed;
                            delete a.fur;
                            a.animal = +e.target.value;
                            if (a.cut || a.photo) {
                              delete a.photo;
                              delete a.parts;
                              delete a.acting;
                              delete a.cut;
                              delete a.rig;
                              delete a.headSwap;
                              delete a.name;
                            }
                          })
                        }
                      >
                        {(c.photo || c.cut) && (
                          <option value="custom" disabled>
                            {c.photo ? "照片" : "人物"} · {c.name}
                          </option>
                        )}
                        {animals.map((a, n) => (
                          <option key={n} value={n}>
                            {c.animal === n && c.breed ? c.breed : a[1]}
                          </option>
                        ))}
                      </select>
                      <h3>姿势库</h3>
                      <div className="choices pose-grid">
                        {Object.keys(poses).map((pose) => (
                          <button
                            key={pose}
                            aria-pressed={(c.pose ?? "自然") === pose}
                            onClick={() => edit((p) => (p.cast[i].pose = pose))}
                          >
                            {pose}
                          </button>
                        ))}
                      </div>
                      {c.parts?.length ? (
                        <>
                          <h3>人物动作</h3>
                          <PortraitActions
                            settings={c.acting}
                            update={(value) => edit((p) => (p.cast[i].acting = value))}
                          />
                          <p>在台词中选择此角色，播放时自动匹配口型和表情。心声仅显示表情。</p>
                        </>
                      ) : (
                        <>
                          {c.photo && <small>照片仅使用姿态动作，不改变五官</small>}
                          <div className="choices moods">
                            {moods.map(([m], j) => (
                              <button
                                key={m}
                                aria-pressed={j === c.mood}
                                onClick={() => edit((p) => (p.cast[i].mood = j))}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                          {c.rig ? (
                            <p>
                              骨骼动作 · {c.rig.clip.name}（{c.rig.clip.frames.length} 帧）
                            </p>
                          ) : (
                            <label>
                              动作积木
                              <select
                                value={c.motion}
                                onChange={(e) => edit((p) => (p.cast[i].motion = e.target.value))}
                              >
                                <option value="">跟随表情</option>
                                {motions.map((b) => (
                                  <option key={b.name}>{b.name}</option>
                                ))}
                              </select>
                            </label>
                          )}
                        </>
                      )}
                      <button
                        className="wide"
                        title="保留其他分镜的表情和动作"
                        onClick={() =>
                          edit((p, e) => {
                            for (const shot of e.panels) {
                              const n = matchingActor(p, i, shot);
                              if (n < 0) continue;
                              for (const key of [
                                "animal",
                                "headSwap",
                                "breed",
                                "fur",
                                "name",
                                "photo",
                                "parts",
                                "acting",
                                "cut",
                                "hair",
                                "skin",
                                "shirt",
                              ])
                                shot.cast[n][key] = c[key];
                              shot.cast[n].rig = c.rig
                                ? structuredClone({
                                    body: c.rig.body,
                                    clip: shot.cast[n].rig?.clip ?? c.rig.clip,
                                  })
                                : undefined;
                            }
                          })
                        }
                      >
                        整篇统一此角色
                      </button>
                      {!c.rig && !c.parts?.length && (
                        <label>
                          表情力度 · {c.power}%
                          <input
                            type="range"
                            min="0"
                            max="150"
                            value={c.power}
                            onChange={(e) => edit((p) => (p.cast[i].power = +e.target.value))}
                          />
                        </label>
                      )}
                    </>
                  )}
                </div>
              ),
          )}
        {tab === "图层" && (
          <Layers {...{ page, names, selected, edit, nameOf }} choose={chooseObject} />
        )}
        {tab === "布局" && (
          <>
            <button className="wide" aria-pressed={snap} onClick={() => setSnap(!snap)}>
              智能吸附 · {snap ? "开" : "关"}
            </button>
            <p>拖动时自动对齐画布和对象的边缘或中心。按住 Alt 暂停吸附。</p>
            {names[bubbleKey] && page.lines[activeLine].style !== "旁白" && (
              <button className="wide" onClick={() => chooseObject(bubbleKey)}>
                调整气泡尾部 · 拖动橙色圆点
              </button>
            )}
            <PositionControls {...{ page, current, names, selected, edit }} choose={chooseObject} />
          </>
        )}
        {tab === "画面" && (
          <>
            <StylePicker page={page} pages={pages} edit={edit} />
            <h3>
              自由文字{" "}
              <button
                onClick={() => {
                  edit((p) => (p.labels ??= []).push({ text: "新的文字", color: p.ink }));
                  select("label" + (page.labels?.length ?? 0));
                }}
              >
                ＋ 添加文字
              </button>
            </h3>
            {page.labels?.map((l, i) => (
              <div key={i} className="row">
                <input
                  aria-label={"自由文字 " + (i + 1)}
                  maxLength={100}
                  value={l.text}
                  onFocus={() => chooseObject("label" + i)}
                  onChange={(e) => edit((p) => (p.labels[i].text = e.target.value))}
                />
                <input
                  style={{ width: 50 }}
                  type="color"
                  value={l.color}
                  onChange={(e) => edit((p) => (p.labels[i].color = e.target.value))}
                />
                <button
                  aria-label="删除自由文字"
                  onClick={() => {
                    edit((p) => removeItem(p, "label", i));
                    select("");
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            <p>直接拖动画布对象，拖动四角缩放。重叠时可用画布上方的列表选中。</p>
            <label>
              场景背景
              <select
                value={page.scene ?? places[0]}
                onChange={(ev) => edit((p) => (p.scene = ev.target.value))}
              >
                {places.map((scene) => (
                  <option key={scene} value={scene}>
                    {scene === places[0] && page.comicStyle && page.comicStyle !== "classic"
                      ? "风格默认背景"
                      : scene}
                  </option>
                ))}
              </select>
            </label>
            <h3>画面配色</h3>
            <div className="choices">
              {palettes.map(([name, color], i) => (
                <button
                  key={i}
                  aria-pressed={i === page.bg}
                  onClick={() => edit((p) => (p.bg = i))}
                >
                  <i style={{ background: color }} />
                  {name}
                </button>
              ))}
            </div>
            <h3>制作与导出</h3>
            <p>
              双列漫画按对白模式定格。长图中静态对白每格一幅，逐句与累积模式按台词展开。要调整关键帧、并行动作或导出
              MP4，可将篇章送到制作台。
            </p>
            <button className="wide" onClick={() => exportFile("project")}>
              下载动效项目 JSON
            </button>
            <button className="wide" onClick={() => openStudio(false)}>
              整篇送到制作台 ↗
            </button>
          </>
        )}
      </aside>
    </main>
  );
}
