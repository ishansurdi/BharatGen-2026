import { api } from "../api.js";
import { complaintOutcome, engineSection, load, summary } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { t } from "../i18n.js";
import { icon } from "../icons.js";
import { cyclePlaceholder } from "../motion.js";
import { landing } from "./landing.js";

/** Hero with the search box and the cabinet, the results, then the rest of the home page. */
export function searchView(state) {
  const input = h("textarea", { id: "query", rows: 2, maxlength: 500, "aria-describedby": "query-hint", placeholder: t("examples")[0] });
  const button = h("button", { class: "btn", type: "submit" }, icon("search"), t("searchButton"));
  const results = h("div", { id: "results", "aria-live": "polite" });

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
    results.scrollIntoView({ block: "start", behavior: "smooth" });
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
        h("h1", {}, t("heroTitle")),
        h("p", { class: "hero__lede" }, t("heroLede")),
        h("form", { class: "searchbox", role: "search", onSubmit: (e) => { e.preventDefault(); run(input.value); } },
          h("label", { for: "query" }, t("searchLabel")),
          input,
          h("div", { class: "searchbox__bar" }, h("span", { class: "hint", id: "query-hint" }, icon("mic"), t("searchHint")), button)),
        h("div", { class: "chips" },
          h("span", {}, t("examplesLabel")),
          t("examples").map((ex) => h("button", { class: "chip", type: "button", onClick: () => run(ex) }, ex)))),
      state.figure.el),
    results,
    landing(state, run, () => { scrollTo({ top: 0, behavior: "smooth" }); input.focus({ preventScroll: true }); }));

  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run(input.value); } });
  cyclePlaceholder(input, t("examples"));
  if (state.query) run(state.query);
  return view;
}
