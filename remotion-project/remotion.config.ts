import { existsSync } from "node:fs";
import { Config } from "@remotion/cli/config";

const macChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser =
  process.env.REMOTION_BROWSER_EXECUTABLE ||
  (process.platform === "darwin" && existsSync(macChrome) ? macChrome : undefined);
if (browser) Config.setBrowserExecutable(browser);
