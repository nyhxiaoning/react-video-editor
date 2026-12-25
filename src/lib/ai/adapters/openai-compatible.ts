import type {
  NormalizedProviderError,
  ProbeResult,
  ProviderCapabilities,
  ProviderContext,
  ProviderErrorCode,
  TextProviderAdapter,
  TextRequest,
  TextResult,
} from "../types";

export class AIProviderError extends Error {
  readonly normalized: NormalizedProviderError;

  constructor(normalized: NormalizedProviderError) {
    super(normalized.message);
    this.name = "AIProviderError";
    this.normalized = normalized;
  }
}

export function mapHttpStatusToErrorCode(status: number): {
  code: ProviderErrorCode;
  retryable: boolean;
} {
  if (status === 400 || status === 422) return { code: "INVALID_REQUEST", retryable: false };
  if (status === 401) return { code: "AUTHENTICATION_FAILED", retryable: false };
  if (status === 403) return { code: "PERMISSION_DENIED", retryable: false };
  if (status === 404) return { code: "MODEL_NOT_FOUND", retryable: false };
  if (status === 429) return { code: "RATE_LIMITED", retryable: true };
  if (status >= 500) return { code: "UPSTREAM_UNAVAILABLE", retryable: true };
  return { code: "UNKNOWN", retryable: false };
}

export const openAICompatibleAdapter: TextProviderAdapter = {
  provider: "openai-compatible",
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
    const url = `${base}/chat/completions`;
    const body: Record<string, unknown> = {
      model: ctx.model,
      messages: request.messages.map(({ role, content, image }) => ({
        role,
        content: image ? [
          { type: "text", text: content },
          { type: "image_url", image_url: { url: `data:${image.mimeType};base64,${image.data}` } },
        ] : content,
      })),
      temperature: request.temperature ?? 0.35,
      max_tokens: request.maxTokens ?? 4096,
    };
    if (request.responseFormat === "json") {
      body.response_format = { type: "json_object" };
    }

    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ctx.credential}`,
        },
        body: JSON.stringify(body),
        signal: ctx.signal,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      throw new AIProviderError({
        code: isAbort ? "TIMEOUT" : "CONNECTION_FAILED",
        message: isAbort ? "上游模型请求超时或已取消" : "无法连接到上游模型端点",
        retryable: !isAbort,
        provider: this.provider,
      });
    }

    if (!res.ok) {
      const { code, retryable } = mapHttpStatusToErrorCode(res.status);
      throw new AIProviderError({
        code,
        message: `模型服务返回 HTTP ${res.status}`,
        retryable,
        provider: this.provider,
        httpStatus: res.status,
        providerRequestId: res.headers.get("x-request-id") ?? undefined,
      });
    }

    const data = (await res.json()) as {
      id?: string;
      choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const choice = data.choices?.[0];
    const text = choice?.message?.content ?? "";
    if (!text.trim()) {
      const reason = choice?.finish_reason ? `finish_reason: ${choice.finish_reason}` : "未知原因";
      const hint =
        choice?.finish_reason === "length"
          ? "，可能是 max_tokens 不足或推理过程耗尽了输出额度"
          : choice?.finish_reason === "content_filter"
            ? "，触发了上游内容安全过滤"
            : "";
      throw new AIProviderError({
        code: "UNKNOWN",
        message: `模型返回了空内容（${reason}${hint}）`,
        retryable: choice?.finish_reason !== "content_filter",
        provider: this.provider,
        providerRequestId: data.id,
      });
    }

    return {
      text,
      finishReason: data.choices?.[0]?.finish_reason,
      rawRequestId: data.id,
      usage: {
        inputTokens: data.usage?.prompt_tokens,
        outputTokens: data.usage?.completion_tokens,
      },
    };
  },

  async probe(ctx: ProviderContext): Promise<ProbeResult> {
    const base = ctx.config.baseUrl.replace(/\/+$/, "");
    try {
      const res = await fetch(`${base}/models`, {
        method: "GET",
        headers: { Authorization: `Bearer ${ctx.credential}` },
        signal: ctx.signal,
      });
      if (res.status === 401 || res.status === 403) {
        return {
          reachable: true,
          authenticated: false,
          httpStatus: res.status,
          message: `端点可达，但鉴权失败（HTTP ${res.status}）`,
        };
      }
      if (!res.ok) {
        return {
          reachable: true,
          authenticated: true,
          httpStatus: res.status,
          message: `端点可达，但模型列表接口返回 HTTP ${res.status}`,
        };
      }
      return {
        reachable: true,
        authenticated: true,
        modelAvailable: true,
        httpStatus: res.status,
        message: "连通性与鉴权校验通过",
      };
    } catch {
      return {
        reachable: false,
        authenticated: false,
        message: "网络不可达或连接超时",
      };
    }
  },
};
