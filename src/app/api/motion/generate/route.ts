import { NextResponse } from "next/server";
import { AIProviderError } from "@/lib/ai/adapters/openai-compatible";
import { generateBlueprintFromPrompt } from "@/lib/ai/blueprint-generator";

export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const prompt = String(body.prompt ?? "").trim();
    if (!prompt) {
      return NextResponse.json({ error: "请输入机械构造描述提示词" }, { status: 400 });
    }
    if (prompt.length > 4000) {
      return NextResponse.json({ error: "提示词长度不能超过 4000 字" }, { status: 400 });
    }

    const result = await generateBlueprintFromPrompt({
      prompt,
      configId: body.configId ? String(body.configId) : undefined,
      model: body.model ? String(body.model) : undefined,
      signal: request.signal,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return NextResponse.json(
        { error: err.normalized.message, code: err.normalized.code },
        { status: err.normalized.httpStatus && err.normalized.httpStatus >= 400 ? 502 : 500 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI 生成制造图失败" },
      { status: 400 },
    );
  }
}
