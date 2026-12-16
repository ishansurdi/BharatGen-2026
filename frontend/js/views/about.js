import { art, illustration, section } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { t } from "../i18n.js";

// Sections of the About page: anchor id, title key, paragraph keys, optional picture.
const PARTS = [
  { id: "sources", title: "sourcesTitle", table: true },
  { id: "accessibility", title: "a11yTitle", text: ["a11y1", "a11y2"], art: "accessibility" },
  { id: "privacy", title: "privacyTitle", text: ["privacy1", "privacy2"], art: "privacy" },
  { id: "disclaimer", title: "disclaimerTitle", text: ["disclaimer1", "disclaimer2"] },
  { id: "credits", title: "creditsTitle", text: ["credits1"] },
];

/** What Sahayak is, where its records come from, and the policies a public site must state. */
export function aboutView() {
  return h("div", { class: "container about" },
    h("nav", { class: "about__toc", "aria-label": t("aboutTitle") },
      h("ul", {}, PARTS.map((p) => h("li", {}, h("a", { href: `#/about/${p.id}` }, t(p.title)))))),
    h("div", { class: "about__body" },
      illustration("about", "illustration--about"),
      h("h1", {}, t("aboutTitle")),
      h("p", { class: "block__lede" }, t("about1")),
      h("p", {}, t("about2")),
      PARTS.map((p) => section(p.id, t(p.title), null,
        p.art && art(p.art, 40),
        p.table ? sourcesTable() : p.text.map((k) => h("p", {}, t(k)))))));
}

function sourcesTable() {
  return h("div", { class: "table-wrap" }, h("table", {},
    h("thead", {}, h("tr", {}, ["sourcesCol1", "sourcesCol2", "sourcesCol3"].map((k) => h("th", { scope: "col" }, t(k))))),
    h("tbody", {}, CONFIG.sources.map((s) => h("tr", {},
      h("th", { scope: "row" }, s.name),
      h("td", {}, h("a", { href: s.url, rel: "noopener", target: "_blank" }, s.by)),
      h("td", {}, t(s.used)))))));
}
