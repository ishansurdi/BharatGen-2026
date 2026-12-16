import { api } from "../api.js";
import { illustration, load, tile } from "../components.js";
import { h } from "../dom.js";
import { count, t } from "../i18n.js";

/** Live department counts beside the human-review queue, grouped into emerging issues. */
export function boardView() {
  const view = h("div", { class: "container board-grid", "aria-live": "polite" });
  load(view, api.board, (data) => {
    const max = Math.max(0, ...data.departments.map((d) => d.count));
    return [
      h("section", { "aria-labelledby": "board-title" },
        h("h1", { id: "board-title" }, t("boardTitle")),
        h("p", { class: "hero__lede" }, t("boardLede")),
        h("div", { class: "tiles" }, data.departments.map((d) => tile(d, max)))),
      h("section", { "aria-labelledby": "review-title" },
        h("h2", { id: "review-title" }, t("reviewTitle")),
        data.review_groups.length
          ? data.review_groups.map((g) => h("article", { class: "card" },
            h("div", { class: "card__top" }, h("h3", { class: "card__title" }, t("emerging")), h("span", { class: "chip chip--warn" }, count(g.size, "reports"))),
            h("ul", {}, g.texts.map((text) => h("li", {}, text)))))
          : h("div", { class: "empty" }, illustration("empty"), h("p", {}, t("reviewEmpty")))),
    ];
  }, 4);
  return view;
}
