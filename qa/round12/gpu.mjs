import { createRequire } from "node:module";
import { globSync, appendFileSync } from "node:fs";
const { chromium } = createRequire(
  new URL("../../game/package.json", import.meta.url),
)("playwright");
export const launch = (extra = [], headless = true, channel = "chrome") =>
  chromium.launch({
    ...(channel.includes("/") ? { executablePath: channel } : { channel }),
    headless,
    timeout: 12000,
    args: [
      "--enable-gpu",
      "--ignore-gpu-blocklist",
      "--enable-webgl",
      "--use-gl=angle",
      "--use-angle=metal",
      "--disable-extensions",
      ...extra,
    ],
  });
export const device = (p) =>
  p.evaluate(() => {
    const c = document.createElement("canvas").getContext("webgl2");
    if (!c) return "no WebGL2";
    const x = c.getExtension("WEBGL_debug_renderer_info");
    return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : "unknown renderer";
  });
export const single = ["--no-zygote", "--single-process", "--in-process-gpu"];
if (process.argv[1].endsWith("/gpu.mjs")) {
  const base = process.env.HOME + "/Library/Caches/ms-playwright/";
  const exe = globSync(
    base + "chromium_headless_shell-*/*/chrome-headless-shell",
  ).at(-1);
  const testing = globSync(
    base +
      "chromium-*/*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
  ).at(-1);
  for (const [args, headless, channel] of [
    [single, true, exe],
    [single, true, testing],
    [
      [
        ...single,
        "--disable-crash-reporter",
        "--disable-crashpad",
        "--disable-breakpad",
        "--noerrdialogs",
      ],
      true,
      "chrome",
    ],
    [single, false, exe],
  ]) {
    let b;
    const row = { args, headless, channel };
    try {
      b = await launch(args, headless, channel);
      const p = await b.newPage();
      row.version = b.version();
      row.renderer = await device(p);
    } catch (e) {
      row.error = [
        e.message.split("\n")[0],
        ...e.message
          .split("\n")
          .filter((l) =>
            /denied|not permitted|process did exit|exited|ERROR|FATAL|closed|timeout/i.test(
              l,
            ),
          )
          .map((l) => l.slice(0, 280))
          .slice(-6),
      ];
    } finally {
      await b?.close().catch(() => {});
    }
    console.log(JSON.stringify(row));
    appendFileSync("gpu-probe.jsonl", JSON.stringify(row) + "\n");
    if (/apple/i.test(row.renderer) && !/swiftshader/i.test(row.renderer))
      break;
  }
}
