// Read samples.json from motion.mjs and report smoothness in time-based units (frame drops do not count as jerks).
// Usage: node scripts/motion-report.mjs <out dir>
import { readFileSync } from "node:fs";
const s = JSON.parse(readFileSync(`${process.argv[2]}/samples.json`));
function worst(k, wrap) {
  const out = [];
  for (let i = 2; i < s.length; i++) {
    const d1 = (s[i - 1].t - s[i - 2].t) / 1000, d2 = (s[i].t - s[i - 1].t) / 1000;
    let a = s[i][k] - s[i - 1][k], b = s[i - 1][k] - s[i - 2][k];
    if (wrap && (Math.abs(a) > wrap || Math.abs(b) > wrap)) continue;
    const v1 = b / d1, v2 = a / d2;           // units per second
    out.push({ dv: Math.abs(v2 - v1), t: s[i].t / 1000, v: v2 });
  }
  out.sort((p, q) => q.dv - p.dv);
  return out.slice(0, 4).map((o) => `${o.dv.toFixed(0)}/s @${o.t.toFixed(2)}s (v ${o.v.toFixed(0)})`).join(" · ");
}
const dts = s.slice(1).map((p, i) => p.t - s[i].t);
const long = dts.filter((d) => d > 25);
console.log(`frames ${s.length}; long frames (>25 ms): ${long.length} (${(100 * long.length / dts.length).toFixed(1)}%), worst ${Math.max(...dts).toFixed(0)} ms`);
console.log("biggest one-frame speed changes:");
console.log("  pass x     " + worst("x"));
console.log("  pass angle " + worst("a"));
console.log("  carousel   " + worst("tx", 1500));
// when are the long frames: with blur on or off?
const lb = s.slice(1).filter((p, i) => p.t - s[i].t > 25);
console.log(`long frames with pass blur ${lb.filter((p) => p.pb).length}, carousel blur ${lb.filter((p) => p.sb).length}, none ${lb.filter((p) => !p.pb && !p.sb).length}`);
