export type ServiceType = "text" | "image" | "video" | "audio";

export type GenerationStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"
  | "expired";

export type ProviderErrorCode =
  | "INVALID_REQUEST"
  | "AUTHENTICATION_FAILED"
  | "PERMISSION_DENIED"
  | "MODEL_NOT_FOUND"
  | "CONTENT_REJECTED"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "CONNECTION_FAILED"
  | "UPSTREAM_UNAVAILABLE"
  | "QUOTA_EXCEEDED"
  | "CANCELLED"
  | "UNKNOWN";

export interface NormalizedProviderError {
  code: ProviderErrorCode;
  message: string;
  retryable: boolean;
  provider: string;
  providerRequestId?: string;
  httpStatus?: number;
  retryAfterMs?: number;
}

export interface AIServiceConfig {
  id: string;
  serviceType: ServiceType;
  provider: string;
  name: string;
  baseUrl: string;
  credentialRef: string;
  models: string[];
  priority: number;
  isDefault: boolean;
  isActive: boolean;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAIServiceConfig extends Omit<AIServiceConfig, "credentialRef"> {
  credentialRef: string;
  credential: {
    configured: boolean;
    display: string;
  };
}

export interface ProviderCapabilities {
  serviceType: ServiceType;
  modes: Array<"sync" | "stream" | "poll" | "webhook">;
  input: Array<"text" | "image-url" | "image-base64" | "audio">;
  output: Array<"json" | "url" | "base64" | "binary" | "hex">;
  supportsIdempotencyKey: boolean;
  supportsCancellation: boolean;
  limits?: {
    maxInputChars?: number;
    maxConcurrentRequests?: number;
  };
}

export interface ProviderContext {
  config: AIServiceConfig;
  model: string;
  credential: string;
  requestId: string;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export interface TextRequest {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string; image?: { mimeType: "image/jpeg"; data: string } }>;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json";
}

export interface TextResult {
  text: string;
  finishReason?: string;
  usage?: { inputTokens?: number; outputTokens?: number };
  rawRequestId?: string;
}

export interface ProbeResult {
  reachable: boolean;
  authenticated: boolean;
  modelAvailable?: boolean;
  httpStatus?: number;
  message: string;
}

export interface TextProviderAdapter {
  readonly provider: string;
  readonly capabilities: ProviderCapabilities;
  generate(ctx: ProviderContext, request: TextRequest): Promise<TextResult>;
  probe(ctx: ProviderContext): Promise<ProbeResult>;
}
