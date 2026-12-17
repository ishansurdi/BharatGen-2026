import { api } from "../api.js";
import { card, complaintOutcome, helpline, load } from "../components.js";
import { CONFIG } from "../config.js";
import { h } from "../dom.js";
import { pick, t } from "../i18n.js";
import { icon } from "../icons.js";
import { sprout } from "../scene.js";
import { searchBox } from "./search.js";

const fill = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t(key));

/**
 * The results of one question, at #/results/<question>: the question, then only its answer.
 * The answer is shown in the language the question was asked in, when the record has that language.
 */
export function resultsView(state, part) {
  const query = decodeURIComponent(part ?? "").trim();
  if (!query) { location.hash = "#/search"; return h("div", {}); }
  state.query = query;

  const { form } = searchBox(query, true);
  const answer = h("div", { class: "results__answer", "aria-live": "polite" });

  load(answer, () => api.search(query), (data) => {
    const engines = CONFIG.engineOrder.filter((name) => data.engines[name]);
    const best = bestOf(engines, data.engines);
    if (!best) return notFound();
    // A strong law match leads, as the law card, even when an office scored a little higher;
    // the office then follows as "Register a complaint".
    const law = data.engines.legal;
    const main = law?.status === "ok" && law.results[0]?.score >= CONFIG.lawFirstAt
      ? { engine: "legal", result: law.results[0] } : best;
    const office = data.engines[CONFIG.complaintEngine];
    const offer = main.engine !== CONFIG.complaintEngine && office?.status === "ok" && office.results.length
      && complaintOffer(office.results[0], query, state.lookups, data.language);
    return [spotlight(main, query, state.lookups, data.language), offer];
  });

  return h("div", { class: "container results results--answer" },
    h("nav", { class: "crumbs", "aria-label": t("crumbs") },
      h("a", { href: "#/search" }, t("nav_search")), h("span", { "aria-hidden": "true" }, "›"), h("span", { "aria-current": "page" }, t("nav_results"))),
    h("header", { class: "ask" },
      h("div", { class: "ask__text" },
        h("p", { class: "hero__kicker" }, t("youAsked")),
        h("h1", { class: "ask__quote" }, `“${query}”`)),
      h("div", { class: "ask__form" }, h("p", {}, t("changeQuestion")), form)),
    answer);
}

/** The single strongest confident result across all collections, if any. */
const bestOf = (engines, results) => engines
  .filter((e) => results[e].status === "ok" && results[e].results.length)
  .map((engine) => ({ engine, result: results[engine].results[0] }))
  .reduce((a, b) => (!a || b.result.score > a.result.score ? b : a), null);

/** The language the answer on screen is written in: farmer answers as recorded, the rest as picked. */
const storedIn = (engine, result, language) => {
  const text = CONFIG.engines[engine].bodyLang ? String(result.record[CONFIG.engines[engine].body] ?? "") : null;
  if (text === null) return language.shown;
  return /[\u0900-\u097F]/.test(text) ? "mr" : "en";
};

/** The answer, given the room, and what to do next. */
function spotlight({ engine, result }, query, lookups, language) {
  const answer = card(engine, result, lookups, false, 0, { plain: true, lang: language?.shown });
  answer.classList.add("card--spot");
  return h("section", { class: `spot is-${engine}`, "aria-labelledby": "spot-title" },
    h("p", { class: "spot__kicker", id: "spot-title" }, h("span", { class: "spot__badge" }, icon("check"), t("yourAnswer"))),
    answer,
    language && language.asked !== storedIn(engine, result, language) &&
      h("p", { class: "spot__lang" }, fill("shownIn", { lang: t(`langName_${storedIn(engine, result, language)}`) })),
    engine === CONFIG.complaintEngine && complaintAction(query, lookups),
    sprout());
}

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

/**
 * When the answer is a law or farmer answer but the problem also needs an office (fraud, threats,
 * fake seed): which department handles it, its helpline, and a button to register the complaint.
 */
function complaintOffer(result, query, lookups, language) {
  const dept = lookups.departments?.[result.key] ?? {};
  const name = pick(dept.name, language?.shown) || result.key;
  return h("section", { class: "offer", "aria-labelledby": "offer-title" },
    h("div", { class: "offer__head" },
      h("span", { class: "offer__icon", "aria-hidden": "true" }, icon("complaint")),
      h("div", {},
        h("h2", { id: "offer-title" }, t("offerTitle")),
        h("p", {}, fill("offerText", { dept: name })))),
    h("div", { class: "offer__dept" },
      h("strong", {}, name),
      pick(dept.description, language?.shown) && h("span", {}, pick(dept.description, language?.shown)),
      dept.helpline && h("span", { class: "offer__call" }, helpline(dept.helpline))),
    complaintAction(query, lookups));
}

/** What to do when nothing fits: fewer words, or a helpline. */
const notFound = () =>
  h("section", { class: "notfound" },
    h("h2", {}, t("notFoundTitle")),
    h("p", {}, t("notFoundText")),
    h("ul", {}, CONFIG.helplines.slice(0, 3).map((x) => h("li", {}, helpline(x.number), ` · ${t(x.key)}`))));

