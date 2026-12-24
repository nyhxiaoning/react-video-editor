import type { ServiceType, TextProviderAdapter } from "./types";

export class AdapterRegistry {
  private readonly adapters = new Map<string, TextProviderAdapter>();

  register(serviceType: ServiceType, adapter: TextProviderAdapter): void {
    const key = this.key(serviceType, adapter.provider);
    if (this.adapters.has(key)) {
      throw new Error(`Adapter already registered: ${key}`);
    }
    this.adapters.set(key, adapter);
  }

  get(serviceType: ServiceType, provider: string): TextProviderAdapter {
    const key = this.key(serviceType, provider);
    const adapter = this.adapters.get(key);
    if (!adapter) {
      throw new Error(`Unsupported AI provider: ${key}`);
    }
    return adapter;
  }

  listProviders(serviceType: ServiceType): string[] {
    const prefix = `${serviceType}:`;
    return [...this.adapters.keys()]
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length));
  }

  private key(serviceType: ServiceType, provider: string): string {
    return `${serviceType}:${provider.trim().toLowerCase()}`;
  }
}
