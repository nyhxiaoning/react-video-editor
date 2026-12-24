import { NextResponse } from "next/server";
import { listConfigs, toPublicConfig, upsertConfig } from "@/lib/ai/config-store";
import { getTextProviders } from "@/lib/ai/service";
import type { ServiceType } from "@/lib/ai/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const serviceType = searchParams.get("serviceType") as ServiceType | null;
  const configs = await listConfigs(serviceType ?? undefined);
  return NextResponse.json({
    providers: getTextProviders(),
    configs: configs.map(toPublicConfig),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const saved = await upsertConfig(
      {
        id: String(body.id ?? ""),
        serviceType: (body.serviceType ?? "text") as ServiceType,
        provider: String(body.provider ?? ""),
        name: String(body.name ?? ""),
        baseUrl: String(body.baseUrl ?? ""),
        credentialRef: String(body.credentialRef ?? ""),
        models: Array.isArray(body.models) ? body.models.map(String) : [],
        priority: Number(body.priority ?? 50),
        isDefault: Boolean(body.isDefault),
        isActive: body.isActive ?? true,
        settings: body.settings,
      },
      getTextProviders(),
    );
    return NextResponse.json({ config: toPublicConfig(saved) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存配置失败" },
      { status: 400 },
    );
  }
}
