import { api } from "../api.js";
import { complaintOutcome, engineSection, load, stats, summary } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { num, t } from "../i18n.js";
import { icon } from "../icons.js";

const STEPS = [1, 2, 3];

/** Hero with the search box and the cabinet, facts about the data, how it works, and results. */
export function searchView(state) {
  const input = h("textarea", { id: "query", rows: 2, maxlength: 500, "aria-describedby": "query-hint", placeholder: t("examples")[0] });
  const button = h("button", { class: "btn", type: "submit" }, icon("search"), t("searchButton"));
  const results = h("div", { id: "results", "aria-live": "polite" });
  const intro = h("div", {}, factsAbout(state.health), howItWorks());

  const complaintAction = (text) => {
    const box = h("div", {});
    box.append(h("button", {
      class: "btn btn--secondary btn--small", type: "button",
      onClick: () => load(box, () => api.fileComplaint(text), (entry) => complaintOutcome(entry, state.lookups), 1),
    }, t("fileComplaint")));
    return box;
  };

  const run = async (text) => {
    state.query = text.trim();
    if (!state.query) return input.focus();
    input.value = state.query;
    button.disabled = true;
    intro.hidden = true;
    await load(results, () => api.search(state.query), (data) => [
      summary(data.engines),
      CONFIG.engineOrder.filter((name) => data.engines[name]).map((name) =>
        engineSection(name, data.engines[name], state.lookups, name === CONFIG.complaintEngine && complaintAction(state.query))),
    ]);
    button.disabled = false;
  };

  const view = h("div", { class: "container" },
    h("div", { class: "hero" },
      h("div", {},
        h("p", { class: "hero__kicker" }, t("kicker")),
        h("h2", {}, t("heroTitle")),
        h("p", { class: "hero__lede" }, t("heroLede")),
        h("form", { class: "searchbox", role: "search", onSubmit: (e) => { e.preventDefault(); run(input.value); } },
          h("label", { for: "query" }, t("searchLabel")),
          input,
          h("div", { class: "searchbox__bar" }, h("span", { class: "hint", id: "query-hint" }, icon("mic"), t("searchHint")), button)),
        h("div", { class: "chips" },
          h("span", {}, t("examplesLabel")),
          t("examples").map((ex) => h("button", { class: "chip", type: "button", onClick: () => run(ex) }, ex)))),
      state.figure.el),
    intro,
    results);

  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run(input.value); } });
  if (state.query) run(state.query);
  return view;
}

/** Corpus sizes from /api/health, plus the one number that never changes. */
function factsAbout(health) {
  const counts = health?.engines ?? {};
  return stats([...CONFIG.engineOrder.filter((e) => counts[e] != null).map((e) => [num(counts[e]), t(`stat_${e}`)]), ["0", t("stat_generated")]]);
}

function howItWorks() {
  return h("section", { "aria-labelledby": "steps-title" },
    h("h2", { id: "steps-title", class: "visually-hidden" }, t("stepsTitle")),
    h("ol", { class: "steps" }, STEPS.map((n) => h("li", { class: "step" }, h("h3", {}, t(`step${n}Title`)), h("p", {}, t(`step${n}`))))));
}
