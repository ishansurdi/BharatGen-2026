import { api } from "./api.js";
import { segmented } from "./components.js";
import { CONFIG } from "./config.js";
import { h } from "./dom.js";
import { createFigure } from "./hero.js";
import { currentLang, setLang, t } from "./i18n.js";
import { icon } from "./icons.js";
import { boardView } from "./views/board.js";
import { searchView } from "./views/search.js";

const VIEWS = {
  search: { label: "tabSearch", icon: "search", render: searchView },
  board: { label: "tabBoard", icon: "complaint", render: boardView },
};
const state = { tab: "search", query: "", scale: 1, lookups: {}, health: null, figure: null };
const root = document.getElementById("app");

function render() {
  document.title = `${CONFIG.appName} · ${t("brandSub")}`;
  state.figure.relabel();
  root.replaceChildren(
    h("a", { class: "skip-link", href: "#main" }, t("skip")),
    h("div", { class: "banner" }, h("div", { class: "container" }, t("prototype"))),
    h("header", { class: "header" }, h("div", { class: "container" },
      h("div", { class: "brand" },
        h("span", { class: "brand__mark" }, icon("records")),
        h("div", {}, h("h1", {}, CONFIG.appName), h("p", {}, t("brandSub")))),
      h("div", { class: "header__tools" },
        segmented(t("language"), CONFIG.languages.map((l) => ({ value: l.code, label: l.label })), currentLang(),
          (code) => { setLang(code); render(); }),
        segmented(t("textSize"), CONFIG.textScales, state.scale,
          (scale) => { state.scale = scale; document.documentElement.style.setProperty("--text-scale", scale); render(); })))),
    h("nav", { class: "nav", "aria-label": t("tabSearch") }, h("div", { class: "container" },
      h("div", { class: "tabs", role: "tablist" }, Object.entries(VIEWS).map(([key, v]) => h("button", {
        class: "tab", role: "tab", type: "button", "aria-selected": String(state.tab === key), "aria-controls": "main",
        onClick: () => { state.tab = key; render(); },
      }, icon(v.icon), t(v.label)))))),
    h("main", { id: "main", tabindex: "-1", role: "tabpanel" }, VIEWS[state.tab].render(state)),
    h("footer", { class: "footer" }, h("div", { class: "container" }, h("p", {}, t("footer")), h("p", {}, t("sources")))));
}

async function start() {
  setLang(currentLang());
  state.figure = createFigure(CONFIG.figure, "figureLabel");
  const [board, health] = await Promise.allSettled([api.board(), api.health()]);
  if (board.status === "fulfilled") state.lookups.departments = Object.fromEntries(board.value.departments.map((d) => [d.id, d]));
  if (health.status === "fulfilled") state.health = health.value;
  render();
}

start();
