import { randomUUID } from "node:crypto";
import { geminiAdapter } from "./adapters/gemini";
import { AIProviderError, openAICompatibleAdapter } from "./adapters/openai-compatible";
import { fileConfigRepository, resolveAIConfig } from "./config-store";
import { resolveCredential } from "./credentials";
import { AdapterRegistry } from "./registry";
import type { ProbeResult, TextRequest, TextResult } from "./types";

const registry = new AdapterRegistry();
registry.register("text", openAICompatibleAdapter);
registry.register("text", geminiAdapter);

export function getTextProviders(): string[] {
  return registry.listProviders("text");
}

export async function generateText(
  request: TextRequest,
  options?: { configId?: string; model?: string; timeoutMs?: number; signal?: AbortSignal },
): Promise<TextResult & { configId: string; provider: string; model: string; requestId: string }> {
  const requestId = randomUUID();
  const config = await resolveAIConfig(fileConfigRepository, "text", options?.configId);
  const model = options?.model?.trim() || config.models[0];
  if (!model) {
    throw new Error(`配置 ${config.id} 未指定可用模型`);
  }

  const adapter = registry.get("text", config.provider);
  const credential = resolveCredential(config.credentialRef);

  const configTimeoutMs =
    typeof config.settings?.timeoutMs === "number" && config.settings.timeoutMs > 0
      ? config.settings.timeoutMs
      : 180_000;
  const timeoutMs = options?.timeoutMs
    ? Math.max(configTimeoutMs, options.timeoutMs)
    : configTimeoutMs;

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (options?.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const result = await adapter.generate(
      { config, model, credential, requestId, signal: controller.signal },
      request,
    );
    console.info("[ai.text.completed]", {
      requestId,
      configId: config.id,
      provider: config.provider,
      model,
      durationMs: Date.now() - startedAt,
      usage: result.usage,
    });
    return {
      ...result,
      configId: config.id,
      provider: config.provider,
      model,
      requestId,
    };
  } catch (err) {
    const normalized =
      err instanceof AIProviderError
        ? err.normalized
        : {
            code: "UNKNOWN",
            message: err instanceof Error ? err.message : "AI 请求失败",
            retryable: false,
            provider: config.provider,
          };
    console.warn("[ai.text.failed]", {
      requestId,
      configId: config.id,
      provider: config.provider,
      model,
      durationMs: Date.now() - startedAt,
      code: normalized.code,
    });
    throw err;
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener("abort", onExternalAbort);
  }
}

export async function testAIConfig(configId: string): Promise<ProbeResult & { configId: string }> {
  const config = await resolveAIConfig(fileConfigRepository, "text", configId);
  const adapter = registry.get("text", config.provider);
  const credential = resolveCredential(config.credentialRef);
  const model = config.models[0];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const result = await adapter.probe({
      config,
      model,
      credential,
      requestId: randomUUID(),
      signal: controller.signal,
    });
    return { ...result, configId: config.id };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchProviderModels(input: {
  provider: string;
  baseUrl: string;
  credentialRef: string;
}): Promise<string[]> {
  let base = input.baseUrl.trim().replace(/\/+$/, "");
  if (!base) {
    throw new Error("请先填写 Base URL");
  }
  base = base.replace(/\/(chat\/completions|models)$/i, "");
  const credential = resolveCredential(input.credentialRef.trim());
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  const candidates =
    input.provider === "gemini"
      ? Array.from(new Set([`${base}/models`, `${base}/v1beta/models`]))
      : Array.from(new Set([`${base}/models`, `${base}/v1/models`]));

  const headers: Record<string, string> =
    input.provider === "gemini"
      ? { "x-goog-api-key": credential }
      : { Authorization: `Bearer ${credential}` };

  try {
    let lastStatus = 0;
    for (const url of candidates) {
      const res = await fetch(url, {
        method: "GET",
        headers,
        signal: controller.signal,
      });
      lastStatus = res.status;
      if (res.status === 404) {
        continue;
      }
      if (!res.ok) {
        throw new Error(`拉取模型列表失败（HTTP ${res.status}）`);
      }

      if (input.provider === "gemini") {
        const data = (await res.json()) as {
          models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
        };
        const models = (data.models ?? [])
          .filter(
            (m) =>
              !m.supportedGenerationMethods?.length ||
              m.supportedGenerationMethods.includes("generateContent"),
          )
          .map((m) => (m.name ?? "").replace(/^models\//, "").trim())
          .filter(Boolean);
        return Array.from(new Set(models));
      }

      const data = (await res.json()) as {
        data?: Array<{ id?: string }>;
      };
      const models = (data.data ?? []).map((m) => (m.id ?? "").trim()).filter(Boolean);
      return Array.from(new Set(models));
    }

    throw new Error(
      lastStatus === 404
        ? "该端点不支持自动拉取模型列表（HTTP 404），请手动输入模型名称"
        : `拉取模型列表失败（HTTP ${lastStatus}）`,
    );
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("拉取模型列表超时，请手动输入");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
