import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { h } from "./dom.js";
import { createFigure } from "./hero.js";
import { currentLang, setLang, t } from "./i18n.js";
import { reveal } from "./motion.js";
import { footer, header } from "./shell.js";
import { aboutView } from "./views/about.js";
import { boardView } from "./views/board.js";
import { searchView } from "./views/search.js";

// Pages in menu order. A route is #/<page> or #/<page>/<section id>.
const PAGES = {
  search: { icon: "search", render: searchView },
  board: { icon: "complaint", render: boardView },
  about: { icon: "records", render: aboutView },
};
const state = { query: "", scale: 1, lookups: {}, health: null, insights: null, figure: null };
const root = document.getElementById("app");

const route = () => {
  const [page, part] = location.hash.replace(/^#\/?/, "").split("/");
  return { page: PAGES[page] ? page : "search", part };
};

/** Draws the whole page. With `jump`, scrolls to the route's section (or the top). */
function render(jump = false) {
  const { page, part } = route();
  document.title = `${t(`nav_${page}`)} · ${CONFIG.appName}`;
  state.figure.relabel();
  root.replaceChildren(
    ...header(page, PAGES, state.scale, {
      lang: (code) => { setLang(code); render(); },
      scale: (scale) => { state.scale = scale; document.documentElement.style.setProperty("--text-scale", scale); render(); },
    }),
    h("main", { id: "main", tabindex: "-1" }, PAGES[page].render(state)),
    footer());
  reveal(root);
  if (jump) part ? document.getElementById(part)?.scrollIntoView() : scrollTo(0, 0);
}

async function start() {
  setLang(currentLang());
  state.figure = createFigure(CONFIG.figure, "figureLabel");
  const [board, health, insights] = await Promise.allSettled([api.board(), api.health(), api.insights()]);
  if (board.status === "fulfilled") state.lookups.departments = Object.fromEntries(board.value.departments.map((d) => [d.id, d]));
  if (health.status === "fulfilled") state.health = health.value;
  if (insights.status === "fulfilled") state.insights = insights.value;
  addEventListener("hashchange", () => render(true));
  render(true);
}

start();
