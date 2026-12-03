// Parts that every page uses: smooth scroll, the menu, the cursor dot, the contact footer.
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BASE, person, works } from "./content.js";

gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };
export const $ = (s, el = document) => el.querySelector(s);
export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Pictures, videos and links cannot be dragged (Firefox ignores the CSS rule, so stop the drag here too).
addEventListener("dragstart", (e) => e.preventDefault());

export function initScroll() {
  const lenis = new Lenis({ lerp: 0.09, smoothWheel: !reduce });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis; // used by the frame checker
  return lenis;
}

/** active: "works" | "play" | null */
export function renderNav(active = null) {
  document.body.insertAdjacentHTML("afterbegin", `
  <nav class="nav" aria-label="Main">
    <a href="${BASE}" class="nav-name">Carine Hoo</a>
    <span class="nav-links">
      <a href="${BASE}#work" class="${active === "works" ? "on" : ""}">Works<sup>(${works.length})</sup></a>
      <a href="${BASE}play/" class="${active === "play" ? "on" : ""}">Play</a>
      <a href="${BASE}#contact">Info</a>
    </span>
  </nav>`);
}

export function contactHTML() {
  return `
  <footer class="s-contact" id="contact">
    <p class="mono">Contact</p>
    <h2>Let's make something<br>original and unexpected.</h2>
    <ul class="links">${person.links.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${t} ↗</a></li>`).join("")}</ul>
    <p class="mono fine">© 2026 Carine Hoo · Singapore</p>
  </footer>`;
}

/**
 * The cursor: one plain translucent orange dot (the accent colour) that sits exactly on the pointer.
 * No lag, no stretch, no labels. The system cursor is hidden while the dot is in use.
 */
export function initCursor() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  document.documentElement.classList.add("has-cursor");
  document.body.insertAdjacentHTML("beforeend", '<div class="cursor" aria-hidden="true"></div>');
  const dot = document.querySelector(".cursor");
  let x = 0, y = 0, queued = false;
  const draw = () => { queued = false; dot.style.transform = `translate3d(${x}px, ${y}px, 0)`; };
  addEventListener("pointermove", (e) => {
    x = e.clientX; y = e.clientY; dot.classList.add("show");
    if (!queued) { queued = true; requestAnimationFrame(draw); }
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => dot.classList.remove("show"));
}

/**
 * The menu text is black; over a black image band (project pages) it turns white so it stays readable.
 * Checked on every scroll frame. The name is always the accent colour.
 */
export function initNavTone(lenis) {
  const nav = document.querySelector(".nav");
  const check = () => {
    const y = nav.offsetHeight / 2;
    const dark = [...document.querySelectorAll(".k-band")].some((b) => { const r = b.getBoundingClientRect(); return r.top <= y && r.bottom >= y; });
    nav.classList.toggle("on-dark", dark);
  };
  lenis.on("scroll", check);
  addEventListener("resize", check);
  addEventListener("load", check);
  check();
}
