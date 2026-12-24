import JSON5 from "json5";
import { EASES, normalize } from "../../../motion/schema.mjs";
import { generateText } from "./service";

const SYSTEM_PROMPT = `你是一位资深机械工程 CAD 制图师与 Anime.js v4 动效架构师。
你的任务是根据用户的机械/工业构造描述，生成一份严格符合 Motion Studio JSON 规范的 1280×720 工程制造图动效 JSON。

必须严格遵守以下 JSON Schema 与物理/几何约束：
1. 顶层结构：
   {
     "canvas": { "width": 1280, "height": 720, "fps": 30, "background": "#0b1420" },
     "duration": 4800,
     "layers": [...],
     "animations": [...]
   }
2. 图层 (layers) 必须采用 L0~L3 四级精密设计层级（建议总图层数 32~55 个）：
   - L0-*: 图框外框、内框、参考网格线、中心基准轴线（低饱和度暗色系）
   - L1-*: 主体结构轮廓、外壳/内腔（通过外层大矩形/圆 + 内层底色矩形/圆实现线框剖面效果）
   - L2-*: 精密机械子部件（齿轮、叶片、螺栓、轴承、活塞、散热片、减震器、轮辐等）
   - L3-*: 工程尺寸标注线、参数文字说明、右下角工程图签框与图签文字
3. 每个 layer 仅支持 3 种 type：
   - "rect": { id, type: "rect", x, y, width, height, fill } (width/height 必须 >= 1)
   - "circle": { id, type: "circle", x, y, width, height, fill } (width/height 必须 >= 1)
   - "text": { id, type: "text", x, y, width, height, text, fontSize, color } (fontSize >= 1)
   - 所有 layer.id 必须全局唯一。
4. 每个 animation 格式：
   {
     "id": "唯一动效名称",
     "targets": ["已存在的layer.id", ...],
     "start": 0,
     "duration": 800,
     "ease": "outCubic",
     "props": {
       "x" | "y" | "rotate" | "scale" | "opacity": {
         "from": 0,
         "to": 1,
         "keyframes": [{ "at": 40, "value": 10, "ease": "inOutSine" }] // 可选，at 必须严格在 1~99 之间且递增
       }
     },
     "stagger": { "step": 50, "from": "first" | "last" | "center" } // 可选
   }
5. 严格规则：
   - ease 只能是：${EASES.join(", ")}。
   - targets 不能为空，不能有重复，且必须引用 layers 中存在的 id。
   - 最关键规则：**同一图层同一属性 (target, prop) 在所有 animations 中的时间段 [start + staggerOffset, start + staggerOffset + duration] 绝对不能重叠！**（后一段的 start 必须 >= 前一段所有目标的 end）。
   - 仅输出合法 JSON，不要输出任何解释或 Markdown 标记。`;

export function extractAndNormalizeBlueprint(rawText: string) {
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json5?|javascript)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  const parsed = JSON5.parse(cleaned);
  normalize(parsed);
  return parsed;
}

export async function generateBlueprintFromPrompt(options: {
  prompt: string;
  configId?: string;
  model?: string;
  signal?: AbortSignal;
}) {
  const userPrompt = `请为以下机械/工业构造生成一套高精细度 L0-L3 四级工程制造图动画 JSON（1280×720，包含装配入场 + 核心机械运转/动作演示 + 图签标注）：\n\n目标构造：${options.prompt.trim()}`;

  const compactSystemPrompt = `你是一位机械工程 CAD 制图师与 Anime.js v4 动效架构师。请为用户的机械构造生成一份【简洁版】Motion Studio JSON（1280×720，duration 3600ms）。
要求：
1. 总图层数控制在 14~20 个（L0 图框 4 个 + L1 主体轮廓 4~6 个 + L2 核心运动部件 4~6 个 + L3 标题图签 2~4 个）。
2. animations 控制在 4~8 段，仅保留核心入场与运转，同一图层同一属性时间段不能重叠。
3. 仅输出合法 JSON，不要输出任何解释或 Markdown 标记。`;

  let firstPass;
  let compactFallback = false;
  try {
    firstPass = await generateText(
      {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.35,
        maxTokens: 6144,
        responseFormat: "json",
      },
      { configId: options.configId, model: options.model, timeoutMs: 120_000, signal: options.signal },
    );
  } catch (err) {
    if (options.signal?.aborted) throw err;
    const errCode =
      err instanceof Error && "normalized" in err
        ? (err as { normalized?: { code?: string; retryable?: boolean } }).normalized?.code
        : undefined;
    const canRetry =
      err instanceof Error &&
      "normalized" in err &&
      Boolean((err as { normalized?: { retryable?: boolean } }).normalized?.retryable);

    if (errCode === "TIMEOUT") {
      compactFallback = true;
      firstPass = await generateText(
        {
          messages: [
            { role: "system", content: compactSystemPrompt },
            { role: "user", content: `请快速生成简洁版工程制造图 JSON：${options.prompt.trim()}` },
          ],
          temperature: 0.25,
          maxTokens: 2560,
          responseFormat: "json",
        },
        { configId: options.configId, model: options.model, timeoutMs: 60_000, signal: options.signal },
      );
    } else if (canRetry) {
      firstPass = await generateText(
        {
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.35,
          maxTokens: 8192,
          responseFormat: "json",
        },
        { configId: options.configId, model: options.model, timeoutMs: 120_000, signal: options.signal },
      );
    } else {
      throw err;
    }
  }

  try {
    const doc = extractAndNormalizeBlueprint(firstPass.text);
    return {
      doc,
      meta: {
        configId: firstPass.configId,
        provider: firstPass.provider,
        model: firstPass.model,
        requestId: firstPass.requestId,
        repaired: false,
        compactFallback,
      },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "JSON 校验失败";
    const repairPass = await generateText(
      {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
          { role: "assistant", content: firstPass.text },
          {
            role: "user",
            content: `你刚才输出的 JSON 未通过 Motion Studio Schema 校验，错误信息为：\n${reason}\n\n请修复该问题并重新输出完整合法的 JSON。`,
          },
        ],
        temperature: 0.15,
        maxTokens: 6144,
        responseFormat: "json",
      },
      {
        configId: firstPass.configId,
        model: firstPass.model,
        timeoutMs: 180_000,
        signal: options.signal,
      },
    );

    const doc = extractAndNormalizeBlueprint(repairPass.text);
    return {
      doc,
      meta: {
        configId: repairPass.configId,
        provider: repairPass.provider,
        model: repairPass.model,
        requestId: repairPass.requestId,
        repaired: true,
        compactFallback,
      },
    };
  }
}
