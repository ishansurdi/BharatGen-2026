import { api } from "../api.js";
import { load, tile } from "../components.js";
import { h } from "../dom.js";
import { t } from "../i18n.js";

/** Live department counts and the grouped human-review queue. */
export function boardView() {
  const view = h("div", { "aria-live": "polite" });
  load(view, api.board, (data) => [
    h("h2", {}, t("boardTitle")),
    h("div", { class: "tiles" }, data.departments.map(tile)),
    h("h2", {}, t("reviewTitle")),
    data.review_groups.length
      ? data.review_groups.map((g) => h("article", { class: "card" },
        h("div", { class: "card__meta" }, `${g.size} ${t("reports")}`),
        h("ul", {}, g.texts.map((text) => h("li", {}, text)))))
      : h("p", {}, t("reviewEmpty")),
  ]);
  return view;
}
