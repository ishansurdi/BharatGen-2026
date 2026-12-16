import { barList, monthColumns } from "../charts.js";
import { art, helpline, section, stats } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { num, t } from "../i18n.js";

const STEPS = [1, 2, 3];
const TRUST = [1, 2, 3, 4];
const FAQ = [1, 2, 3, 4, 5];
const SVG = "http://www.w3.org/2000/svg";

/** The home page below the question. `run` searches for a text; `ask` returns to the box. */
export const landing = (state, run, ask) => [
  roads(state.figures.hero.el, run),
  section("how", t("stepsTitle"), null,
    h("ol", { class: "steps" }, STEPS.map((n) => h("li", { class: "step" }, h("h3", {}, t(`step${n}Title`)), h("p", {}, t(`step${n}`)))))),
  section("trust", t("trustTitle"), t("trustLede"),
    h("ul", { class: "trust" }, TRUST.map((n) => h("li", {}, art(`trust${n}`, 36), h("h3", {}, t(`trust${n}Title`)), h("p", {}, t(`trust${n}`)))))),
  state.insights && insights(state.insights),
  section("languages", t("langTitle"), t("langLede"),
    h("div", { class: "ribbon" },
      h("ul", { class: "langs", "aria-label": t("langTitle") }, CONFIG.modelLanguages.map((l) => h("li", {}, l))),
      h("ul", { class: "langs", "aria-hidden": "true" }, CONFIG.modelLanguages.map((l) => h("li", {}, l))))),
  section("faq", t("faqTitle"), null,
    h("div", { class: "faq" }, FAQ.map((n) => h("details", {}, h("summary", {}, t(`faq${n}q`)), h("p", {}, t(`faq${n}a`)))))),
  h("div", { class: "finale" },
    section("helplines", t("helpTitle"), t("helpLede"),
      h("ul", { class: "helplines" }, CONFIG.helplines.map((x) => h("li", {}, helpline(x.number), h("span", {}, t(x.key)))))),
    h("section", { class: "cta", "aria-labelledby": "cta-title" },
      h("h2", { id: "cta-title" }, t("ctaTitle")),
      h("p", {}, t("ctaText")),
      h("button", { class: "btn btn--light", type: "button", onClick: ask }, t("ctaButton")))),
];

/** Corpus sizes from /api/health, plus the one number that never changes. */
export function facts(health) {
  const counts = health?.engines ?? {};
  return stats([...CONFIG.engineOrder.filter((e) => counts[e] != null).map((e) => [num(counts[e]), t(`stat_${e}`)]), ["0", t("stat_generated")]]);
}

/** The question's road: down to the cabinet, then out to the three collections. */
function roads(figure, run) {
  return h("section", { class: "block roads", id: "engines", "aria-labelledby": "engines-title" },
    h("div", { class: "roads__head" },
      h("h2", { id: "engines-title" }, t("enginesTitle")),
      h("p", { class: "block__lede" }, t("enginesLede"))),
    h("div", { class: "roads__fork" }, figure),
    roadLines(),
    h("ol", { class: "dests" }, CONFIG.engineOrder.map((e, i) => h("li", { class: `dest dest--${e}`, style: `--i:${i}` },
      h("div", { class: "dest__top" }, art(e, 40, CONFIG.colors[e]), h("span", { class: "dest__no", "aria-hidden": "true" }, `0${i + 1}`)),
      h("h3", {}, t(`eng_${e}_title`)),
      h("p", {}, t(`eng_${e}_desc`)),
      h("button", { class: "dest__try", type: "button", onClick: () => run(t(`eng_${e}_example`)) },
        h("span", {}, t("tryThis")), `“${t(`eng_${e}_example`)}”`)))));
}

/** Three roads drawn from the fork to each collection's column; decorative. */
function roadLines() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "roads__lines");
  svg.setAttribute("viewBox", "0 0 1200 160");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const paths = { farmer: "M600 0 C600 90 200 60 200 160", complaint: "M600 0 L600 160", legal: "M600 0 C600 90 1000 60 1000 160" };
  CONFIG.engineOrder.forEach((e, i) => ["road", "lane"].forEach((kind) => {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("d", paths[e]);
    p.setAttribute("pathLength", "1");
    p.setAttribute("vector-effect", "non-scaling-stroke");
    p.setAttribute("class", `roads__${kind} roads__${kind}--${e}`);
    p.style.setProperty("--i", i);
    svg.append(p);
  }));
  return svg;
}

/** What the farmer records are about, counted from the data itself. */
const insights = (data) =>
  section("insights", t("insightsTitle"), t("insightsLede").replace("{n}", num(data.total)).replace("{d}", num(data.districts)),
    h("div", { class: "charts" },
      barList(t("chartTopics"), data.topics),
      barList(t("chartCrops"), data.crops),
      monthColumns(t("chartMonths"), data.months)));
