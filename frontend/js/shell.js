import { helpline, segmented } from "./components.js";
import { CONFIG } from "./config.js";
import { h } from "./dom.js";
import { currentLang, t } from "./i18n.js";
import { icon } from "./icons.js";
import { villageStrip } from "./scene.js";

const logo = (size) => h("img", { src: CONFIG.logo, alt: "", width: size, height: size });

/** Utility bar, brand row and main menu. `pages` maps a route to {label, icon}. */
export const header = (route, pages, scale, actions) => [
  h("a", { class: "skip-link", href: "#main", onClick: (e) => { e.preventDefault(); document.getElementById("main").focus(); } }, t("skip")),
  h("div", { class: "utility" }, h("div", { class: "container" },
    h("p", {}, t("prototype")),
    h("div", { class: "utility__tools" },
      segmented(t("textSize"), CONFIG.textScales, scale, actions.scale),
      segmented(t("language"), CONFIG.languages.map((l) => ({ value: l.code, label: l.label })), currentLang(), actions.lang)))),
  h("header", { class: "header" }, h("div", { class: "container" },
    h("a", { class: "brand", href: "#/search" }, logo(44),
      h("span", {}, h("span", { class: "brand__name" }, CONFIG.appName), h("span", { class: "brand__sub" }, t("brandSub")))),
    h("p", { class: "badge" }, icon("vector"), t("poweredBy")))),
  h("nav", { class: "menu", "aria-label": t("nav_search") }, h("div", { class: "container" },
    h("ul", {}, Object.entries(pages).filter(([, p]) => p.icon).map(([key, p]) => h("li", {},
      h("a", { href: `#/${key}`, "aria-current": route === key ? "page" : null }, icon(p.icon), t(`nav_${key}`))))))),
];

const links = (title, items) =>
  h("div", { class: "footer__col" }, h("h2", {}, title),
    h("ul", {}, items.map(([href, label, external]) =>
      h("li", {}, h("a", { href, ...(external && { rel: "noopener", target: "_blank" }) }, label)))));

/** Four columns (about, explore, information, helplines) and a closing bar. */
export const footer = () =>
  h("footer", { class: "footer" },
    villageStrip(),
    h("div", { class: "container footer__grid" },
      h("div", { class: "footer__col footer__about" },
        h("a", { class: "brand brand--light", href: "#/search" }, logo(36), h("span", { class: "brand__name" }, CONFIG.appName)),
        h("p", {}, t("footerAbout")),
        h("p", { class: "badge badge--light" }, icon("vector"), t("poweredBy"))),
      links(t("footerExplore"), [
        ["#/search", t("nav_search")], ["#/search/how", t("howLink")], ["#/search/engines", t("enginesTitle")],
        ["#/board", t("nav_board")], ["#/search/faq", t("faqLink")]]),
      links(t("footerInfo"), [
        ["#/about", t("nav_about")], ["#/about/sources", t("sourcesTitle")], ["#/about/accessibility", t("a11yTitle")],
        ["#/about/privacy", t("privacyTitle")], ["#/about/disclaimer", t("disclaimerTitle")], [CONFIG.repo, t("sourceCode"), true]]),
      h("div", { class: "footer__col" }, h("h2", {}, t("footerHelp")),
        h("ul", {}, CONFIG.helplines.slice(0, 4).map((x) => h("li", {}, helpline(x.number), " · ", t(x.key)))))),
    h("div", { class: "footer__bar" }, h("div", { class: "container" },
      h("p", {}, t("rights")),
      h("p", {}, t("creditsLine")),
      h("p", {}, `${t("updatedLabel")}: `, h("time", { datetime: CONFIG.updated }, new Date(CONFIG.updated).toLocaleDateString(currentLang() === "en" ? "en-IN" : `${currentLang()}-IN`, { day: "numeric", month: "long", year: "numeric" }))))));
