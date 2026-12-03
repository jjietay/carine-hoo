// Home page: the staff pass hangs alone in the centre. Scrolling swings it left, right, left, then it flies off
// to the right. The project carousel then comes in from the left and runs forever, with Contact on the same
// screen. From there the page does not scroll any more: the wheel (or a swipe) drives the carousel.
import { gsap, ScrollTrigger, $, reduce, initScroll, renderNav, initCursor } from "./common.js";
import { person, projects, img, ratio, video, videoPoster } from "./content.js";

const lenis = initScroll();
renderNav();
initCursor();
$(".home-contact").innerHTML = `
  <p class="mono">Contact</p>
  <h2>Let's make something<br>original and unexpected.</h2>
  <ul class="links">${person.links.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${t} ↗</a></li>`).join("")}</ul>`;

/* ---------- fill content ---------- */
$(".photo .bw").src = img(...person.photo);
if (person.photoColour) {
  $(".photo").insertAdjacentHTML("beforeend", `<img class="colour" src="${img(...person.photoColour)}" alt="" draggable="false">`);
}
$(".pass-name").textContent = person.name;
$(".fields").innerHTML = [
  ["ROLE", person.role], ["BASE", person.base], ["SCHOOL", person.school], ["COURSE", person.course],
  ["STATUS", `<span class="st">${person.status}</span>`],
].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");

/* ---------- carousel cards ---------- */
// One card per project (6 works + Play), each a link to its page. The track holds 3 copies of the set
// so it can loop without a gap. It moves left -> right, so within a set the first project is on the right.
const track = $(".track");
const num = (i) => String(i).padStart(2, "0");
const cardHTML = (p) => {
  const c = p.card;
  const r = c.video ? 16 / 9 : ratio(p.slug, c.n);
  const media = c.video
    ? `<video src="${video(p.slug, c.video)}" poster="${videoPoster(p.slug, c.video)}" muted loop autoplay playsinline></video>`
    : `<img src="${img(p.slug, c.n, true)}" alt="${p.title}" draggable="false">`;
  return `
  <a class="card" href="${p.href}" data-i="${p.index}" data-title="${p.title}" data-year="${p.year}" style="--r:${r.toFixed(4)}">
    <div class="card-media">${media}</div>
    <div class="card-cap"><span class="mono">(${num(p.index)})</span> <b>${p.title}</b><span class="mono">${p.category} · ${p.year}</span></div>
  </a>`;
};
const set = [...projects].reverse().map(cardHTML).join("");
track.innerHTML = set + set + set;
const cards = [...track.children];

/* ---------- liquid magnifier lens on the carousel ---------- */
// The cards are greyscale. The card under the pointer turns to colour, and a drop of liquid glass follows the
// mouse over the carousel. It is drawn on ONE canvas over the whole carousel screen (not inside a card), so it
// is always a full circle: inside it, whatever lies under it is shown zoomed and in colour, also across the
// edge of a card, the white gap and the next card.
// Shape: a round head on the pointer and a short tail (a chain of points on springs, melted together as a
// metaball field, after the "droplet metaballs" method), so a moving lens stretches into a smooth drop along
// its path and a still one is a clean circle. Only the mouse moves the lens: it lives in screen px, so the carousel moving
// under a still pointer changes only the picture inside it.
const lens = (() => {
  if (reduce || !matchMedia("(hover: hover) and (pointer: fine)").matches) return null;
  const stage = $(".s-intro .stage");
  const cv = document.createElement("canvas");
  cv.className = "lens-gl";
  stage.append(cv);
  const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) { cv.remove(); return null; }

  const N = 7;                                            // points in the chain (head + tail)
  const SIZE = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52];   // tail radius / head radius: short and fat
  const SLOTS = 3;                                        // cards that can be inside the lens at once
  const VS = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;
  const FS = `precision highp float;
  uniform sampler2D t0, t1, t2;
  uniform vec4 rc[${SLOTS}];  // card picture rects on the canvas: x, y, w, h (CSS px)
  uniform vec4 fit[${SLOTS}]; // object-fit: cover -> texture coordinates: scale xy, offset xy
  uniform int cnt;            // cards in use
  uniform vec2 size;          // canvas size, CSS px
  uniform float dpr;
  uniform vec3 D[${N}];       // chain points: x, y, radius (CSS px)
  uniform float R;            // head radius: the depth scale of the glass
  const vec3 BG = vec3(0.953);  // card background (--card): shows through transparent pictures
  const vec3 PAGE = vec3(1.0);  // the white page between and around the cards
  vec3 tap(sampler2D t, vec2 q, vec4 r, vec4 f) {
    vec4 s = texture2D(t, (q - r.xy) / r.zw * f.xy + f.zw);
    return s.rgb + (1.0 - s.a) * BG;
  }
  bool inside(vec2 q, vec4 r) { return q.x >= r.x && q.y >= r.y && q.x < r.x + r.z && q.y < r.y + r.w; }
  vec3 pic(vec2 q) {          // what lies at screen point q: a card's picture, or the white page
    if (cnt > 0 && inside(q, rc[0])) return tap(t0, q, rc[0], fit[0]);
    if (cnt > 1 && inside(q, rc[1])) return tap(t1, q, rc[1], fit[1]);
    if (cnt > 2 && inside(q, rc[2])) return tap(t2, q, rc[2], fit[2]);
    return PAGE;
  }
  uniform float invS;         // 1 / (sum of squared chain sizes): keeps a still lens exactly radius R
  // metaball field: each chain point gives a smooth falloff (radius^2 / distance^2); the outline is where the sum
  // reaches 1. Points close together melt into one smooth drop, with no corners or seams at any offset.
  float sdf(vec2 p) {         // distance-like value: < 0 inside (exactly the distance for a still, round lens)
    float f = 0.0;
    for (int i = 0; i < ${N}; i++) { vec2 q = p - D[i].xy; f += D[i].z * D[i].z / max(dot(q, q), 1e-3); }
    return R * (inversesqrt(max(f * invS, 1e-6)) - 1.0);
  }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
    float d = sdf(p);
    if (d > R * 0.14 || R < 0.5) { gl_FragColor = vec4(0.0); return; }
    if (d > 0.0) {            // soft shadow just outside the edge
      float s = 1.0 - d / (R * 0.14);
      gl_FragColor = vec4(0.0, 0.0, 0.0, 0.10 * s * s);
      return;
    }
    // zoom towards the head's centre, fading smoothly to none at the edge (2x in the middle); it depends only on
    // position and depth, so it is smooth everywhere (no streaks)
    vec2 c = D[0].xy, off = p - c;
    float h = clamp(-d / R, 0.0, 1.0);
    float z = 0.5 * h * (2.0 - h);
    float ca = 0.035 * (1.0 - h);   // colour split, a little stronger towards the edge
    vec3 col = vec3(pic(c + off * (1.0 - z * (1.0 + ca))).r, pic(c + off * (1.0 - z)).g, pic(c + off * (1.0 - z * (1.0 - ca))).b);
    col = mix(col, vec3(1.0), 0.25 * smoothstep(0.08, 0.0, h));                         // thin bright edge
    col *= 1.0 - 0.06 * smoothstep(0.3, 0.06, h);                                       // soft shade inside it
    col = mix(col, vec3(1.0), 0.07 * smoothstep(0.6, 0.0, length(off / R - vec2(-0.35, -0.4))));  // highlight
    float a = smoothstep(0.0, 1.2, -d);
    gl_FragColor = vec4(col * a, a);
  }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(aLoc); gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ["t0", "t1", "t2", "rc", "fit", "cnt", "size", "dpr", "D", "R", "invS"]) U[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(U.t0, 0); gl.uniform1i(U.t1, 1); gl.uniform1i(U.t2, 2);
  gl.uniform1f(U.invS, 1 / SIZE.reduce((t, v) => t + v * v, 0));
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  // one texture per picture (the 3 copies of each card share it); videos are uploaded again every frame.
  // Uploads use their own texture unit (UPLOAD), never one of the units 0..SLOTS-1 the shader reads, so loading
  // a picture or a video frame can never replace the picture another card slot is showing.
  const UPLOAD = SLOTS;
  const texs = new Map();
  function texFor(el) {
    const key = el.currentSrc || el.src;
    let o = texs.get(key);
    if (!o) {
      o = { tex: gl.createTexture(), ok: false };
      gl.activeTexture(gl.TEXTURE0 + UPLOAD); gl.bindTexture(gl.TEXTURE_2D, o.tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      texs.set(key, o);
    }
    const video = el instanceof HTMLVideoElement;
    if (!o.ok || video) {
      const ready = video ? el.readyState >= 2 : el.complete && el.naturalWidth > 0;
      if (ready) { gl.activeTexture(gl.TEXTURE0 + UPLOAD); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); o.ok = true; }
    }
    return o.ok ? o.tex : null;
  }

  let mx = -1, my = -1, hot = null, on = false, drawn = false;
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { mx = my = -1; });
  const drops = Array.from({ length: N }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  let g = 0, gv = 0;                                      // lens size 0..1: grows in, shrinks away (no overshoot)
  const buf = new Float32Array(N * 3), rcBuf = new Float32Array(SLOTS * 4), fitBuf = new Float32Array(SLOTS * 4);
  const medias = cards.map((c) => c.querySelector(".card-media"));

  function setHot(card) {
    if (card === hot) return;
    hot?.classList.remove("hot");
    hot = card;
    hot?.classList.add("hot");
  }

  return {
    update(live, dt) {
      // on: the pointer is on a card picture. Once on, it stays on anywhere in the row of pictures (so a gap
      // passing under a still pointer does not switch it off); off when the pointer leaves the row.
      const t = live && mx >= 0 ? document.elementFromPoint(mx, my)?.closest(".card") : null;
      const over = t && track.contains(t) && t.querySelector(".card-media").contains(document.elementFromPoint(mx, my)) ? t : null;
      const band = medias[0].getBoundingClientRect();
      const inRow = live && mx >= 0 && my >= band.top && my <= band.bottom;
      if (!on && over) { if (g < 0.02) for (const d of drops) Object.assign(d, { x: mx, y: my, vx: 0, vy: 0 }); on = true; }
      else if (on && !inRow) on = false;
      if (on && over) setHot(over); else if (!on) setHot(null);
      document.documentElement.classList.toggle("lens-on", on);   // the cursor dot hides while the lens is on

      const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;   // small steps: stable springs
      const R0 = band.height * 0.27 * Math.max(g, 0.05);
      for (let s = 0; s < n; s++) {
        if (on) { const a = 1 - Math.exp(-h * 40); drops[0].x += (mx - drops[0].x) * a; drops[0].y += (my - drops[0].y) * a; }
        for (let i = 1; i < N; i++) {             // tail: critically damped springs (no bounce), length capped
          const d = drops[i], f = drops[i - 1], w = 30 - i * 2.6;
          d.vx += (w * w * (f.x - d.x) - 2 * w * d.vx) * h; d.vy += (w * w * (f.y - d.y) - 2 * w * d.vy) * h;
          d.x += d.vx * h; d.y += d.vy * h;
          const gx = d.x - f.x, gy = d.y - f.y, gap = Math.hypot(gx, gy), max = R0 * (SIZE[i] + SIZE[i - 1]) * 0.22;
          if (gap > max) {
            const k = max / gap; d.x = f.x + gx * k; d.y = f.y + gy * k;
            const along = (d.vx * gx + d.vy * gy) / gap;
            if (along > 0) { d.vx -= (along * gx) / gap; d.vy -= (along * gy) / gap; }
          }
        }
        const wg = 14;
        gv += (wg * wg * ((on ? 1 : 0) - g) - 2 * wg * gv) * h; g += gv * h;
      }
      if (!on && g < 0.01) { if (drawn) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); drawn = false; } return; }

      // canvas = the carousel screen
      const cr = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
      if (cv.width !== Math.round(cr.width * dpr) || cv.height !== Math.round(cr.height * dpr)) {
        cv.width = Math.round(cr.width * dpr); cv.height = Math.round(cr.height * dpr);
      }
      const R = band.height * 0.27 * g;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      drops.forEach((d, i) => {
        const x = d.x - cr.left, y = d.y - cr.top, r = R * SIZE[i];
        buf[i * 3] = x; buf[i * 3 + 1] = y; buf[i * 3 + 2] = r;
        x0 = Math.min(x0, x - R); y0 = Math.min(y0, y - R); x1 = Math.max(x1, x + R); y1 = Math.max(y1, y + R); // field reaches about R
      });
      const pad = R * 0.25 + 4; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
      // the cards whose pictures reach into the lens (at most SLOTS), each with its texture and cover fit
      let k = 0;
      for (const m of medias) {
        if (k >= SLOTS) break;
        const r = m.getBoundingClientRect(), rx = r.left - cr.left, ry = r.top - cr.top;
        if (rx > x1 || rx + r.width < x0 || ry > y1 || ry + r.height < y0) continue;
        const el = m.querySelector("img, video"), tex = el && texFor(el);
        if (!tex) continue;
        const sw = el.videoWidth || el.naturalWidth, sh2 = el.videoHeight || el.naturalHeight;
        const s = Math.max(r.width / sw, r.height / sh2), fx = r.width / (sw * s), fy = r.height / (sh2 * s);
        rcBuf.set([rx, ry, r.width, r.height], k * 4); fitBuf.set([fx, fy, (1 - fx) / 2, (1 - fy) / 2], k * 4);
        gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, tex);
        k++;
      }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      // draw only the lens's own box
      const sx = Math.max(0, Math.floor(x0 * dpr)), sy = Math.max(0, Math.floor((cr.height - y1) * dpr));
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(sx, sy, Math.max(0, Math.ceil((x1 - x0) * dpr)), Math.max(0, Math.ceil((y1 - y0) * dpr)));
      gl.uniform4fv(U.rc, rcBuf); gl.uniform4fv(U.fit, fitBuf); gl.uniform1i(U.cnt, k);
      gl.uniform2f(U.size, cr.width, cr.height); gl.uniform1f(U.dpr, dpr);
      gl.uniform3fv(U.D, buf); gl.uniform1f(U.R, R);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      drawn = true;
    },
  };
})();

/* ---------- pass swings and flies right; then the carousel comes in from the left ---------- */
const rig = $(".rig");
const strip = $(".strip");
const s = { swing: 0, fly: 0, enter: 0, drop: reduce ? 0 : -1 }; // values the timeline and the intro tween drive
const vh = () => innerHeight;
const SWING = () => vh() * 1.0;                       // scroll px for the swing: left, right, left
const FLY_OUT = () => vh() * 0.9;                     // scroll px for the pass to fly off to the right
const START_STRIP = () => SWING() + FLY_OUT() * 0.55; // carousel comes in while the pass leaves (no empty screen)
const ENTER = () => FLY_OUT() * 0.7;                  // scroll px for the carousel to come in
const TOTAL = () => START_STRIP() + ENTER();          // end of the page: from here the wheel drives the carousel

const intro = $(".s-intro");
const sizeIntro = () => { intro.style.height = `${vh() + TOTAL()}px`; };

let tl;
function buildIntro() {
  tl?.scrollTrigger?.kill(); tl?.kill();
  sizeIntro();
  const sw = SWING(), fly = FLY_OUT(), st = START_STRIP();
  tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      // scrub: 1 = the timeline glides towards the scroll position over about a second, so the bursts of
      // a mouse wheel's notches become one even motion
      trigger: intro, start: "top top", end: `+=${TOTAL()}`, scrub: 1,
      onUpdate: (st) => { if (st.progress > 0.995) lock(); },
    },
  });
  // scripted swing: one full swing out and back, tied to scroll so it also plays in reverse
  tl.fromTo(s, { swing: 0 }, { swing: 1, duration: sw }, 0);
  // fly: the strap's top point speeds off to the right and takes the pass with it
  tl.fromTo(s, { fly: 0 }, { fly: 1, ease: "power2.in", duration: fly }, sw);
  tl.fromTo(".intro-only", { autoAlpha: 1 }, { autoAlpha: 0, duration: fly * 0.4 }, sw);
  // carousel slides in from the left; Contact fades in with it
  tl.fromTo(s, { enter: 0 }, { enter: 1, ease: "power2.out", duration: ENTER() }, st);
  tl.fromTo(".strip-only", { autoAlpha: 0 }, { autoAlpha: 1, duration: ENTER() * 0.8, immediateRender: false }, st);
}

// Pass motion. The scroll timeline only sets targets (s.swing, s.fly, s.drop); the pass follows them with
// springs, so its motion stays smooth even when the wheel input is uneven:
//  - x: the strap's top point, a critically damped spring towards the scroll target;
//  - swing: the scripted left-right-left angle, also smoothed by a spring;
//  - pendulum: a damped pendulum on top, pushed by the strap point's acceleration (the pass trails as it
//    flies right). At the top of the page it is damped hard and snaps to exactly 0, so the pass hangs straight.
const SWING_DEG = 10;
const swingCurve = (t) => Math.sin(t * Math.PI * 3) * SWING_DEG * (1 - 0.3 * t); // left, right, left (+ = bottom moves left)
const P = { x: 0, xv: 0, sw: 0, swv: 0, ph: 0, phv: 0, y: 0, ang: 0 };
const WX = 7, WS = 8;                      // spring speeds (rad/s) for x and the scripted swing
const KP = (2 * Math.PI / 1.6) ** 2, CP = 1.3; // pendulum: 1.6 s period, light damping
const PUSH = 0.6;                          // how strongly the strap point's acceleration swings the pass
const MAXPH = 22;                          // the pendulum eases towards this angle, never past it (no hard stop)
let axS = 0;                               // low-passed strap acceleration
// the pass drops straight down into place: no swing kick, so it hangs straight in the centre at rest
const dropIn = reduce ? null : gsap.fromTo(s, { drop: -1 }, { drop: 0, duration: 1.4, ease: "back.out(1.2)", delay: 0.2 });
const spring = (o, k, target, w, dt) => { // critically damped spring step for o[k] with velocity o[k+"v"]
  const a = w * w * (target - o[k]) - 2 * w * o[k + "v"];
  o[k + "v"] += a * dt; o[k] += o[k + "v"] * dt; return a;
};

/* Motion blur: a horizontal/vertical Gaussian blur sized from the real on-screen speed (about a 1/60 s shutter). */
const passEl = $(".pass");
const mbPass = document.querySelector("#mb-pass feGaussianBlur");
const mbStrip = document.querySelector("#mb-strip feGaussianBlur");
function blur(el, fe, id, bx, by) {
  if (window.__noBlur) { bx = by = 0; } // set from the console to compare frame times
  bx = Math.min(bx, 7); by = Math.min(by, 7);           // a light streak, never a smear
  if (bx < 0.35 && by < 0.35) { if (el.style.filter) el.style.filter = ""; return; }
  fe.setAttribute("stdDeviation", `${bx.toFixed(2)} ${by.toFixed(2)}`);
  if (!el.style.filter) el.style.filter = `url(#${id})`;
}
// px/s -> blur std-dev in px. Slow movement (the carousel's own 80 px/s, a pass at rest) stays sharp.
const shutter = (v) => Math.max(0, Math.abs(v) - 200) / 60 / 2.2;

/* endless carousel */
const BASE_SPEED = reduce ? 0 : 80;  // px per second when nobody touches anything
let offset = 0, speed = BASE_SPEED, setW = 0, x0 = 0;
function measure() {
  setW = cards[projects.length].offsetLeft - cards[0].offsetLeft; // width of one set, gap included
  // start so that Makanpass (right end of the middle set) sits at 85% of the screen width
  const mk = cards[2 * projects.length - 1];
  x0 = innerWidth * 0.85 - (mk.offsetLeft + mk.offsetWidth);
}

/* once the carousel is fully in, the page stops; the wheel and swipes push the carousel instead */
// The end screen is remembered for this tab, so a reload comes back to the carousel (already in place, at its
// base speed) instead of replaying the entrance from the start.
const END_KEY = "home-at-carousel";
const remember = (on) => { try { on ? sessionStorage.setItem(END_KEY, "1") : sessionStorage.removeItem(END_KEY); } catch {} };
const remembered = () => { try { return sessionStorage.getItem(END_KEY) === "1"; } catch { return false; } };
let locked = false;
function lock() {
  if (locked) return;
  locked = true; lenis.stop(); remember(true);
}
function unlock() { locked = false; lenis.start(); remember(false); }
const MAX_SPEED = 1200; // px/s: a hard wheel flick speeds the carousel up, but never to a blur
const push = (d) => { speed = gsap.utils.clamp(-MAX_SPEED, MAX_SPEED, speed + d); };
addEventListener("wheel", (e) => { if (locked) push((e.deltaY + e.deltaX) * 2.2); }, { passive: true });
let ty = null;
addEventListener("touchstart", (e) => { ty = e.touches[0].clientY; }, { passive: true });
addEventListener("touchmove", (e) => {
  if (!locked || ty == null) return;
  const y = e.touches[0].clientY; push((ty - y) * 6); ty = y;
}, { passive: true });

let enterS = 0, enterV = 0, lastShift = 0, lastY = 0, lastAng = 0;
gsap.ticker.add((time, dtMs) => {
  const dt = gsap.utils.clamp(1 / 240, 1 / 30, dtMs / 1000);
  const v = lenis.velocity || 0;

  /* pass */
  const dist = innerWidth / 2 + rig.offsetWidth * 1.6;  // strap point: from the centre to past the right edge
  if (reduce) { P.x = s.fly * dist; P.sw = swingCurve(s.swing); }
  else {
    const ax = spring(P, "x", s.fly * dist, WX, dt);      // strap point follows the scroll target
    spring(P, "sw", swingCurve(s.swing), WS, dt);         // scripted swing, smoothed
    const L = rig.offsetHeight * 0.8;                     // pivot to the middle of the pass, px
    // pendulum on top: a strap point that speeds up to the right makes the pass trail behind (+ rotation)
    axS += (ax - axS) * Math.min(1, dt * 14);
    const home = s.swing === 0 && s.fly === 0;           // scrolled to the very top: the pass must hang straight
    const damp = home ? CP * 4 : CP;
    P.phv += (-KP * P.ph - damp * P.phv + PUSH * (axS / L) * 57.3) * dt;
    P.ph += P.phv * dt;
    if (home && Math.abs(P.ph) < 0.02 && Math.abs(P.phv) < 0.05 && Math.abs(P.sw) < 0.02 && Math.abs(P.x) < 0.1) {
      P.ph = P.phv = P.sw = P.swv = P.x = P.xv = axS = 0;  // settled: no left-over sub-degree tilt
    }
  }
  const y = s.drop * (vh() * 0.45 + vh() + 200);         // drop: from above the screen into place
  const ang = P.sw + MAXPH * Math.tanh(P.ph / MAXPH);    // soft limit: big swings flatten out smoothly
  rig.style.transform = `translate3d(${P.x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${ang.toFixed(3)}deg)`;
  if (!reduce) {
    // on-screen speed of the middle of the pass: strap point + swing, and the drop
    const Lc = rig.offsetHeight - rig.querySelector(".pass").offsetHeight / 2;
    const vx = P.xv + ((ang - lastAng) / dt) * (Math.PI / 180) * Lc;
    const vy = (y - lastY) / dt;
    blur(passEl, mbPass, "mb-pass", shutter(vx), shutter(vy));
  }
  lastAng = ang; lastY = y;

  /* carousel */
  // the entrance value is smoothed by a spring too, so the cards glide in
  if (reduce) enterS = s.enter; else { const o = { e: enterS, ev: enterV }; spring(o, "e", s.enter, 6, dt); enterS = o.e; enterV = o.ev; }
  strip.style.setProperty("--e", gsap.utils.clamp(0, 1, enterS).toFixed(4));
  // the cards can only be pointed at and clicked once the carousel is on screen (the mask hides them, but
  // would not stop clicks on the empty page)
  const live = enterS > 0.9;
  if (live !== track.classList.contains("live")) track.classList.toggle("live", live);
  lens?.update(live, dt);
  if (s.enter > 0) {
    // back to the base speed after a push; scrolling while the carousel comes in also pushes it
    const target = BASE_SPEED + (locked ? 0 : v * 8);
    speed += (target - speed) * Math.min(1, dt * 1.6);
    offset += speed * dt;
  }
  const wrapped = ((offset + setW / 2) % setW + setW) % setW - setW / 2;
  const shift = (enterS - 1) * innerWidth * 0.8;
  track.style.transform = `translate3d(${(x0 + wrapped + shift).toFixed(2)}px, 0, 0)`;
  if (!reduce) blur(strip, mbStrip, "mb-strip", shutter(speed + (shift - lastShift) / dt), 0);
  lastShift = shift;
});

/* ---------- menu jumps on the home page ---------- */
// "Works" and "Info" go to the carousel + Contact screen; "Carine Hoo" goes back to the pass.
const endY = () => intro.offsetTop + TOTAL();
function jump(hash) {
  if (hash === "#work" || hash === "#contact") lenis.scrollTo(endY(), { force: true, duration: 2.2 });
}
// Put the page straight into its end state (pass gone, carousel in place, page locked) with no catch-up motion:
// the scroll timeline, the springs and the carousel speed all jump to their resting values.
function settleAtEnd() {
  lenis.resize(); // Lenis measures the page late; without this the jump is clamped to 0
  lenis.scrollTo(endY(), { immediate: true, force: true });
  ScrollTrigger.update();
  tl.scrollTrigger?.getTween?.()?.progress(1);
  tl.progress(1);
  dropIn?.progress(1); s.drop = 0; // the pass is off screen: finish its drop-in so it is in place on the way back
  const dist = innerWidth / 2 + rig.offsetWidth * 1.6;
  Object.assign(P, { x: dist, xv: 0, sw: swingCurve(1), swv: 0, ph: 0, phv: 0 }); axS = 0;
  enterS = 1; enterV = 0; speed = BASE_SPEED; lastShift = 0;
  locked = false; lock();
}
// Start screen: the carousel for #work / #contact or a reload of the carousel screen; otherwise the pass at the top.
const startAtEnd = () => location.hash === "#work" || location.hash === "#contact" || remembered();
function settleStart() {
  if (startAtEnd()) settleAtEnd();
  else { unlock(); lenis.scrollTo(0, { immediate: true, force: true }); }
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || a.target === "_blank") return;
  const u = new URL(a.href);
  if (u.pathname !== location.pathname) return;
  if (u.hash === "#work" || u.hash === "#contact") { e.preventDefault(); jump(u.hash); history.replaceState(null, "", u.hash); }
  else if (!u.hash) { e.preventDefault(); unlock(); lenis.scrollTo(0, { duration: 2.2 }); history.replaceState(null, "", u.pathname); }
});

// layout() rebuilds the scroll timeline, which resets it to the start; on the end screen it is put straight
// back, so a resize or a late load never replays the entrance.
function layout() {
  const wasLocked = locked;
  measure(); buildIntro(); ScrollTrigger.refresh();
  if (wasLocked) settleAtEnd();
}
ScrollTrigger.clearScrollMemory("manual"); // the browser and ScrollTrigger must not restore an old scroll position
layout();
settleStart();
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout, 150); });
window.addEventListener("load", () => { layout(); settleStart(); });
