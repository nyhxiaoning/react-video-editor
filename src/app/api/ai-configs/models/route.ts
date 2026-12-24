import { NextResponse } from "next/server";
import { fetchProviderModels } from "@/lib/ai/service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const provider = String(body.provider ?? "openai-compatible").trim();
    const baseUrl = String(body.baseUrl ?? "").trim();
    const credentialRef = String(body.credentialRef ?? "").trim();

    if (!baseUrl) {
      return NextResponse.json({ error: "请先填写 Base URL" }, { status: 400 });
    }
    if (!credentialRef) {
      return NextResponse.json({ error: "请先填写凭证引用" }, { status: 400 });
    }

    const models = await fetchProviderModels({ provider, baseUrl, credentialRef });
    return NextResponse.json({ models });
  } catch (err) {
    return NextResponse.json(
      {
        models: [],
        error: err instanceof Error ? err.message : "拉取模型列表失败，请手动输入",
      },
      { status: 400 },
    );
  }
}
