import { h } from "../dom.js";
import { t } from "../i18n.js";
import { icon } from "../icons.js";
import { cyclePlaceholder } from "../motion.js";
import { facts, landing } from "./landing.js";
import { sprout } from "../scene.js";

/** Opens the results page for a question; results always live at their own address. */
export const ask = (text) => {
  const q = text.trim();
  if (q) location.hash = `#/results/${encodeURIComponent(q)}`;
  return Boolean(q);
};

/** The search box, shared by the home page and the results page. */
export function searchBox(value = "", compact = false) {
  const input = h("textarea", { id: "query", rows: compact ? 1 : 2, wrap: compact ? "off" : null, maxlength: 500, "aria-describedby": compact ? null : "query-hint", placeholder: t("examples")[0] });
  input.value = value;
  const submit = () => { if (!ask(input.value)) input.focus(); };
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } });
  if (!value) cyclePlaceholder(input, t("examples"));
  const form = h("form", { class: `searchbox${compact ? " searchbox--compact" : ""}`, role: "search", onSubmit: (e) => { e.preventDefault(); submit(); } },
    h("label", { for: "query", class: compact ? "visually-hidden" : null }, t("searchLabel")),
    input,
    h("div", { class: "searchbox__bar" },
      !compact && h("span", { class: "hint", id: "query-hint" }, icon("mic"), t("searchHint")),
      h("button", { class: "btn", type: "submit" }, icon("search"), t("searchButton"))));
  return { form, input };
}

/** Home: the question in the middle, its road to the cabinet, then the rest of the home page. */
export function searchView(state) {
  const { form, input } = searchBox();
  return h("div", { class: "container" },
    h("div", { class: "hero" },
      h("p", { class: "hero__kicker" }, t("kicker")),
      h("h1", {}, t("heroTitle")),
      h("p", { class: "hero__lede" }, t("heroLede")),
      h("div", { class: "hero__ask" }, form, sprout()),
      h("div", { class: "chips" },
        h("span", {}, t("examplesLabel")),
        t("examples").map((ex) => h("button", { class: "chip", type: "button", onClick: () => ask(ex) }, ex))),
      facts(state.health)),
    landing(state, ask, () => { scrollTo({ top: 0, behavior: "smooth" }); input.focus({ preventScroll: true }); }));
}
