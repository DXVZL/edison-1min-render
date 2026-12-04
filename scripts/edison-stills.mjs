// usage: node scripts/edison-stills.mjs <composition> <outPrefix> <frame,frame,...> [scale]
//   e.g. node scripts/edison-stills.mjs EdisonShort out/edison/x_ 0,360,7560 0.5
//        node scripts/edison-stills.mjs EdisonClip01 out/edison/clip01_ 0,120,300 0.5
// Bundles once, GPU via ANGLE, jpeg. Uses the system Chrome (no download).
// Every bundle copies public/ into the temp dir: keep bundles on the big drive via
// REMOTION_TMP (defaults to <episode>/remotion-tmp).
import fs from "node:fs";
const TMP = process.env.REMOTION_TMP || "/home/hatch/workspace/youtube-shorts/lampu-edison-1879/remotion-tmp";
fs.mkdirSync(TMP, { recursive: true });
process.env.TEMP = process.env.TMP = TMP;
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [compId, prefix, frames, scale = "0.5"] = process.argv.slice(2);
if (!compId || !prefix || !frames) {
  console.error("usage: node scripts/edison-stills.mjs <composition> <outPrefix> <frame,frame,...> [scale]");
  process.exit(1);
}
const browserExecutable = process.env.CHROME_BIN || "/usr/bin/google-chrome";
const chromiumOptions = { gl: "swangle" }; // --use-gl=angle --use-angle=swiftshader (software GL);
// NOTE: gl "angle" does NOT work on this VM (Chrome 157: ANGLE looks for an X display
// and fails headless); "swangle" is the working software-GL backend. Keep in sync with
// the --gl=swangle flag in the render commands in RENDER-SETUP.md.
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: compId, browserExecutable, chromiumOptions });
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale),
    browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000, onBrowserLog });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
