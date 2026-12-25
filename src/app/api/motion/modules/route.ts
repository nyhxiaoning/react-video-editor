import { NextResponse } from "next/server";
import { composeModulesDoc, PRESET_MODULES } from "../../../../../motion/modules.mjs";
import { generateSingleModule, loadCustomModules } from "@/lib/ai/module-generator";

export async function GET() {
  const customModules = await loadCustomModules();
  const builtins = PRESET_MODULES.map((m) => ({
    type: m.type,
    category: m.category || "其他",
    name: m.name,
    description: m.description,
    builtin: true,
    defaultParams: m.defaultParams,
  }));
  return NextResponse.json({
    modules: [...builtins, ...customModules],
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body.action || "compose");

    if (action === "generate") {
      const prompt = String(body.prompt || "").trim();
      if (!prompt) {
        return NextResponse.json({ error: "请输入要生成的模组描述" }, { status: 400 });
      }
      const res = await generateSingleModule({
        prompt,
        configId: body.configId ? String(body.configId) : undefined,
        signal: request.signal,
      });
      return NextResponse.json(res);
    }

    const placements = Array.isArray(body.placements) ? body.placements : [];
    if (placements.length === 0) {
      return NextResponse.json({ error: "请至少选择一个模组进行拼装" }, { status: 400 });
    }
    const customModules = await loadCustomModules();
    const doc = composeModulesDoc(placements, customModules, {
      duration: Number(body.duration || 4800),
    });
    return NextResponse.json({ doc });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "模组操作失败" },
      { status: 400 },
    );
  }
}
