import fs from "node:fs/promises";
import path from "node:path";
import JSON5 from "json5";
import { EASES, normalize } from "../../../motion/schema.mjs";
import { generateText } from "./service";

export interface CustomMotionModule {
  type: string;
  name: string;
  description: string;
  builtin: false;
  defaultParams: { x: number; y: number };
  layers: Array<Record<string, unknown>>;
  animations: Array<Record<string, unknown>>;
}

const DATA_FILE = path.join(process.cwd(), ".data", "motion-modules.json");

export async function loadCustomModules(): Promise<CustomMotionModule[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCustomModule(mod: CustomMotionModule): Promise<CustomMotionModule[]> {
  const list = await loadCustomModules();
  const filtered = list.filter((item) => item.type !== mod.type);
  const next = [mod, ...filtered];
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(next, null, 2), "utf8");
  return next;
}

const MODULE_SYSTEM_PROMPT = `你是一位机械工程 CAD 模组设计师与 Anime.js v4 动效师。
你的任务是生成一个【可复用的单个机械/动效模组】JSON，而不是整张画布。

严格遵守以下规范：
1. 输出 JSON 格式：
   {
     "type": "英文PascalCase模组标识，如 TurboFanModule",
     "name": "中文模组名称，如 涡轮风扇模组",
     "description": "一句话描述该模组功能",
     "layers": [...],
     "animations": [...]
   }
2. layers 控制在 4~10 个，所有坐标以 (0, 0) 为左上角/基准中心，宽高控制在 240×240 以内。
   仅支持 rect / circle / text 三种 type，width/height >= 1，id 在模组内唯一。
3. 每个 rect/circle 图层必须包含 id、type、x、y、width、height、fill；text 使用 text、fontSize、color。
4. animations 控制在 1~3 段，每段包含 id、targets（图层 id 数组）、start、duration、ease、props。
   props 仅支持 x、y、rotate、scale、opacity，每项格式为 {from: 数值, to: 数值, keyframes: [{at: 百分比, value: 数值, ease: 缓动}]}。
   x/y 是相对图层初始位置的位移，静止时为 0。keyframes 可省略，位置严格递增且在 0 和 100 之间。
   - ease 只能是：${EASES.join(", ")}。
   - 同一图层同一属性 (target, prop) 时间段不能重叠。
5. 仅输出合法 JSON，不要输出任何解释或 Markdown 标记。`;

export async function generateSingleModule(options: {
  prompt: string;
  configId?: string;
  signal?: AbortSignal;
}) {
  const result = await generateText(
    {
      messages: [
        { role: "system", content: MODULE_SYSTEM_PROMPT },
        {
          role: "user",
          content: `请生成一个可复用的机械/动效模组：${options.prompt.trim()}`,
        },
      ],
      temperature: 0.3,
      maxTokens: 2048,
      responseFormat: "json",
    },
    { configId: options.configId, timeoutMs: 60_000, signal: options.signal },
  );

  let cleaned = result.text.trim();
  const fenceMatch = cleaned.match(/```(?:json5?|javascript)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  const parsed = JSON5.parse(cleaned) as Partial<CustomMotionModule>;
  if (!parsed.layers?.length) {
    throw new Error("生成的模组缺少 layers");
  }

  const mod: CustomMotionModule = {
    type: String(parsed.type || `CustomModule_${Date.now()}`).replace(/[^a-zA-Z0-9_]/g, ""),
    name: String(parsed.name || options.prompt.trim().slice(0, 14)),
    description: String(parsed.description || options.prompt.trim()),
    builtin: false,
    defaultParams: { x: 540, y: 260 },
    layers: parsed.layers,
    animations: Array.isArray(parsed.animations) ? parsed.animations : [],
  };

  try {
    normalize({
      canvas: { width: 1280, height: 720, fps: 30, background: "#0b1420" },
      layers: mod.layers,
      animations: mod.animations,
    });
  } catch (error) {
    throw new Error(`生成的模组数据无效：${error instanceof Error ? error.message : String(error)}`);
  }
  await saveCustomModule(mod);
  return {
    module: mod,
    meta: {
      provider: result.provider,
      model: result.model,
    },
  };
}
