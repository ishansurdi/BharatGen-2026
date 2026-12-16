// Small single-series charts in plain HTML: one navy hue, a value on hover or focus,
// and a table view for screen readers and anyone who prefers numbers.
import { h } from "./dom.js";
import { currentLang, num, t } from "./i18n.js";

const share = (value, max) => `${max ? (value / max) * 100 : 0}%`;

const tableView = (rows) =>
  h("details", { class: "chart__table" }, h("summary", {}, t("showTable")),
    h("table", {},
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("tableLabel")), h("th", { scope: "col" }, t("tableCount")))),
      h("tbody", {}, rows.map(([label, value]) => h("tr", {}, h("th", { scope: "row" }, label), h("td", {}, num(value)))))));

/** Ranked horizontal bars, each labelled with its name and count. */
export function barList(title, items) {
  const max = Math.max(...items.map((i) => i.count));
  return h("figure", { class: "chart" },
    h("figcaption", {}, title),
    h("ol", { class: "bars", "aria-hidden": "true" }, items.map((i) => h("li", { class: "bars__row" },
      h("span", { class: "bars__label" }, i.label),
      h("span", { class: "bars__track" }, h("span", { class: "bars__fill grow", style: `--w:${share(i.count, max)}` })),
      h("span", { class: "bars__value" }, num(i.count))))),
    tableView(items.map((i) => [i.label, i.count])));
}

/** Twelve monthly columns; the busiest month is named, the rest show their count on hover. */
export function monthColumns(title, values) {
  const max = Math.max(...values);
  const names = values.map((_, m) => new Date(2025, m, 1).toLocaleDateString(`${currentLang()}-IN`, { month: "short" }));
  return h("figure", { class: "chart chart--wide" },
    h("figcaption", {}, title),
    h("div", { class: "cols", "aria-hidden": "true" }, values.map((v, m) => h("div", {
      class: `cols__col${v === max ? " is-peak" : ""}`, style: `--h:${share(v, max)}`, "data-tip": `${names[m]} · ${num(v)}`,
    },
      h("span", { class: "cols__bar grow" }),
      h("span", { class: "cols__name" }, names[m])))),
    tableView(values.map((v, m) => [names[m], v])));
}
