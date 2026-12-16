import { art, helpline, section, stats } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { num, t } from "../i18n.js";

const STEPS = [1, 2, 3];
const TRUST = [1, 2, 3, 4];
const FAQ = [1, 2, 3, 4, 5];

/** The home page below the search box. `run` searches for a text. */
export const landing = (health, run) => [
  factsAbout(health),
  section("how", t("stepsTitle"), null,
    h("ol", { class: "steps" }, STEPS.map((n) => h("li", { class: "step" }, h("h3", {}, t(`step${n}Title`)), h("p", {}, t(`step${n}`)))))),
  section("engines", t("enginesTitle"), t("enginesLede"),
    h("div", { class: "engines" }, CONFIG.engineOrder.map((e) => h("article", { class: "engine" },
      art(e, 56),
      h("h3", {}, t(`eng_${e}_title`)),
      h("p", {}, t(`eng_${e}_desc`)),
      h("button", { class: "engine__try", type: "button", onClick: () => run(t(`eng_${e}_example`)) },
        h("span", {}, t("tryThis")), `“${t(`eng_${e}_example`)}”`))))),
  section("trust", t("trustTitle"), t("trustLede"),
    h("ul", { class: "trust" }, TRUST.map((n) => h("li", {}, art(`trust${n}`, 40), h("h3", {}, t(`trust${n}Title`)), h("p", {}, t(`trust${n}`)))))),
  section("languages", t("langTitle"), t("langLede"),
    h("ul", { class: "langs", "aria-label": t("langTitle") }, CONFIG.modelLanguages.map((l) => h("li", {}, l)))),
  section("helplines", t("helpTitle"), t("helpLede"),
    h("ul", { class: "helplines" }, CONFIG.helplines.map((x) => h("li", {}, helpline(x.number), h("span", {}, t(x.key)))))),
  section("faq", t("faqTitle"), null,
    h("div", { class: "faq" }, FAQ.map((n) => h("details", {}, h("summary", {}, t(`faq${n}q`)), h("p", {}, t(`faq${n}a`)))))),
];

/** Corpus sizes from /api/health, plus the one number that never changes. */
function factsAbout(health) {
  const counts = health?.engines ?? {};
  return stats([...CONFIG.engineOrder.filter((e) => counts[e] != null).map((e) => [num(counts[e]), t(`stat_${e}`)]), ["0", t("stat_generated")]]);
}
