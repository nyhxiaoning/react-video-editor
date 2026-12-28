import JSON5 from "json5";
import { generateText } from "@/lib/ai/service";
import { listConfigs } from "@/lib/ai/config-store";
import { isCredentialConfigured } from "@/lib/ai/credentials";
import { genres, promptFor, decodePlan } from "../../../motion/comics/screenplay.mjs";
export const maxDuration = 200;
async function available() {
  return (await listConfigs("text"))
    .filter((c) => c.isActive && isCredentialConfigured(c.credentialRef) && c.models.length)
    .map((c) => ({
      id: c.id,
      name: c.name,
      host: new URL(c.baseUrl).host,
      models: c.models,
      default: c.isDefault,
    }));
}
export async function GET() {
  return Response.json({ configs: await available() });
}
function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
export async function POST(req: Request) {
  try {
    const {
      genre,
      text,
      previous,
      choices,
      lead,
      configId,
      model,
      memory = "",
      lockCast = false,
      lockedScene = "",
    } = await req.json();
    const single = genre === "单格";
    if (
      typeof memory !== "string" ||
      memory.length > 18000 ||
      typeof lockCast !== "boolean" ||
      typeof lockedScene !== "string" ||
      lockedScene.length > 60
    )
      return error("系列记忆或锁定设置无效");
    if (
      (!single && !genres.includes(genre)) ||
      typeof text !== "string" ||
      text.length > 2500 ||
      (genre === "续写"
        ? typeof previous !== "string" || !previous.trim() || previous.length > 6000
        : !single && !text.trim())
    )
      return error("请输入有效的创作素材");
    if (
      !Array.isArray(choices) ||
      choices.length < 1 ||
      choices.length > 60 ||
      !Number.isInteger(lead) ||
      lead < -1 ||
      lead >= choices.length
    )
      return error("角色列表无效");
    const cast = choices.map((c, i) => ({
      id: i,
      label: String(c?.label ?? "").slice(0, 24),
      type: String(c?.type ?? "").slice(0, 12),
      origin: String(c?.origin ?? "").slice(0, 8),
    }));
    const config = (await available()).find((c) => c.id === configId);
    if (!config?.models.includes(model)) return error("请先选择可用的文本模型");
    const content = JSON.stringify({
      类型: genre,
      系列记忆: memory,
      锁定场景: lockedScene || undefined,
      人物锁定: lockCast,
      素材: text,
      上话: genre === "续写" ? previous : undefined,
      指定主角: lead < 0 ? "自动" : lead,
      候选表: cast,
    });
    const result = await generateText(
      {
        messages: [
          { role: "system", content: promptFor(single, lockCast) },
          { role: "user", content },
        ],
        responseFormat: "json",
        maxTokens: 2400,
        temperature: 0.72,
      },
      { configId, model, signal: req.signal },
    );
    try {
      const raw = result.text;
      return Response.json(
        decodePlan(
          JSON5.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)),
          cast,
          lead,
          single,
          lockCast,
        ),
      );
    } catch {
      return error("模型返回的格数或人物不匹配，请重新生成。", 422);
    }
  } catch {
    return error("生成失败，请检查文本模型的连接、额度和 JSON 输出支持。", 502);
  }
}
