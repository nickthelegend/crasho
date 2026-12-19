// Run alongside preview on port 4183 and host on 8787. No software fallback by default.
import { launch as chrome, device } from "./gpu.mjs";
import { launch as software } from "../../game/tests/browser.mjs";
import { setTimeout as wait } from "node:timers/promises";
import { writeFileSync } from "node:fs";
const sw = process.argv.includes("--software");
const tag = sw ? "software" : "apple";
const b = sw
  ? await software()
  : await chrome([], !process.argv.includes("--headed"));
const url = "http://127.0.0.1:4183/";
const results = { version: b.version(), samples: [], errors: [] };
const save = () =>
  writeFileSync(tag + "-frames.json", JSON.stringify(results, null, 2) + "\n");
try {
  const p = await b.newPage();
  results.renderer = await device(p);
  console.log(results.renderer);
  if (
    !sw &&
    (!/Apple/i.test(results.renderer) || /SwiftShader/i.test(results.renderer))
  )
    throw Error("No Apple GPU renderer");
  p.on("pageerror", (e) => results.errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error")
      results.errors.push(e.text().replace(/token=\S+/gi, "token=[redacted]"));
  });
  p.on("websocket", (w) => {
    if (w.url().endsWith("/mm"))
      w.on("framereceived", ({ payload }) => {
        const m = JSON.parse(payload);
        if (m.type === "match") results.room = m.roomId;
        if (m.type === "over") results.over = m;
      });
  });
  async function profile(width, mode) {
    const v = await p.evaluate(async (mode) => {
      const gl = Array.from(document.querySelectorAll("canvas"))
        .map((e) => e.getContext("webgl2"))
        .find(Boolean);
      if (!gl) throw Error("No active game WebGL2");
      const renderer = gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
      const frames = [],
        start = performance.now();
      let last = 0;
      await new Promise((resolve) => {
        const frame = (t) => {
          if (last) frames.push(+(t - last).toFixed(3));
          last = t;
          if (t - start < 60000) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      const sorted = frames.slice().sort((a, b) => a - b);
      const q = (n) => sorted[Math.ceil(n * sorted.length) - 1];
      if (mode === "solo" && !document.querySelector("#coords"))
        throw Error("Solo match not visible");
      return {
        mode,
        renderer,
        width: innerWidth,
        height: innerHeight,
        dpr: devicePixelRatio,
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        seconds: (last - start) / 1000,
        visible: !document.hidden,
        medianFps: 1000 / q(0.5),
        p5Fps: 1000 / q(0.95),
        p95ms: q(0.95),
        worstMs: q(1),
        over33: frames.filter((x) => x > 33.5).length,
        over50: frames.filter((x) => x > 50).length,
        over100: frames.filter((x) => x > 100).length,
        frames,
      };
    }, mode);
    if (!sw && !/Apple/i.test(v.renderer))
      throw Error("Game renderer is not Apple GPU");
    if (v.width !== width) throw Error("Viewport mismatch");
    results.samples.push(v);
    console.log({ ...v, frames: v.frames.length });
    save();
  }
  const resize = (width) =>
    p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  for (const w of [390, 1440]) {
    await resize(w);
    await p.goto(url);
    await p.waitForSelector("#hero");
    await wait(4500);
    await profile(w, "title");
  }
  await p.click("[data-go=bots]");
  await p.click("[data-go=guest]");
  await p.waitForSelector('#coords:has-text(",")', {
    state: "attached",
    timeout: 100000,
  });
  for (const w of [1440, 390]) {
    await resize(w);
    await wait(3500);
    const run = profile(w, "solo");
    for (let i = 0; i < 6; i++) {
      await p.keyboard.down("w");
      await wait(3150);
      await p.keyboard.up("w");
      await p.keyboard.press("e");
      await wait(900);
      await p.keyboard.down("s");
      await wait(3100);
      await p.keyboard.up("s");
      await p.keyboard.press("e");
      await wait(1250);
    }
    await run;
    await p.screenshot({ path: tag + "-solo-" + w + ".png" });
  }
  for (let i = 0; i < 270 && !results.over; i++) await wait(1000);
  if (!results.over) throw Error("Settlement frame not received");
} finally {
  save();
  await b.close();
}
