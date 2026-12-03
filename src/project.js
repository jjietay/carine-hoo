// One template for every project page (and Play), after the Kavieng Cheng project layout:
// a first screen with a details table, a large title and the description, then the images
// one by one on a black band at changing places on the 6-column grid, with white text bands between groups.
import { gsap, ScrollTrigger, $, reduce, initScroll, renderNav, contactHTML, initCursor, initNavTone } from "./common.js";
import { projects, bySlug, img, video, videoPoster } from "./content.js";

const p = bySlug(document.body.dataset.slug);
const next = projects[(projects.indexOf(p) + 1) % projects.length];
const num = (i) => String(i).padStart(2, "0");
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");

const lenis = initScroll();
renderNav(p.slug === "play" ? "play" : "works");
initCursor();

/* ---------- media ---------- */
const imgTag = (it) =>
  `<img src="${img(p.slug, it.n)}" alt="${esc(p.title)}" width="${Math.round(it.ratio * 1000)}" height="1000" loading="lazy" decoding="async">`;
const videoTag = (name) => `
  <div class="vwrap">
    <video src="${video(p.slug, name)}" poster="${videoPoster(p.slug, name)}" muted loop autoplay playsinline preload="metadata"></video>
    <button class="sound" type="button" aria-pressed="false">Sound off</button>
  </div>`;

// Places for single images, used in turn so the band never repeats the same position twice in a row.
// [grid columns, alignment]; wide images and tall images get their own lists.
const WIDE = [["1 / -1", "center"], ["1 / 5", "start"], ["3 / -1", "end"], ["2 / 6", "center"]];
const TALL = [["2 / 6", "center"], ["1 / 4", "start"], ["4 / -1", "end"], ["3 / 5", "center"]];
let turn = 0;

function block(it) {
  if (it.video) return `<figure class="b-item reveal" style="grid-column:1 / -1">${videoTag(it.video)}</figure>`;
  if (it.row) {
    // a row of images side by side, all the same height (each one's width follows its shape);
    // more than 4 images are split into rows of 3
    const rows = [];
    for (let i = 0; i < it.row.length; i += it.row.length > 4 ? 3 : it.row.length) rows.push(it.row.slice(i, i + (it.row.length > 4 ? 3 : it.row.length)));
    return rows.map((r) => `<div class="b-row reveal" style="grid-column:1 / -1">${r.map((x) =>
      `<figure style="flex:${x.ratio.toFixed(4)} 1 0">${imgTag(x)}</figure>`).join("")}</div>`).join("");
  }
  const [cols, align] = (it.ratio >= 1.25 ? WIDE : TALL)[turn++ % 4];
  return `<figure class="b-item reveal" style="grid-column:${cols};justify-self:${align};--r:${it.ratio.toFixed(4)}">${imgTag(it)}</figure>`;
}

/* ---------- page ---------- */
const details = [
  ["Year", p.year],
  ["Discipline", p.tags.join(", ")],
  p.school && ["Context", p.school],
  ["Project", p.note],
].filter(Boolean);
const kicker = `${p.category} · ${p.year}`;

// The frame on the first screen steps through the project's first 5 pictures (video stills count too).
const frames = p.sections.flatMap((s) => s.items).flatMap((it) => it.row || [it]).slice(0, 5)
  .map((it) => (it.video ? videoPoster(p.slug, it.video) : img(p.slug, it.n)));

const nextMedia = next.card.video
  ? `<video src="${video(next.slug, next.card.video)}" poster="${videoPoster(next.slug, next.card.video)}" muted loop autoplay playsinline></video>`
  : `<img src="${img(next.slug, next.card.n, true)}" alt="" loading="lazy">`;

$("#app").innerHTML = `
  <header class="k-hero grid6">
    <p class="k-kicker h-in">${esc(kicker)}</p>
    <figure class="k-frame h-in">
      <div class="k-plate">${frames.map((u, i) => `<img src="${u}" alt="${esc(p.title)}, frame ${i + 1}"${i ? ' loading="lazy" hidden' : ""}>`).join("")}</div>
      <figcaption class="mono">Frame <span class="k-n">01</span> of ${num(frames.length)}</figcaption>
    </figure>
    <dl class="k-table h-in">${details.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    <h1 class="k-title h-in">${esc(p.title)}</h1>
    <p class="k-blurb h-in">${esc(p.blurb)}</p>
  </header>
  ${p.sections.map((s, i) => `
    ${s.title ? `
    <section class="k-text grid6">
      <p class="k-label">${p.sections.length > 1 ? `Part ${num(i + 1)}` : "Project"}</p>
      <h2 class="k-sub">${esc(s.title)}</h2>
      <p class="k-meta">${esc(s.meta || "")}</p>
    </section>` : ""}
    <section class="k-band grid6">${s.items.map(block).join("")}</section>`).join("")}
  <a class="p-next" href="${next.href}">
    <div class="p-next-in">
      <p class="mono">${next.slug === "play" ? "Next · Personal projects" : `Next project · (${num(next.index)})`}</p>
      <h2>${esc(next.title)} →</h2>
      <div class="thumb">${nextMedia}</div>
    </div>
  </a>
  ${contactHTML()}
`;

initNavTone(lenis); // the bands now exist

/* ---------- sound buttons on videos ---------- */
document.querySelectorAll(".sound").forEach((b) => b.addEventListener("click", () => {
  const v = b.previousElementSibling;
  v.muted = !v.muted;
  b.textContent = v.muted ? "Sound off" : "Sound on";
  b.setAttribute("aria-pressed", String(!v.muted));
}));

/* ---------- the stepping frame: a new picture every 2.2 s, or on click ---------- */
{
  const shots = [...document.querySelectorAll(".k-plate img")];
  let i = 0, timer;
  const show = (n) => {
    shots[i].hidden = true; i = (n + shots.length) % shots.length; shots[i].hidden = false;
    $(".k-n").textContent = num(i + 1);
  };
  const run = () => { clearInterval(timer); if (!reduce && shots.length > 1) timer = setInterval(() => { if (!document.hidden) show(i + 1); }, 2200); };
  $(".k-frame").addEventListener("click", () => { show(i + 1); run(); });
  run();
}

/* ---------- motion ---------- */
if (!reduce) {
  gsap.from(".h-in", { y: 40, autoAlpha: 0, duration: 1.1, ease: "power3.out", stagger: 0.08, delay: 0.1 });
  gsap.utils.toArray(".reveal").forEach((el) => {
    gsap.from(el, {
      y: 80, autoAlpha: 0, duration: 1.2, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
    });
  });
}
addEventListener("load", () => ScrollTrigger.refresh());
