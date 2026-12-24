import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isValidCredentialRef, maskCredentialRef } from "./credentials";
import type { AIServiceConfig, PublicAIServiceConfig, ServiceType } from "./types";

const CONFIG_PATH = path.join(process.cwd(), ".data", "ai-configs.json");
const VALID_SERVICE_TYPES: ServiceType[] = ["text", "image", "video", "audio"];

export interface ConfigRepository {
  findById(id: string): Promise<AIServiceConfig | null>;
  listActive(serviceType: ServiceType): Promise<AIServiceConfig[]>;
}

export function validateBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("baseUrl 不是有效的 URL");
  }
  const host = url.hostname.toLowerCase();
  const isLocalhost = host === "localhost" || host === "127.0.0.1";
  if (url.protocol === "http:" && !isLocalhost) {
    throw new Error("非本地调试环境仅允许使用 https:// 协议的 baseUrl");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("仅支持 https://（或本地 http://localhost）协议");
  }
  if (
    host === "169.254.169.254" ||
    host.startsWith("169.254.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error("baseUrl 不允许指向内网或元数据保留地址");
  }
  return url.toString().replace(/\/+$/, "");
}

function defaultSeedConfigs(): AIServiceConfig[] {
  const now = new Date().toISOString();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  return [
    {
      id: "text-openai-primary",
      serviceType: "text",
      provider: "openai-compatible",
      name: "OpenAI / 兼容网关 (主文本)",
      baseUrl: process.env.AI_TEXT_BASE_URL?.trim() || "https://api.openai.com/v1",
      credentialRef: "env://OPENAI_API_KEY",
      models: [process.env.AI_TEXT_MODEL?.trim() || "gpt-4o"],
      priority: 100,
      isDefault: !hasGemini,
      isActive: true,
      settings: { timeoutMs: 60_000 },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "text-gemini-primary",
      serviceType: "text",
      provider: "gemini",
      name: "Google Gemini (直连)",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      credentialRef: "env://GEMINI_API_KEY",
      models: ["gemini-2.5-flash", "gemini-2.5-pro"],
      priority: 90,
      isDefault: hasGemini,
      isActive: true,
      settings: { timeoutMs: 60_000 },
      createdAt: now,
      updatedAt: now,
    },
  ];
}

async function readStore(): Promise<AIServiceConfig[]> {
  try {
    const raw = await readFile(CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as AIServiceConfig[];
  } catch {
    // Seed initial file if missing or unreadable.
  }
  const seed = defaultSeedConfigs();
  await writeStore(seed);
  return seed;
}

async function writeStore(configs: AIServiceConfig[]): Promise<void> {
  await mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  await writeFile(CONFIG_PATH, JSON.stringify(configs, null, 2) + "\n", "utf8");
}

export function toPublicConfig(config: AIServiceConfig): PublicAIServiceConfig {
  return {
    ...config,
    credential: maskCredentialRef(config.credentialRef),
  };
}

export async function listConfigs(serviceType?: ServiceType): Promise<AIServiceConfig[]> {
  const all = await readStore();
  return serviceType ? all.filter((c) => c.serviceType === serviceType) : all;
}

export async function findConfigById(id: string): Promise<AIServiceConfig | null> {
  const all = await readStore();
  return all.find((c) => c.id === id) ?? null;
}

export const fileConfigRepository: ConfigRepository = {
  findById: findConfigById,
  async listActive(serviceType: ServiceType) {
    const all = await listConfigs(serviceType);
    return all.filter((c) => c.isActive);
  },
};

export async function resolveAIConfig(
  repository: ConfigRepository,
  serviceType: ServiceType,
  explicitConfigId?: string,
): Promise<AIServiceConfig> {
  if (explicitConfigId) {
    const explicit = await repository.findById(explicitConfigId);
    if (!explicit || !explicit.isActive) {
      throw new Error(`指定的 AI 配置不存在或未启用: ${explicitConfigId}`);
    }
    if (explicit.serviceType !== serviceType) {
      throw new Error(`AI 配置类型不匹配，期望 ${serviceType}`);
    }
    return explicit;
  }

  const active = await repository.listActive(serviceType);
  const defaults = active.filter((c) => c.isDefault);
  if (defaults.length > 1) {
    throw new Error(`服务类型 ${serviceType} 存在多个活动默认配置`);
  }
  if (defaults[0]) return defaults[0];

  const prioritized = [...active].sort((left, right) => {
    if (right.priority !== left.priority) return right.priority - left.priority;
    return left.id.localeCompare(right.id);
  });
  if (prioritized[0]) return prioritized[0];

  throw new Error(`没有可用的 ${serviceType} AI 服务配置`);
}

export async function upsertConfig(
  input: Partial<AIServiceConfig> & {
    id: string;
    serviceType: ServiceType;
    provider: string;
    name: string;
    baseUrl: string;
    credentialRef: string;
    models: string[];
  },
  supportedProviders: string[],
): Promise<AIServiceConfig> {
  if (!VALID_SERVICE_TYPES.includes(input.serviceType)) {
    throw new Error(`不支持的服务类型: ${input.serviceType}`);
  }
  const provider = input.provider.trim().toLowerCase();
  if (!supportedProviders.includes(provider)) {
    throw new Error(`未注册的 Provider: ${provider}`);
  }
  const id = input.id.trim();
  if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(id)) {
    throw new Error("配置 ID 须为 2–64 位小写字母、数字、中划线或下划线");
  }
  const baseUrl = validateBaseUrl(input.baseUrl);
  if (!isValidCredentialRef(input.credentialRef)) {
    throw new Error("凭证不能为空（支持 env://VAR_NAME 或直接填写 API Key）");
  }
  const models = [...new Set(input.models.map((m) => m.trim()).filter(Boolean))];
  if (!models.length) {
    throw new Error("models 至少需要包含一个有效模型 ID");
  }

  const all = await readStore();
  const now = new Date().toISOString();
  const idx = all.findIndex((c) => c.id === id);
  const isDefault = Boolean(input.isDefault);
  const isActive = input.isActive ?? true;

  if (isDefault && isActive) {
    for (const item of all) {
      if (item.serviceType === input.serviceType && item.id !== id) {
        item.isDefault = false;
      }
    }
  }

  const next: AIServiceConfig = {
    id,
    serviceType: input.serviceType,
    provider,
    name: input.name.trim() || id,
    baseUrl,
    credentialRef: input.credentialRef.trim(),
    models,
    priority: Number.isFinite(input.priority) ? Number(input.priority) : 50,
    isDefault,
    isActive,
    settings:
      input.settings && typeof input.settings === "object" && !Array.isArray(input.settings)
        ? input.settings
        : {},
    createdAt: idx >= 0 ? all[idx].createdAt : now,
    updatedAt: now,
  };

  if (idx >= 0) all[idx] = next;
  else all.push(next);

  await writeStore(all);
  return next;
}

export async function deleteConfig(id: string): Promise<boolean> {
  const all = await readStore();
  const next = all.filter((c) => c.id !== id);
  if (next.length === all.length) return false;
  await writeStore(next);
  return true;
}
