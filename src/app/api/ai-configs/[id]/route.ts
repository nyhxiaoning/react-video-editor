import { NextResponse } from "next/server";
import { deleteConfig, findConfigById, toPublicConfig, upsertConfig } from "@/lib/ai/config-store";
import { getTextProviders } from "@/lib/ai/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const existing = await findConfigById(id);
    if (!existing) {
      return NextResponse.json({ error: `未找到配置: ${id}` }, { status: 404 });
    }
    const body = await request.json();
    const saved = await upsertConfig(
      {
        ...existing,
        ...body,
        id: existing.id,
        serviceType: existing.serviceType,
        models: Array.isArray(body.models) ? body.models.map(String) : existing.models,
      },
      getTextProviders(),
    );
    return NextResponse.json({ config: toPublicConfig(saved) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "更新配置失败" },
      { status: 400 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const removed = await deleteConfig(id);
  if (!removed) {
    return NextResponse.json({ error: `未找到配置: ${id}` }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, id });
}
