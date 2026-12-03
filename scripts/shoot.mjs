// Screenshot a page of the local site, step by step down the page, for visual checks.
// Usage: node scripts/shoot.mjs <path e.g. /work/makanpass/> <out dir> [width=1440] [height=900]
// Writes <out>/<w>x<h>-NN.png for each scroll step, and <out>/<w>x<h>-console.txt with console errors.
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";

const [path = "/", out = "shots", W = "1440", H = "900"] = process.argv.slice(2);
const w = +W, h = +H, tag = `${w}x${h}`;
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--hide-scrollbars"] });
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:3220${path}`, { waitUntil: "networkidle0", timeout: 60000 });
await new Promise((r) => setTimeout(r, 2200));
const height = () => page.evaluate(() => document.documentElement.scrollHeight);
const step = Math.round(h * 0.85);
let i = 0, total = await height();
// lazy images make the page grow while we scroll, so measure the height again at every step
for (let y = 0; y < total && i < 40; y += step, i++, total = await height()) {
  await page.evaluate((y) => (window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y)), y);
  await new Promise((r) => setTimeout(r, 1500)); // let the reveal animations finish
  await page.screenshot({ path: `${out}/${tag}-${String(i).padStart(2, "0")}.png` });
}
writeFileSync(`${out}/${tag}-console.txt`, errors.join("\n") || "no console errors");
console.log(`${path} ${tag}: ${i} shots, page height ${total}px, ${errors.length} console errors -> ${out}`);
await browser.close();
