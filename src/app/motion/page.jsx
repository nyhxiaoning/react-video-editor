import { readFile } from "node:fs/promises";
import path from "node:path";
import Workspace from "./workspace";

export const metadata = { title: "Motion Studio · 动效工作台" };
export default async function Page() {
  const runtime = (
    await Promise.all(
      ["schema.mjs", "anime-runtime.mjs"].map((file) =>
        readFile(path.join(process.cwd(), "motion", file), "utf8"),
      ),
    )
  ).join("\n");
  return <Workspace runtimeSource={runtime} />;
}
