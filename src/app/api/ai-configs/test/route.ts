import { NextResponse } from "next/server";
import { testAIConfig } from "@/lib/ai/service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const configId = String(body.configId ?? "").trim();
    if (!configId) {
      return NextResponse.json({ error: "缺少 configId" }, { status: 400 });
    }
    const result = await testAIConfig(configId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        reachable: false,
        authenticated: false,
        message: err instanceof Error ? err.message : "连通性测试失败",
      },
      { status: 400 },
    );
  }
}
