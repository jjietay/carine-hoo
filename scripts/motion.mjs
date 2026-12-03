// Motion check for the home page: real wheel input from the pass to the carousel, a frame-by-frame log of
// the pass and carousel, and a video. Usage: node scripts/motion.mjs <out dir> [width] [height]
// Writes samples.json, motion.webm, and prints the largest per-frame steps (jerks) it finds.
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";
const [out = "motion", W = "1600", H = "900"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--hide-scrollbars", "--enable-gpu-rasterization"] });
const page = await browser.newPage();
await page.setViewport({ width: +W, height: +H, deviceScaleFactor: 1 });
const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
await page.goto("http://127.0.0.1:3220/", { waitUntil: "networkidle0" });
await page.evaluate(() => {
  window.__s = []; const rig = document.querySelector(".rig"), tr = document.querySelector(".track");
  const pass = document.querySelector(".pass"), strip = document.querySelector(".strip");
  const num = (str, re) => { const m = str.match(re); return m ? +m[1] : 0; };
  const loop = (t) => {
    const r = rig.style.transform;
    window.__s.push({ t: +t.toFixed(1), x: num(r, /translate3d\(([-\d.]+)px/), y: num(r, /, ([-\d.]+)px, 0/), a: num(r, /rotate\(([-\d.]+)deg/),
      tx: num(tr.style.transform, /translate3d\(([-\d.]+)px/), pb: pass.style.filter ? 1 : 0, sb: strip.style.filter ? 1 : 0,
      pbs: document.querySelector("#mb-pass feGaussianBlur").getAttribute("stdDeviation"), sy: Math.round(scrollY) });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
const rec = process.env.NOVIDEO ? { stop: async () => {} } : await page.screencast({ path: `${out}/motion.webm` });
await page.mouse.move(+W / 2, +H / 2);
await new Promise((r) => setTimeout(r, 2600));           // drop-in
for (let i = 0; i < 34; i++) { await page.mouse.wheel({ deltaY: 100 }); await new Promise((r) => setTimeout(r, 120)); } // mouse-wheel notches
await new Promise((r) => setTimeout(r, 2500));
for (let i = 0; i < 6; i++) { await page.mouse.wheel({ deltaY: 100 }); await new Promise((r) => setTimeout(r, 90)); }   // push the carousel
await new Promise((r) => setTimeout(r, 2000));
// cursor: a quick sweep
for (let i = 0; i <= 30; i++) await page.mouse.move(200 + i * 40, 300 + Math.sin(i / 4) * 150);
await new Promise((r) => setTimeout(r, 800));
await rec.stop();
const s = await page.evaluate(() => window.__s);
writeFileSync(`${out}/samples.json`, JSON.stringify(s));
// jerk report: second differences per frame (normalised to 60 fps)
const d2 = (k, skip) => { let worst = []; for (let i = 2; i < s.length; i++) {
  const a = s[i][k] - s[i - 1][k], b = s[i - 1][k] - s[i - 2][k];
  if (skip && (Math.abs(a) > skip || Math.abs(b) > skip)) continue; // carousel loop wrap
  worst.push([Math.abs(a - b), i, s[i].t]); } return worst.sort((p, q) => q[0] - p[0]).slice(0, 3).map(([v, i, t]) => `${v.toFixed(2)}@${(t / 1000).toFixed(2)}s`).join(" "); };
const dts = s.slice(1).map((p, i) => p.t - s[i].t); dts.sort((a, b) => a - b);
console.log(`frames ${s.length}, frame time median ${dts[dts.length >> 1].toFixed(1)}ms p95 ${dts[Math.floor(dts.length * .95)].toFixed(1)}ms`);
console.log(`pass x  jerk (px/frame²): ${d2("x")}`);
console.log(`pass y  jerk: ${d2("y")}`);
console.log(`pass angle jerk (deg/frame²): ${d2("a")}`);
console.log(`track x jerk: ${d2("tx", 1500)}`);
console.log(`frames with pass blur ${s.filter((p) => p.pb).length}, with carousel blur ${s.filter((p) => p.sb).length}; max scroll ${Math.max(...s.map((p) => p.sy))}`);
console.log(errors.length ? "PAGE ERRORS:\n" + errors.join("\n") : "no page errors");
await browser.close();
