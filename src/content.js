// All site content in one place. Images: public/img/<project>/<nn>.webp (+ -sm.webp). Videos: public/video/<project>/.
import manifest from "../public/img/manifest.json";
import pages from "./pages.json";

export const BASE = import.meta.env.BASE_URL;

/** URL of image `n` of `project`; small = the 900 px copy. */
export const img = (project, n, small = false) =>
  `${BASE}img/${project}/${String(n).padStart(2, "0")}${small ? "-sm" : ""}.webp`;
export const video = (project, name) => `${BASE}video/${project}/${name}.mp4`;
export const videoPoster = (project, name) => `${BASE}video/${project}/${name}.webp`;

/** width / height of an image. */
export const ratio = (project, n) => {
  const [w, h] = manifest[project][String(n).padStart(2, "0")];
  return w / h;
};

/** Page URL of a project. Play has its own top-level page. */
export const href = (slug) => `${BASE}${slug === "play" ? "play/" : `work/${slug}/`}`;

export const person = {
  name: "Carine Hoo",
  role: "Brand & identity designer",
  base: "Singapore",
  school: "LASALLE College of the Arts",
  course: "BA (Hons) Design Communication, Year 2",
  status: "Open to collaborate",
  bio: "Hi, I'm Carine. A young undergraduate creative designer based in Singapore with a burning passion for branding and identity.",
  photo: ["home", 0],
  // colour copy of the photo shown on hover, e.g. ["home", "colour"] for public/img/home/colour.webp; null = none yet
  photoColour: null,
  // TODO: real links from Carine's current site
  links: [
    ["Email", "#"],
    ["LinkedIn", "#"],
    ["Behance", "#"],
    ["Instagram", "https://www.instagram.com/strawwberrin/"],
  ],
};

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// imgs([0, [1, 2], 3]): a number is one image; an inner list is a row of images shown side by side
const imgs = (ns) => ns.map((n) => (Array.isArray(n) ? { row: imgs(n) } : { n }));
const vid = (name) => ({ video: name, ratio: 16 / 9 });

/**
 * Projects in the order they appear everywhere (carousel, next-project links).
 * card: the carousel card (cover image or video). All cards have the same height; width follows the image.
 * sections: the page body; each section has an optional title/meta and a list of images, videos and rows.
 * Image order and side-by-side rows follow Carine's original Readymag pages.
 */
const list = [
  {
    slug: "makanpass", title: "Makanpass", category: "Branding & Campaign", year: "2023",
    school: "Temasek Polytechnic", note: "Academic project", tags: ["Branding & Identity", "User Experience"],
    blurb: "As generations shift, the rich history and community spirit in dining at hawker centres risk fading among younger audiences. Hence, MakanPass was born as a social initiative and gamified experience to celebrate and preserve Singapore's rich hawker heritage.",
    card: { n: 0 },
    sections: [{ items: imgs([0, [2, 3], 1, 4, 5, 6, 7, [8, 9]]) }],
  },
  {
    slug: "sugarloaf", title: "Sugarloaf", category: "Branding & Identity", year: "2024",
    school: "Temasek Polytechnic", note: "Academic project", tags: ["Branding & Identity", "Packaging Design"],
    blurb: "A brand identity that champions community, discovery and playfulness. The visual direction is approachable, bold and youthful. The logo uses an awning roof motif to signify a welcoming space of belonging. Across packaging and collateral, a series of illustrated food icons celebrates the culinary creativity of the students.",
    card: { n: 7 },
    sections: [{ items: imgs([0, [1, 2, 3], 4, 5, 6, [7, 8]]) }],
  },
  {
    slug: "whats_the_sign", title: "What's The Sign?", category: "Branding & Social Design", year: "2026",
    school: "LASALLE College of the Arts", note: "Group project of 4", tags: ["Branding & Identity", "Design for Social Impact", "Experiential Design"],
    blurb: "What's The Sign? is a campaign that raises awareness of verbal workplace bullying, to encourage affected people to speak up early, and their peers to step in when they notice signs of distress. The logo is a 'danger' sign, to show the urgency to seek help before the situation escalates.",
    card: { n: 0 },
    sections: [{ items: imgs(range(0, 8)) }],
  },
  {
    slug: "posters", title: "Posters", category: "Typography", year: "2025",
    school: "LASALLE College of the Arts", note: "Academic project", tags: ["Typography", "Poster Design"],
    // TODO: Carine's own description
    blurb: "Typographic posters and spatial pieces for two places in Singapore: CHIJMES, and the civet cats of Mandai River Safari.",
    card: { n: 11 },
    sections: [
      { title: "CHIJMES", meta: "2025", items: imgs([0, [1, 2, 3, 4]]) },
      { title: "Civet Cat — Mandai River Safari", meta: "2025", items: imgs([11, [5, 6, 7], [8, 9, 10]]) },
    ],
  },
  {
    slug: "arts_craft_ceremony", title: "Arts, Craft & Ceremony", category: "Editorial Design", year: "2026",
    school: "LASALLE College of the Arts", note: "Academic project · Images: LACMA", tags: ["Editorial Design"],
    blurb: "This editorial spread features a wide range of the collection, such as paintings, teaware and ceremonial costumes, under the tea category.",
    card: { n: 4 },
    sections: [{ items: imgs(range(0, 7)) }],
  },
  {
    slug: "creative_coding", title: "Creative Coding", category: "p5.js, TouchDesigner", year: "2025/26",
    school: "LASALLE College of the Arts", note: "Academic project", tags: ["Interactive Motion", "Generative Design"],
    blurb: "An exploration of works done with p5.js and TouchDesigner.",
    card: { video: "water" },
    sections: [
      { title: "Audio-reactive Water Visual", meta: "2026 · TouchDesigner", items: [vid("water")] },
      { title: "Selegie Art Centre", meta: "2025 · p5.js", items: [vid("selegie"), ...imgs([[0, 1]])] },
      { title: "Micro-organisms", meta: "2025 · p5.js", items: [vid("micro"), ...imgs([2])] },
    ],
  },
  {
    slug: "play", title: "Play", category: "Personal projects", year: "2025/26",
    school: null, note: "Self-initiated", tags: ["Linocut", "Illustration", "Photography"],
    blurb: "A collection of my own personal projects across different mediums, such as linocut, digital art and photography.",
    card: { n: 3 },
    sections: [
      { title: "Linocut Series", meta: "2025", items: imgs([3, [0, 1, 2]]) },
      { title: "Illustrations", meta: "2025/26", items: imgs([[4, 5, 6, 7]]) },
      { title: "Photography Zine", meta: "2025", items: imgs([[8, 9, 10], [11, 12, 13]]) },
    ],
  },
];

// pages.json (used by vite.config.js to make one HTML page per project) must match this list
if (list.map((p) => p.slug).join() !== pages.map((p) => p.slug).join()) {
  console.error("src/pages.json and src/content.js list different projects");
}

export const projects = list.map((p, i) => ({
  ...p,
  index: i + 1,
  href: href(p.slug),
  sections: p.sections.map((s) => ({
    ...s,
    items: s.items.map(function withRatio(it) {
      if (it.row) return { row: it.row.map(withRatio) };
      return it.video ? it : { ...it, ratio: ratio(p.slug, it.n) };
    }),
  })),
}));
export const works = projects.filter((p) => p.slug !== "play"); // the 6 portfolio projects
export const bySlug = (slug) => projects.find((p) => p.slug === slug);
