import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { h } from "./dom.js";
import { currentLang, setLang, t } from "./i18n.js";
import { boardView } from "./views/board.js";
import { searchView } from "./views/search.js";

const VIEWS = { search: { label: "tabSearch", render: searchView }, board: { label: "tabBoard", render: boardView } };
const state = { tab: "search", query: "", scale: 1, lookups: {} };
const root = document.getElementById("app");

/** Row of toggle buttons; the pressed one matches `current`. */
const toggles = (label, options, current, onPick) =>
  h("div", { class: "toolbar", role: "group", "aria-label": label },
    options.map((o) => h("button", {
      class: "btn btn--ghost btn--small", type: "button", "aria-pressed": String(o.value === current),
      onClick: () => onPick(o.value),
    }, o.label)));

function render() {
  document.title = `${CONFIG.appName} · ${t("tagline")}`;
  root.replaceChildren(
    h("a", { class: "skip-link", href: "#main" }, t("skip")),
    h("div", { class: "banner" }, h("div", { class: "container" }, t("prototype"))),
    h("header", { class: "header" }, h("div", { class: "container" },
      h("div", {}, h("h1", {}, CONFIG.appName), h("p", {}, t("tagline"))),
      h("div", { class: "toolbar" },
        toggles(t("language"), CONFIG.languages.map((l) => ({ value: l.code, label: l.label })), currentLang(),
          (code) => { setLang(code); render(); }),
        toggles(t("textSize"), CONFIG.textScales.map((s, i) => ({ value: s, label: ["A-", "A", "A+"][i] })), state.scale,
          (scale) => { state.scale = scale; document.documentElement.style.setProperty("--text-scale", scale); render(); })))),
    h("main", { id: "main", tabindex: "-1" }, h("div", { class: "container" },
      h("div", { class: "tabs", role: "tablist" }, Object.entries(VIEWS).map(([key, v]) => h("button", {
        class: "tab", role: "tab", type: "button", "aria-selected": String(state.tab === key),
        onClick: () => { state.tab = key; render(); },
      }, t(v.label)))),
      h("div", { role: "tabpanel" }, VIEWS[state.tab].render(state)))),
    h("footer", { class: "footer" }, h("div", { class: "container" }, t("footer"))));
}

async function start() {
  setLang(currentLang());
  try {
    const board = await api.board();
    state.lookups.departments = Object.fromEntries(board.departments.map((d) => [d.id, d]));
  } catch (err) {
    console.warn("Department list unavailable", err);
  }
  render();
}

start();
