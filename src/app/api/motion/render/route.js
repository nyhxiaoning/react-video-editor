import { execFile } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { toRemotionTSX } from "../../../../../motion/core.mjs";

export const runtime = "nodejs";
const exec = promisify(execFile);
const project = path.join(process.cwd(), "remotion-project");
const cli = path.join(project, "node_modules", "@remotion", "cli", "remotion-cli.js");

export async function POST(request) {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host || "") ||
    (origin && origin !== url.protocol + "//" + host)
  ) {
    return new Response("请在本机 localhost 工作台渲染 MP4，或下载 TSX 后使用 Remotion CLI。", {
      status: 403,
    });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response("需要 JSON 项目文件", { status: 415 });
  }
  let source, doc;
  try {
    doc = await request.json();
    source = toRemotionTSX(doc);
  } catch (err) {
    return new Response(err.message, { status: 400 });
  }
  try {
    await access(cli);
  } catch {
    return new Response("请先在 remotion-project 目录运行 npm ci 安装渲染依赖。", { status: 503 });
  }

  // Each request gets its own component and output; concurrent exports never edit the template.
  const job = await mkdtemp(path.join(project, ".render-"));
  try {
    await writeFile(path.join(job, "Video.tsx"), source);
    await writeFile(
      path.join(job, "index.tsx"),
      `import { Composition, registerRoot } from "remotion";
import { COMPOSITION, MotionVideo } from "./Video";
registerRoot(() => <Composition id="Motion" component={MotionVideo} {...COMPOSITION}/>);`,
    );
    const output = path.join(job, "motion.mp4");
    const args = [
      cli,
      "render",
      path.join(job, "index.tsx"),
      "Motion",
      output,
      "--codec=h264",
      "--concurrency=2",
    ];
    if (doc.canvas.width % 2 || doc.canvas.height % 2) args.push("--pixel-format=yuv444p");
    await exec(process.execPath, args, {
      cwd: project,
      timeout: 600000,
      signal: request.signal,
      maxBuffer: 8000000,
    });
    return new Response(await readFile(output), {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": 'attachment; filename="motion.mp4"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const detail = (err.stderr || err.message).trim().slice(-1000);
    return new Response("渲染失败：" + detail, { status: 500 });
  } finally {
    await rm(job, { recursive: true, force: true });
  }
}
