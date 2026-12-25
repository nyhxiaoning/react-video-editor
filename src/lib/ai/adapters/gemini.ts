import type {
  ProbeResult,
  ProviderCapabilities,
  ProviderContext,
  TextProviderAdapter,
  TextRequest,
  TextResult,
} from "../types";
import { AIProviderError, mapHttpStatusToErrorCode } from "./openai-compatible";

export const geminiAdapter: TextProviderAdapter = {
  provider: "gemini",
  capabilities: {
    serviceType: "text",
    modes: ["sync"],
    input: ["text", "image-base64"],
    output: ["json"],
    supportsIdempotencyKey: false,
    supportsCancellation: true,
    limits: { maxInputChars: 120_000 },
  } satisfies ProviderCapabilities,

  async generate(ctx: ProviderContext, request: TextRequest): Promise<TextResult> {
    const base = ctx.config.baseUrl.replace(/\/+$/, "");
    const model = encodeURIComponent(ctx.model);
    const url = `${base}/models/${model}:generateContent`;

    const systemParts = request.messages
      .filter((m) => m.role === "system")
      .map((m) => ({ text: m.content }));
    const contents = request.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }, ...(m.image ? [{ inlineData: m.image }] : [])],
      }));

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: request.temperature ?? 0.35,
        maxOutputTokens: request.maxTokens ?? 4096,
        ...(request.responseFormat === "json" ? { responseMimeType: "application/json" } : {}),
      },
    };
    if (systemParts.length) {
      body.systemInstruction = { parts: systemParts };
    }

    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": ctx.credential,
        },
        body: JSON.stringify(body),
        signal: ctx.signal,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      throw new AIProviderError({
        code: isAbort ? "TIMEOUT" : "CONNECTION_FAILED",
        message: isAbort ? "Gemini 请求超时或已取消" : "无法连接到 Gemini 端点",
        retryable: !isAbort,
        provider: this.provider,
      });
    }

    if (!res.ok) {
      const { code, retryable } = mapHttpStatusToErrorCode(res.status);
      throw new AIProviderError({
        code,
        message: `Gemini 服务返回 HTTP ${res.status}`,
        retryable,
        provider: this.provider,
        httpStatus: res.status,
      });
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
        finishReason?: string;
      }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };

    const candidate = data.candidates?.[0];
    const text =
      candidate?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("") ?? "";

    if (!text.trim()) {
      const reason = candidate?.finishReason ? `finishReason: ${candidate.finishReason}` : "未知原因";
      const hint =
        candidate?.finishReason === "MAX_TOKENS"
          ? "，可能是 maxOutputTokens 不足或推理耗尽了输出额度"
          : candidate?.finishReason === "SAFETY"
            ? "，触发了 Gemini 安全过滤"
            : "";
      throw new AIProviderError({
        code: "UNKNOWN",
        message: `Gemini 返回了空内容（${reason}${hint}）`,
        retryable: candidate?.finishReason !== "SAFETY",
        provider: this.provider,
      });
    }

    return {
      text,
      finishReason: data.candidates?.[0]?.finishReason,
      usage: {
        inputTokens: data.usageMetadata?.promptTokenCount,
        outputTokens: data.usageMetadata?.candidatesTokenCount,
      },
    };
  },

  async probe(ctx: ProviderContext): Promise<ProbeResult> {
    const base = ctx.config.baseUrl.replace(/\/+$/, "");
    try {
      const res = await fetch(`${base}/models/${encodeURIComponent(ctx.model)}`, {
        method: "GET",
        headers: { "x-goog-api-key": ctx.credential },
        signal: ctx.signal,
      });
      if (res.status === 401 || res.status === 403) {
        return {
          reachable: true,
          authenticated: false,
          httpStatus: res.status,
          message: `Gemini 端点可达，但鉴权失败（HTTP ${res.status}）`,
        };
      }
      if (res.status === 404) {
        return {
          reachable: true,
          authenticated: true,
          modelAvailable: false,
          httpStatus: res.status,
          message: `鉴权通过，但未找到模型 ${ctx.model}`,
        };
      }
      if (!res.ok) {
        return {
          reachable: true,
          authenticated: true,
          httpStatus: res.status,
          message: `Gemini 端点返回 HTTP ${res.status}`,
        };
      }
      return {
        reachable: true,
        authenticated: true,
        modelAvailable: true,
        httpStatus: res.status,
        message: "Gemini 连通性、鉴权与模型校验通过",
      };
    } catch {
      return {
        reachable: false,
        authenticated: false,
        message: "无法连接到 Gemini 端点或请求超时",
      };
    }
  },
};
