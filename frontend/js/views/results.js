import { api } from "../api.js";
import { card, complaintOutcome, engineSection, helpline, load } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { count, num, t } from "../i18n.js";
import { icon } from "../icons.js";
import { sprout } from "../scene.js";
import { searchBox } from "./search.js";

// Scripts by Unicode block, each named in itself; the first one with letters in the question wins.
const SCRIPTS = [
  [/[ऀ-ॿ]/, "देवनागरी"], [/[ঀ-৿]/, "বাংলা"], [/[਀-੿]/, "ਗੁਰਮੁਖੀ"],
  [/[઀-૿]/, "ગુજરાતી"], [/[଀-୿]/, "ଓଡ଼ିଆ"], [/[஀-௿]/, "தமிழ்"],
  [/[ఀ-౿]/, "తెలుగు"], [/[ಀ-೿]/, "ಕನ್ನಡ"], [/[ഀ-ൿ]/, "മലയാളം"],
  [/[؀-ۿ]/, "اردو"], [/[A-Za-z]/, "Latin"],
];
const scriptOf = (text) => SCRIPTS.find(([re]) => re.test(text))?.[1] ?? "—";
const fill = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t(key));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The results of one question, at #/results/<question>: what was asked, how it was found, what was found. */
export function resultsView(state, part) {
  const query = decodeURIComponent(part ?? "").trim();
  if (!query) { location.hash = "#/search"; return h("div", {}); }
  state.query = query;

  const { form } = searchBox(query, true);
  const trace = traceSteps(query, state.health);
  const index = h("nav", { class: "drawers", "aria-label": t("drawerIndex") });
  const spot = h("div", { class: "spot-slot" });
  const list = h("div", { class: "results__list", id: "results", "aria-live": "polite" });
  const started = performance.now();

  load(list, () => api.search(query), (data) => {
    const engines = CONFIG.engineOrder.filter((name) => data.engines[name]);
    const sure = engines.filter((e) => data.engines[e].status === "ok").length;
    trace.finish(Math.round(performance.now() - started), sure, engines.length - sure);
    index.replaceChildren(...engines.map((e, i) => drawerFront(e, i, data.engines[e])));
    const best = bestOf(engines, data.engines);
    spot.replaceChildren(best ? spotlight(best, query, state.lookups) : notFound());
    const rest = engines.map((name) => {
      const result = data.engines[name];
      const shown = best?.engine === name ? { ...result, results: result.results.slice(1) } : result;
      const action = name === CONFIG.complaintEngine && best?.engine !== name && complaintAction(query, state.lookups);
      return (shown.results.length || action) && engineSection(name, shown, state.lookups, action);
    });
    return [
      h("div", { class: "results__also" }, h("h2", {}, t("alsoFound")), h("p", {}, t("alsoFoundLede"))),
      rest,
      best && notFound(),
    ];
  });

  return h("div", { class: "container results" },
    h("nav", { class: "crumbs", "aria-label": t("crumbs") },
      h("a", { href: "#/search" }, t("nav_search")), h("span", { "aria-hidden": "true" }, "›"), h("span", { "aria-current": "page" }, t("nav_results"))),
    h("header", { class: "ask" },
      h("div", { class: "ask__text" },
        h("p", { class: "hero__kicker" }, t("youAsked")),
        h("h1", { class: "ask__quote" }, `“${query}”`),
        h("p", { class: "ask__meta" },
          h("span", {}, `${t("scriptLabel")}: ${scriptOf(query)}`), h("span", {}, `${num(query.length)} ${t("charsLabel")}`))),
      h("div", { class: "ask__form" }, h("p", {}, t("changeQuestion")), form)),
    spot,
    h("div", { class: "results__grid" },
      h("aside", { class: "results__side" }, state.figures.hero.el, index, trace.el),
      list));
}

/** The single strongest confident result across all collections, if any. */
const bestOf = (engines, results) => engines
  .filter((e) => results[e].status === "ok" && results[e].results.length)
  .map((engine) => ({ engine, result: results[engine].results[0] }))
  .reduce((a, b) => (!a || b.result.score > a.result.score ? b : a), null);

/** The best match, given the room: which drawer it came from, the answer, and what to do next. */
function spotlight({ engine, result }, query, lookups) {
  const answer = card(engine, result, lookups);
  answer.classList.add("card--spot");
  return h("section", { class: `spot is-${engine}`, "aria-labelledby": "spot-title" },
    h("p", { class: "spot__kicker", id: "spot-title" },
      h("span", { class: "spot__badge" }, icon("check"), t("bestMatch")), h("span", {}, icon(engine), t(`engine_${engine}`))),
    answer,
    engine === CONFIG.complaintEngine && complaintAction(query, lookups),
    sprout());
}

/** Four steps from question to answer, ticked off one by one when the answer arrives. */
function traceSteps(query, health) {
  const records = Object.values(health?.engines ?? {}).reduce((a, b) => a + b, 0);
  const steps = [
    ["trace1", `${num(query.length)} ${t("charsLabel")} · ${scriptOf(query)}`],
    ["trace2", "…"],
    ["trace3", fill("trace3_detail", { n: num(records) })],
    ["trace4", "…"],
  ].map(([key, detail], i) => h("li", { class: `trace__step${i === 0 ? " is-done" : i === 1 ? " is-active" : ""}` },
    h("span", { class: "trace__dot", "aria-hidden": "true" }, icon("check")),
    h("span", { class: "trace__name" }, t(key)),
    h("span", { class: "trace__detail" }, detail)));
  const el = h("section", { class: "trace", "aria-label": t("traceTitle") },
    h("h2", { class: "trace__title" }, t("traceTitle")), h("ol", {}, steps));
  const finish = (ms, sure, unsure) => {
    steps[1].querySelector(".trace__detail").textContent = fill("trace2_detail", { ms: num(ms) });
    steps[3].querySelector(".trace__detail").textContent = fill("trace4_detail", { c: sure, w: unsure });
    steps.forEach((s, i) => setTimeout(() => {
      s.classList.remove("is-active");
      s.classList.add("is-done");
      steps[i + 1]?.classList.add("is-active");
    }, still() ? 0 : i * 260));
  };
  return { el, finish };
}

/** A drawer front for each collection: its dot code, name and how sure we are; it scrolls to its results. */
const drawerFront = (engine, i, result) =>
  h("button", {
    type: "button", class: `drawer drawer--${result.status === "ok" ? "ok" : "warn"} is-${engine}`, style: `--i:${i}`,
    onClick: () => document.getElementById(`section-${engine}`)?.scrollIntoView({ behavior: still() ? "auto" : "smooth" }),
  },
    h("span", { class: "drawer__dots", "aria-hidden": "true" }, Array.from({ length: i + 1 }, () => h("i", {}))),
    h("span", { class: "drawer__name" }, icon(engine), t(`engine_${engine}`)),
    h("span", { class: "drawer__state" }, icon(result.status === "ok" ? "check" : "alert"),
      result.status === "ok" ? count(result.results.length, "results") : t("unsure")),
    h("span", { class: "drawer__handle", "aria-hidden": "true" }));

/** Send the question as a complaint; show the routing slip and a link to its line on the board. */
function complaintAction(text, lookups) {
  const box = h("div", { class: "complaint-action" });
  box.append(
    h("p", {}, t("complaintPrompt")),
    h("button", {
      class: "btn btn--secondary", type: "button",
      onClick: () => load(box, () => api.fileComplaint(text), (entry) => [
        complaintOutcome(entry, lookups),
        h("a", { class: "btn btn--small btn--secondary", href: `#/board/${entry.id}` }, t("openOnBoard"), " →"),
      ], 1),
    }, icon("complaint"), t("fileComplaint")));
  return box;
}

/** What to do when nothing fits: fewer words, or a helpline. */
const notFound = () =>
  h("section", { class: "notfound" },
    h("h2", {}, t("notFoundTitle")),
    h("p", {}, t("notFoundText")),
    h("ul", {}, CONFIG.helplines.slice(0, 3).map((x) => h("li", {}, helpline(x.number), ` · ${t(x.key)}`))));

