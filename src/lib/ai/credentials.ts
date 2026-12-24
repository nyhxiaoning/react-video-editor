const ENV_PREFIX = "env://";

export function isEnvCredentialRef(ref: string): boolean {
  return typeof ref === "string" && ref.trim().startsWith(ENV_PREFIX);
}

export function isValidCredentialRef(ref: string): boolean {
  if (typeof ref !== "string") return false;
  const trimmed = ref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith(ENV_PREFIX)) {
    const varName = trimmed.slice(ENV_PREFIX.length);
    return /^[A-Z][A-Z0-9_]*$/.test(varName);
  }
  return true;
}

export function resolveCredential(credentialRef: string): string {
  const trimmed = typeof credentialRef === "string" ? credentialRef.trim() : "";
  if (!isValidCredentialRef(trimmed)) {
    throw new Error(`凭证格式无效，请使用 env://VAR_NAME 或直接填写 API Key`);
  }
  if (trimmed.startsWith(ENV_PREFIX)) {
    const varName = trimmed.slice(ENV_PREFIX.length);
    const value = process.env[varName];
    if (!value || !value.trim()) {
      throw new Error(`环境变量 ${varName} 未配置或为空，请在 .env.local 中设置后重试`);
    }
    return value.trim();
  }
  return trimmed;
}

export function isCredentialConfigured(credentialRef: string): boolean {
  if (!isValidCredentialRef(credentialRef)) return false;
  const trimmed = credentialRef.trim();
  if (trimmed.startsWith(ENV_PREFIX)) {
    const varName = trimmed.slice(ENV_PREFIX.length);
    return Boolean(process.env[varName]?.trim());
  }
  return true;
}

export function maskCredentialRef(credentialRef: string): {
  configured: boolean;
  display: string;
} {
  if (!isValidCredentialRef(credentialRef)) {
    return { configured: false, display: "invalid://***" };
  }
  const trimmed = credentialRef.trim();
  if (trimmed.startsWith(ENV_PREFIX)) {
    const varName = trimmed.slice(ENV_PREFIX.length);
    return {
      configured: Boolean(process.env[varName]?.trim()),
      display: `env://${varName}`,
    };
  }
  const masked =
    trimmed.length <= 8
      ? "****"
      : `${trimmed.slice(0, 4)}***${trimmed.slice(-4)}`;
  return {
    configured: true,
    display: `key://${masked}`,
  };
}
