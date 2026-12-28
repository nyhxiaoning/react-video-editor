"use client";
import { useEffect, useState } from "react";
import {compilePortrait} from "./portrait-motion.mjs";
import PortraitPanel from "./portrait-panel";
import { PRESET_MODULES } from "../../../motion/modules.mjs";
import { ModuleThumbnail, useModuleFilter } from "./module-library";
import {
  RiAddLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiPlayCircleLine,
  RiPulseLine,
  RiSettings3Line,
  RiSparkling2Line,
} from "@remixicon/react";

const PRESET_PROMPTS = [
  "六自由度工业机械臂装配图，包含底座回转台、大臂、小臂、腕部关节、夹爪与伺服电机运转演示",
  "行星齿轮减速箱剖面制造图，包含太阳轮、3个行星轮、外齿圈、输出轴与同步啮合旋转",
  "单级离心式涡轮增压器剖面制造图，包含压气机叶轮、涡轮壳体、浮动轴承、中间轴与高速旋转",
  "CNC 五轴龙门加工中心结构制造图，包含床身导轨、龙门横梁、Z轴主轴箱、旋转工作台与三轴联动",
  "塔式起重机钢结构制造图，包含标准节桁架、回转支承、平衡臂配重、起重臂小车变幅与吊钩升降",
];

const EMPTY_FORM = {
  id: "",
  name: "",
  provider: "openai-compatible",
  baseUrl: "https://api.openai.com/v1",
  credentialRef: "env://OPENAI_API_KEY",
  models: "gpt-4o",
  priority: 80,
  isDefault: false,
  isActive: true,
};

const PRECISION_LEVELS = [
  {
    id: "L1",
    label: "L1 轻量草图",
    desc: "15~24 图层 · 核心运动件 3~5 个 · 4~8 段动效（速度快，不易超时）",
    snippet: "【精度要求：L1 轻量草图，总图层 15~24 个，仅保留核心运动件与基础动效】",
  },
  {
    id: "L2",
    label: "L2 标准工程图（推荐）",
    desc: "32~45 图层 · 主体+关键紧固件 · 10~16 段动效",
    snippet: "【精度要求：L2 标准工程图，总图层 32~45 个，包含主体结构、关键紧固件与三段式动效】",
  },
  {
    id: "L3",
    label: "L3 高精制造图",
    desc: "46~65 图层 · 多级齿轮/轴承/散热片/螺栓 · 16~24 段动效",
    snippet: "【精度要求：L3 高精制造图，总图层 46~65 个，高密度子部件与完整工程尺寸标注】",
  },
];

const PROMPT_TEMPLATES = [
  {
    title: "第 1 轮：骨架与基准层（L0 + L1）",
    desc: "先定画布坐标系、工程图框与主体外壳，确保几何位置准确",
    content: `请为「{{目标构造}}」生成 Motion Studio JSON 的基础骨架（仅包含 L0 与 L1 层，animations 先置为 []）。
要求：
1. L0-*（6~10个）：外图框、内图框、中心十字基准线、背景参考网格线（低饱和度暗色系）。
2. L1-*（6~12个）：主体外壳与内腔剖面（外层亮色矩形/圆 + 内层 #0b1420 底色矩形/圆嵌套）。`,
  },
  {
    title: "第 2 轮：精密子部件与标注（L2 + L3）",
    desc: "在已有骨架坐标内补充齿轮、轴承、螺栓与工程图签",
    content: `基于已有 L0-L1 骨架 JSON，补充 L2 精密机械子部件（12~25 个，如齿轮、叶片、螺栓、轴承、活塞、连杆）与 L3 工程标注（6~10 个，尺寸标注线、参数文字、右下角图签）。保持原有 L0/L1 坐标不变。`,
  },
  {
    title: "第 3 轮：Anime.js v4 动效编排",
    desc: "三段式动效（装配入场 → 核心运转 → 标注高亮），严格防重叠",
    content: `为已有 L0-L3 图层编写 animations 数组（三阶段：0~1200ms 装配入场；1200~4000ms 核心部件运转；4000~4800ms 标注高亮）。同一图层同一属性 (target, prop) 在所有 animations 中的时间段绝对不能重叠。`,
  },
  {
    title: "局部微调：优化物理缓动与细节",
    desc: "生成后定向精修动效节奏或补充局部紧固件",
    content: `保持现有 L0/L1/L3 不变，将 L2 核心运转动效改为更真实的物理惯性缓动（outCubic / inOutSine），并确保同一图层同一属性时间段不重叠。`,
  },
];

const parameterNames = { x: "横坐标", y: "纵坐标", radius: "半径", angle: "转角 °", stroke: "行程", width: "宽度", height: "高度", text: "文字", label: "标签", title: "标题", cycles: "往复次数", phase:"曲柄相位 °", ignition:"点火序号 0–3" };

function PlacementRow({ item, name, onChange, onRemove }) {
  return <div className="ms-placement">
    <div><strong>{name}</strong><button type="button" onClick={onRemove}>移除</button></div>
    <div className="ms-placement-fields">
      {Object.entries(item.params).map(([key,value]) => {
        const numeric = typeof value === "number";
        return <label key={key}>{parameterNames[key] ?? key}
          {key === "cycles" ? <select value={value} onChange={e => onChange(key, Number(e.target.value))}>
            <option value="1">1</option><option value="2">2</option>
          </select> : <input type={numeric ? "number" : "text"} value={value} step={numeric ? "any" : undefined}
            onChange={e => onChange(key,numeric ? Number(e.target.value) : e.target.value)}/>}
        </label>;
      })}
    </div>
  </div>;
}

export default function AIGenerateModal({ open, onClose, onApplyDoc, onPortrait }) {
  const [tab, setTab] = useState("generate");
  const [configs, setConfigs] = useState([]);
  const [providers, setProviders] = useState(["openai-compatible", "gemini"]);
  const [selectedConfigId, setSelectedConfigId] = useState("");
  const [prompt, setPrompt] = useState(PRESET_PROMPTS[0]);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const [genMeta, setGenMeta] = useState(null);
  const [pendingResult, setPendingResult] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingConfigId, setEditingConfigId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [cfgError, setCfgError] = useState("");
  const [probeMap, setProbeMap] = useState({});
  const [fetchedModels, setFetchedModels] = useState([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchModelsMsg, setFetchModelsMsg] = useState("");
  const [modulesList, setModulesList] = useState([]);
  const moduleFilter=useModuleFilter(modulesList);
  const [placements, setPlacements] = useState([{ type: "BlueprintFrame", params: { title: "AI 机械总成" } }]);
  const [modulePrompt, setModulePrompt] = useState("");
  const [moduleBusy, setModuleBusy] = useState(false);
  const [moduleError, setModuleError] = useState("");

  async function refreshConfigs() {
    try {
      const res = await fetch("/api/ai-configs?serviceType=text");
      const data = await res.json();
      if (res.ok) {
        setConfigs(data.configs ?? []);
        if (data.providers?.length) setProviders(data.providers);
      }
    } catch {
      // ignore initial fetch error
    }
  }

  async function refreshModules() {
    try {
      const res = await fetch("/api/motion/modules");
      if (res.ok) {
        const data = await res.json();
        setModulesList(data.modules || []);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (open) {
      if(open==="configs")setTab("configs");
      refreshConfigs();
      refreshModules();
    }
  }, [open]);

  if (!open) return null;

  async function handleGenerateModule() {
    if (!modulePrompt.trim() || moduleBusy) return;
    setModuleBusy(true);
    setModuleError("");
    try {
      const res = await fetch("/api/motion/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          prompt: modulePrompt.trim(),
          configId: selectedConfigId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成模组失败");
      setModulePrompt("");
      await refreshModules();
      if (data.module) {
        setPlacements((prev) => [
          ...prev,
          { type: data.module.type, params: data.module.defaultParams || { x: 540, y: 260 } },
        ]);
      }
    } catch (err) {
      setModuleError(err instanceof Error ? err.message : "生成模组失败");
    } finally {
      setModuleBusy(false);
    }
  }

  async function handleComposeModules() {
    if (placements.length === 0 || moduleBusy) return;
    setModuleBusy(true);
    setModuleError("");
    try {
      const res = await fetch("/api/motion/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "compose", placements }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "合成失败");
      setPendingResult({
        doc: data.doc,
        meta: { provider: "modules", model: `${placements.length} 个模组合成` },
        title: `模组拼装 (${placements.length})`,
      });
      setTab("generate");
    } catch (err) {
      setModuleError(err instanceof Error ? err.message : "合成失败");
    } finally {
      setModuleBusy(false);
    }
  }

  async function handleGenerate() {
    if (!prompt.trim() || generating) return;
    setGenerating(true);
    setGenError("");
    setGenMeta(null);
    setPendingResult(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 190_000);
    try {
      const res = await fetch("/api/motion/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          configId: selectedConfigId || undefined,
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");
      setGenMeta(data.meta);
      setPendingResult({
        doc: data.doc,
        meta: data.meta,
        title: `AI · ${prompt.trim().slice(0, 18)}`,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setGenError("请求超时（超过 190 秒），请尝试精简提示词或在 AI 配置中更换响应更快的模型");
      } else {
        setGenError(err instanceof Error ? err.message : "生成失败");
      }
    } finally {
      clearTimeout(timer);
      setGenerating(false);
    }
  }

  async function handleFetchModels() {
    if (fetchingModels) return;
    setFetchingModels(true);
    setFetchModelsMsg("");
    try {
      const res = await fetch("/api/ai-configs/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: form.provider,
          baseUrl: form.baseUrl,
          credentialRef: form.credentialRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "拉取失败");
      const list = Array.isArray(data.models) ? data.models : [];
      setFetchedModels(list);
      if (list.length === 0) {
        setFetchModelsMsg("未拉取到可用模型，请手动输入");
      } else {
        setFetchModelsMsg(`已拉取 ${list.length} 个模型，点击下方标签可快速填入`);
      }
    } catch (err) {
      setFetchedModels([]);
      setFetchModelsMsg(err instanceof Error ? err.message : "拉取失败，请手动输入");
    } finally {
      setFetchingModels(false);
    }
  }

  function toggleModelInForm(modelId) {
    const current = form.models
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.includes(modelId);
    const next = exists ? current.filter((m) => m !== modelId) : [...current, modelId];
    setForm({ ...form, models: next.join(", ") });
  }

  function handleStartEdit(cfg) {
    setEditingConfigId(cfg.id);
    setForm({
      id: cfg.id,
      name: cfg.name,
      provider: cfg.provider,
      baseUrl: cfg.baseUrl,
      credentialRef: "",
      models: (cfg.models || []).join(", "),
      priority: cfg.priority ?? 1,
      isDefault: Boolean(cfg.isDefault),
    });
    setFetchedModels([]);
    setFetchModelsMsg("");
    setCfgError("");
    setShowForm(true);
  }

  function handleCancelForm() {
    setShowForm(false);
    setEditingConfigId(null);
    setForm(EMPTY_FORM);
    setFetchedModels([]);
    setFetchModelsMsg("");
    setCfgError("");
  }

  async function handleSaveConfig(e) {
    e.preventDefault();
    setCfgError("");
    const models = form.models
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const isEdit = Boolean(editingConfigId);
      const payload = {
        name: form.name,
        provider: form.provider,
        baseUrl: form.baseUrl,
        models,
        priority: Number(form.priority),
        isDefault: Boolean(form.isDefault),
      };
      if (isEdit) {
        if (form.credentialRef.trim()) {
          payload.credentialRef = form.credentialRef.trim();
        }
      } else {
        payload.id = form.id;
        payload.serviceType = "text";
        payload.credentialRef = form.credentialRef.trim();
      }

      const res = await fetch(
        isEdit ? `/api/ai-configs/${encodeURIComponent(editingConfigId)}` : "/api/ai-configs",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      handleCancelForm();
      await refreshConfigs();
    } catch (err) {
      setCfgError(err instanceof Error ? err.message : "保存失败");
    }
  }

  async function handlePatchConfig(id, patch) {
    setCfgError("");
    const res = await fetch(`/api/ai-configs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) setCfgError(data.error || "更新失败");
    else await refreshConfigs();
  }

  async function handleDeleteConfig(id) {
    await fetch(`/api/ai-configs/${encodeURIComponent(id)}`, { method: "DELETE" });
    await refreshConfigs();
  }

  async function handleTestConfig(id) {
    setProbeMap((m) => ({ ...m, [id]: { testing: true } }));
    try {
      const res = await fetch("/api/ai-configs/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ configId: id }),
      });
      const data = await res.json();
      setProbeMap((m) => ({ ...m, [id]: data }));
    } catch {
      setProbeMap((m) => ({
        ...m,
        [id]: { reachable: false, authenticated: false, message: "测试请求异常" },
      }));
    }
  }

  return (
    <div
      className="ms-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="AI 创作工具"
      onClick={(e) => {
        if (e.target === e.currentTarget && !generating) onClose();
      }}
    >
      <div className="ms-modal">
        <header className="ms-modal-head">
          <div className="ms-modal-title">
            <RiSparkling2Line />
            <div>
              <strong>AI 创作工具</strong>
              <small>机械制造图 · 真人漫画角色</small>
            </div>
          </div>
          <div className="ms-modal-tabs">
            <button data-active={tab === "generate"} onClick={() => setTab("generate")}>
              <RiSparkling2Line />
              AI 生成制造图
            </button>
            <button data-active={tab === "portrait"} onClick={() => setTab("portrait")}>漫画大头小人</button>
            <button data-active={tab === "modules"} onClick={() => setTab("modules")}>
              模组拼装 ({modulesList.length})
            </button>
            <button data-active={tab === "configs"} onClick={() => setTab("configs")}>
              <RiSettings3Line />
              大模型配置 ({configs.length})
            </button>
            <button data-active={tab === "prompts"} onClick={() => setTab("prompts")}>
              Prompt 工程参考
            </button>
          </div>
          <button
            className="ms-icon"
            aria-label="关闭弹窗"
            disabled={generating}
            onClick={onClose}
          >
            <RiCloseLine />
          </button>
        </header>

        {tab === "portrait" ? (
          <div className="ms-modal-body"><PortraitPanel action="加入制作台" apply={(bitmap,name,rig)=>{
            onPortrait(rig ? compilePortrait(rig.layers,rig.previewLines,0,rig.acting) : {
              canvas:{width:512,height:512},duration:2000,
              layers:[{id:"大头小人",type:"rect",part:"trace",fill:"#fff",bitmap,x:0,y:0,width:512,height:512}],
              animations:[{id:"轻跳",targets:["大头小人"],start:0,duration:2000,ease:"inOutSine",props:{y:{from:0,to:0,keyframes:[{at:45,value:-20}]}}}]
            },name);
            onClose();
          }}/></div>
        ) : tab === "generate" ? (
          <div className="ms-modal-body ms-paste-body">
            <div className="ms-ai-row">
              <label>
                <span>选用模型配置</span>
                <select
                  value={selectedConfigId}
                  onChange={(e) => setSelectedConfigId(e.target.value)}
                >
                  <option value="">自动解析（默认项 → 最高优先级）</option>
                  {configs.map((c) => (
                    <option key={c.id} value={c.id} disabled={!c.isActive}>
                      {c.name} [{c.models[0]}] {c.credential.configured ? "✓" : "⚠ 未设环境变量"}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="ms-ai-presets">
              <span>参考机械构造示例：</span>
              <div>
                {PRESET_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(item)}
                  >
                    {item.split("，")[0]}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              className="ms-paste-input"
              style={{ minHeight: 160 }}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="描述你想生成的复杂机械构造，例如：双缸水平对置发动机剖面图，包含气缸体、活塞、连杆、曲轴与点火脉冲..."
            />

            {genError && (
              <div className="ms-source-problem" role="status">
                <span>生成失败 · {genError}</span>
              </div>
            )}

            {genMeta && (
              <div className="ms-ai-ok">
                已由 {genMeta.provider} / {genMeta.model} 生成完成
              </div>
            )}

            {pendingResult && (
              <div
                className="ms-ai-cfg-card"
                style={{
                  borderColor: "#4c8bf5",
                  background: "rgba(76, 139, 245, 0.08)",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <div>
                    <strong style={{ fontSize: "13px" }}>生成完成，是否加载到当前项目？</strong>
                    <div style={{ fontSize: "12px", opacity: 0.8, marginTop: "2px" }}>
                      图层数：{pendingResult.doc?.layers?.length ?? 0} · 动效数：
                      {pendingResult.doc?.animations?.length ?? 0} · 模型：
                      {pendingResult.meta?.model || "默认"}
                      {pendingResult.meta?.compactFallback ? "（主请求超 120s，已降级为简洁版）" : ""}
                      {pendingResult.meta?.repaired ? "（已自动修复 JSON）" : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="ms-ai-fetch-btn"
                      onClick={() => setPendingResult(null)}
                    >
                      暂不加载
                    </button>
                    <button
                      type="button"
                      className="ms-tpl-load"
                      onClick={() => {
                        onApplyDoc(pendingResult.doc, pendingResult.title);
                        setPendingResult(null);
                        onClose();
                      }}
                    >
                      加载到当前项目
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="ms-paste-foot">
              <button disabled={generating} onClick={onClose}>
                取消
              </button>
              <button
                className="ms-tpl-load"
                disabled={generating || !prompt.trim()}
                onClick={handleGenerate}
              >
                <RiPlayCircleLine />
                {generating ? "正在构建 L0–L3 制造图…" : "AI 生成并载入工作台"}
              </button>
            </div>
          </div>
        ) : tab === "modules" ? (
          <div className="ms-modal-body ms-paste-body" style={{ gap: "12px" }}>
            <div className="ms-ai-presets">
              <span>1. 模组库（预置模组 + AI 生成的可复用模组，点击加入拼装）</span>
              {moduleFilter.controls}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px", marginTop: "6px" }}>
                {moduleFilter.matches.map((m) => (
                  <div key={m.type} className="ms-ai-cfg-card" style={{ gap: "6px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                      {m.builtin && <ModuleThumbnail mod={PRESET_MODULES.find(p => p.type === m.type)}/>}
                      <strong style={{ fontSize: "12px" }}>{m.name}</strong>
                      <span className="ms-ai-badge">{m.builtin ? "内置" : "AI模组"}</span>
                    </div>
                    <div style={{ fontSize: "11px", opacity: 0.75 }}>{m.description}</div>
                    <button
                      type="button"
                      className="ms-ai-fetch-btn"
                      onClick={() =>
                        setPlacements((prev) => [
                          ...prev,
                          { type: m.type, params: { ...(m.defaultParams || { x: 540, y: 260 }) } },
                        ])
                      }
                    >
                      + 加入拼装
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="ms-ai-cfg-card" style={{ gap: "8px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: "12px" }}>2. 当前拼装清单 ({placements.length} 个)</strong>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className="ms-ai-fetch-btn"
                    onClick={() => setPlacements([])}
                    disabled={placements.length === 0}
                  >
                    清空
                  </button>
                  <button
                    type="button"
                    className="ms-tpl-load"
                    onClick={handleComposeModules}
                    disabled={placements.length === 0 || moduleBusy}
                  >
                    {moduleBusy ? "合成中…" : "合成并预览"}
                  </button>
                </div>
              </div>
              {placements.length > 0 && (
                <div className="ms-placements">
                  {placements.map((p,idx) => (
                    <PlacementRow key={p.type+"-"+idx} item={p}
                      name={modulesList.find(m=>m.type===p.type)?.name ?? p.type}
                      onRemove={() => setPlacements(prev => prev.filter((_,i)=>i!==idx))}
                      onChange={(key,value) => setPlacements(prev => prev.map((row,i) =>
                        i===idx ? {...row,params:{...row.params,[key]:value}} : row))}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="ms-ai-cfg-card" style={{ gap: "8px" }}>
              <strong style={{ fontSize: "12px" }}>3. 让 AI 生成新模组（自动加入上方模组库复用）</strong>
              <div className="ms-ai-models-row">
                <input
                  placeholder="描述单个部件，如：带散热片的伺服电机、行星减速器"
                  value={modulePrompt}
                  onChange={(e) => setModulePrompt(e.target.value)}
                />
                <button
                  type="button"
                  className="ms-tpl-load"
                  onClick={handleGenerateModule}
                  disabled={moduleBusy || !modulePrompt.trim()}
                  style={{ whiteSpace: "nowrap" }}
                >
                  {moduleBusy ? "生成中…" : "AI 生成新模组"}
                </button>
              </div>
              {moduleError && <div className="ms-ai-models-hint" style={{ color: "#ff8a8a" }}>{moduleError}</div>}
            </div>
          </div>
        ) : tab === "configs" ? (
          <div className="ms-modal-body ms-paste-body">
            <div className="ms-paste-tools">
              <span>凭证仅通过 env://VAR_NAME 在服务端解析，不返回明文密钥</span>
              <button
                onClick={() => {
                  setShowForm((v) => !v);
                  setCfgError("");
                }}
              >
                <RiAddLine />
                {showForm ? "收起表单" : "新增模型配置"}
              </button>
            </div>

            {cfgError && (
              <div className="ms-source-problem" role="status">
                <span>{cfgError}</span>
              </div>
            )}

            {showForm && (
              <form className="ms-ai-form" onSubmit={handleSaveConfig}>
                <input
                  required
                  disabled={Boolean(editingConfigId)}
                  placeholder="配置 ID (如 deepseek-v3)"
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value })}
                />
                <input
                  required
                  placeholder="展示名称"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <select
                  value={form.provider}
                  onChange={(e) => setForm({ ...form, provider: e.target.value })}
                >
                  {providers.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Base URL (https://...)"
                  value={form.baseUrl}
                  onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                />
                <input
                  required={!editingConfigId}
                  placeholder={
                    editingConfigId
                      ? "凭证/Key（留空保持不变，填写则更新）"
                      : "凭证引用 (如 env://OPENAI_API_KEY 或直接填 Key)"
                  }
                  value={form.credentialRef}
                  onChange={(e) => setForm({ ...form, credentialRef: e.target.value })}
                />
                <div className="ms-ai-models-field">
                  <div className="ms-ai-models-row">
                    <input
                      required
                      placeholder="模型列表 (逗号分隔，可手动输入或点击右侧拉取)"
                      value={form.models}
                      onChange={(e) => setForm({ ...form, models: e.target.value })}
                    />
                    <button
                      type="button"
                      className="ms-ai-fetch-btn"
                      onClick={handleFetchModels}
                      disabled={fetchingModels}
                    >
                      {fetchingModels ? "拉取中…" : "拉取模型"}
                    </button>
                  </div>
                  {fetchModelsMsg && <div className="ms-ai-models-hint">{fetchModelsMsg}</div>}
                  {fetchedModels.length > 0 && (
                    <div className="ms-ai-models-chips">
                      {fetchedModels.map((m) => {
                        const selected = form.models
                          .split(",")
                          .map((s) => s.trim())
                          .includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            className="ms-ai-model-chip"
                            data-selected={String(selected)}
                            onClick={() => toggleModelInForm(m)}
                          >
                            {selected ? `✓ ${m}` : `+ ${m}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <input
                  type="number"
                  placeholder="优先级"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                />
                <label className="ms-ai-check">
                  <input
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  />
                  设为默认
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button type="submit" className="ms-tpl-load">
                    {editingConfigId ? "更新配置" : "保存配置"}
                  </button>
                  {editingConfigId && (
                    <button type="button" onClick={handleCancelForm}>
                      取消编辑
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="ms-ai-cfg-list">
              {configs.map((c) => {
                const probe = probeMap[c.id];
                return (
                  <div className="ms-ai-cfg-card" key={c.id}>
                    <div className="ms-ai-cfg-main">
                      <div>
                        <strong>{c.name}</strong>
                        <code>
                          {c.provider} · {c.models.join(", ")} · P{c.priority}
                        </code>
                        <small>
                          {c.baseUrl} · {c.credential.display}{" "}
                          {c.credential.configured ? "(环境变量已就绪)" : "(未检测到环境变量)"}
                        </small>
                      </div>
                      <div className="ms-ai-cfg-actions">
                        {c.isDefault && <span className="ms-ai-badge">默认</span>}
                        <button onClick={() => handleStartEdit(c)} title="编辑配置">
                          编辑
                        </button>
                        <button onClick={() => handleTestConfig(c.id)} title="连通性测试">
                          <RiPulseLine />
                          {probe?.testing ? "测试中…" : "测试"}
                        </button>
                        {!c.isDefault && (
                          <button onClick={() => handlePatchConfig(c.id, { isDefault: true })}>
                            <RiCheckLine />
                            设为默认
                          </button>
                        )}
                        <button
                          onClick={() => handlePatchConfig(c.id, { isActive: !c.isActive })}
                        >
                          {c.isActive ? "停用" : "启用"}
                        </button>
                        <button
                          onClick={() => handleDeleteConfig(c.id)}
                          aria-label={`删除 ${c.name}`}
                        >
                          <RiDeleteBinLine />
                        </button>
                      </div>
                    </div>
                    {probe && !probe.testing && (
                      <div
                        className="ms-ai-probe"
                        data-ok={String(Boolean(probe.reachable && probe.authenticated))}
                      >
                        {probe.message}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="ms-modal-body ms-paste-body" style={{ gap: "14px" }}>
            <div className="ms-ai-presets">
              <span>1. 精度档位控制（点击可追加到当前生成提示词）：</span>
              <div style={{ display: "grid", gap: "8px", marginTop: "6px" }}>
                {PRECISION_LEVELS.map((lv) => (
                  <div
                    key={lv.id}
                    className="ms-ai-cfg-card"
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}
                  >
                    <div>
                      <strong style={{ fontSize: "12px" }}>{lv.label}</strong>
                      <div style={{ fontSize: "11px", opacity: 0.75 }}>{lv.desc}</div>
                    </div>
                    <button
                      type="button"
                      className="ms-ai-fetch-btn"
                      onClick={() => {
                        setPrompt((prev) => (prev.trim() ? `${prev.trim()}\n${lv.snippet}` : lv.snippet));
                        setTab("generate");
                      }}
                    >
                      填入生成框
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="ms-ai-presets">
              <span>2. 多轮迭代与 Anime.js 动效 Prompt 模板：</span>
              <div style={{ display: "grid", gap: "8px", marginTop: "6px" }}>
                {PROMPT_TEMPLATES.map((tpl, idx) => (
                  <div key={idx} className="ms-ai-cfg-card" style={{ gap: "6px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <div>
                        <strong style={{ fontSize: "12px" }}>{tpl.title}</strong>
                        <div style={{ fontSize: "11px", opacity: 0.75 }}>{tpl.desc}</div>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          className="ms-ai-fetch-btn"
                          onClick={() => navigator.clipboard?.writeText(tpl.content)}
                        >
                          复制
                        </button>
                        <button
                          type="button"
                          className="ms-ai-fetch-btn"
                          onClick={() => {
                            setPrompt(tpl.content);
                            setTab("generate");
                          }}
                        >
                          填入生成框
                        </button>
                      </div>
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        padding: "8px",
                        borderRadius: "5px",
                        background: "#141618",
                        fontSize: "11px",
                        whiteSpace: "pre-wrap",
                        opacity: 0.9,
                      }}
                    >
                      {tpl.content}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
