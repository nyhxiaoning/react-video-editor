import {
  fileConfigRepository,
  resolveAIConfig,
  validateBaseUrl,
  listConfigs,
} from "@/lib/ai/config-store";
import { resolveCredential, isCredentialConfigured } from "@/lib/ai/credentials";

export const maxDuration = 200;
export async function GET() {
  const configs = (await listConfigs("text"))
    .filter((c) => c.isActive && isCredentialConfigured(c.credentialRef))
    .map(({ id, name, models, provider, baseUrl }) => ({
      id,
      name,
      models,
      provider,
      host: new URL(baseUrl).host,
    }));
  return Response.json({ configs });
}
const fail = (error: string, status = 400) => Response.json({ error }, { status });
export async function POST(request: Request) {
  try {
    const { configId, model, prompt, image } = await request.json();
    if (
      !configId ||
      typeof configId !== "string" ||
      typeof model !== "string" ||
      !model.trim() ||
      model.length > 150 ||
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > 3000 ||
      typeof image !== "string" ||
      image.length > 5000000 ||
      !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image)
    )
      return fail("请选择配置、图像模型、有效照片并填写提示词。");
    const config = await resolveAIConfig(fileConfigRepository, "text", configId);
    const base = validateBaseUrl(config.baseUrl);
    const key = resolveCredential(config.credentialRef);
    const data = image.split(",")[1];
    const gemini = config.provider === "gemini";
    const options: RequestInit = {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(180000)]),
    };
    let url;
    if (gemini) {
      url = base + "/models/" + encodeURIComponent(model) + ":generateContent";
      options.headers = { "Content-Type": "application/json", "x-goog-api-key": key };
      options.body = JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }, { inlineData: { mimeType: "image/jpeg", data } }],
          },
        ],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      });
    } else if (config.provider === "openai-compatible") {
      url = base + "/images/edits";
      const form = new FormData();
      form.set("model", model);
      form.set("prompt", prompt);
      form.set(
        "image",
        new Blob([Uint8Array.from(Buffer.from(data, "base64"))], { type: "image/jpeg" }),
        "portrait.jpg",
      );
      options.headers = { Authorization: "Bearer " + key };
      options.body = form;
    } else return fail("此配置不支持照片生成。");
    const response = await fetch(url, options);
    if (!response.ok)
      return fail(
        "图像服务返回 " + response.status + "，请检查模型名称、图像编辑权限和额度。",
        502,
      );
    const result = await response.json();
    const bytes = gemini
      ? result.candidates?.[0]?.content?.parts?.find(
          (part: { inlineData?: unknown }) => part.inlineData,
        )?.inlineData?.data
      : result.data?.[0]?.b64_json;
    if (typeof bytes !== "string" || bytes.length > 24000000)
      return fail("没有收到可用图片，请使用支持图片输入和 Base64 图片输出的图像模型。", 502);
    const mime = bytes.startsWith("iVBOR")
      ? "png"
      : bytes.startsWith("/9j/")
        ? "jpeg"
        : bytes.startsWith("UklGR")
          ? "webp"
          : null;
    if (!mime) return fail("返回的图片格式不支持。", 502);
    return Response.json(
      { image: "data:image/" + mime + ";base64," + bytes },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return fail("图像生成失败或超时，请检查图像服务配置。", 502);
  }
}
