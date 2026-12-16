// Small living details in the same hairline as the figures: a village strip with a farmer walking
// across it, and a plant that grows where an answer lands. Decorative only, so hidden from screen readers.
const NS = "http://www.w3.org/2000/svg";

/** An SVG element from markup; markup here is fixed, never user text. */
const svg = (viewBox, cls, body) => {
  const el = document.createElementNS(NS, "svg");
  el.setAttribute("viewBox", viewBox);
  el.setAttribute("class", cls);
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("focusable", "false");
  el.innerHTML = body;
  return el;
};

// The village, left to right: furrowed field, gram panchayat with its flag, a water tank, a neem tree.
const VILLAGE = `
  <path class="scene__far" d="M0 70 Q150 48 320 64 T640 58 T960 62 T1200 54"/>
  <g class="scene__line">
    <path d="M40 92 Q120 80 220 92 M60 92 Q130 84 200 92 M90 92 Q140 87 180 92"/>
    <path d="M70 92v-8m20 8v-10m20 10v-9m20 9v-11m20 11v-8m20 8v-10"/>
    <path d="M470 92V62h96v30M462 64l56-26 56 26M506 92V74h20v18M540 72h14v10h-14z"/>
    <path d="M518 38V18"/>
    <path d="M760 92l8-34m40 34l-8-34M764 74h40M756 58h56v-24h-56z"/>
    <path d="M784 34v-8"/>
    <path d="M1000 92V60M1000 70l-12-10M1000 66l12-12"/>
    <path d="M968 52a32 22 0 1 1 64 0a32 18 0 0 1-64 0z"/>
  </g>
  <path class="scene__accent" d="M518 18h16l-4 5 4 5h-16"/>`;

// The farmer: turban, kurta and dhoti, a stick; the legs and the free arm swing about the hip and shoulder.
const FARMER = `
  <g class="farmer__body">
    <circle cx="20" cy="11" r="4.5"/>
    <path class="scene__accent" d="M15 10q5-7 10 0q-5-2-10 0zM25 9l4 3"/>
    <path d="M20 16v18M15 34h10l1 9H14z"/>
    <g class="farmer__arm"><path d="M20 19l-5 11"/></g>
    <path d="M20 19l7 8M28 13l2 49"/>
  </g>
  <g class="farmer__leg"><path d="M18 43l0 19"/></g>
  <g class="farmer__leg farmer__leg--back"><path d="M22 43l0 19"/></g>`;

/** The strip that runs along the top of the footer, with a farmer walking across it. */
export const villageStrip = () => {
  const strip = document.createElement("div");
  strip.className = "scene";
  strip.setAttribute("aria-hidden", "true");
  const walker = document.createElement("div");
  walker.className = "scene__walker";
  walker.append(svg("0 0 40 64", "farmer", FARMER));
  const village = svg("0 0 1200 92", "scene__village", VILLAGE);
  village.setAttribute("preserveAspectRatio", "xMidYMax slice");
  strip.append(village, walker);
  return strip;
};

/** A seedling that draws its stem and opens its leaves one by one, then sways. */
export const sprout = () => svg("0 0 80 120", "sprout", `
  <path class="sprout__soil" d="M6 118q34-12 68 0"/>
  <path class="sprout__stem" pathLength="1" d="M40 116C40 90 36 70 42 34"/>
  <g class="sprout__leaf" style="--d:0"><path d="M40 96C26 94 18 84 16 76c12 0 22 8 24 20z"/></g>
  <g class="sprout__leaf sprout__leaf--r" style="--d:1"><path d="M39 78c14-2 24-10 26-20c-12 0-24 8-26 20z"/></g>
  <g class="sprout__leaf" style="--d:2"><path d="M40 58C28 56 22 46 22 38c10 2 18 10 18 20z"/></g>
  <circle class="sprout__bud" style="--d:3" cx="42" cy="32" r="3.5"/>`);
