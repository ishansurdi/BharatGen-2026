import { api } from "../api.js";
import { complaintOutcome, engineSection, load } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { t } from "../i18n.js";

/** Search box, example chips and results from every engine. */
export function searchView(state) {
  const input = h("textarea", { id: "query", class: "input", rows: 3, maxlength: 500, "aria-describedby": "query-hint" });
  const button = h("button", { class: "btn", type: "submit" }, t("searchButton"));
  const results = h("div", { "aria-live": "polite" });

  const complaintAction = (text) => {
    const box = h("div", {});
    box.append(h("button", {
      class: "btn btn--small", type: "button",
      onClick: () => load(box, () => api.fileComplaint(text), (entry) => complaintOutcome(entry, state.lookups)),
    }, t("fileComplaint")));
    return box;
  };

  const run = async (text) => {
    state.query = text.trim();
    if (!state.query) return;
    input.value = state.query;
    button.disabled = true;
    await load(results, () => api.search(state.query), (data) => CONFIG.engineOrder
      .filter((name) => data.engines[name])
      .map((name) => engineSection(name, data.engines[name], state.lookups,
        name === CONFIG.complaintEngine && complaintAction(state.query))));
    button.disabled = false;
  };

  const view = h("div", {},
    h("form", { onSubmit: (e) => { e.preventDefault(); run(input.value); } },
      h("div", { class: "field" },
        h("label", { for: "query" }, t("searchLabel")),
        input,
        h("small", { id: "query-hint" }, t("searchHint"))),
      button),
    h("div", { class: "chips" },
      h("span", {}, t("examplesLabel")),
      t("examples").map((ex) => h("button", { class: "chip", type: "button", onClick: () => run(ex) }, ex))),
    results);

  if (state.query) run(state.query);
  return view;
}
