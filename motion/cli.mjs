import { readFile, writeFile } from "node:fs/promises";
import { toRemotionTSX } from "./core.mjs";

try {
  const [, , input, output] = process.argv;
  if (!input || !output) throw new Error("用法：node motion/cli.mjs motion.json Video.tsx");
  const component = toRemotionTSX(JSON.parse(await readFile(input, "utf8")));
  await writeFile(output, component);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
