import { CONFIG } from "./config.js";
import { h } from "./dom.js";
import { pick, t } from "./i18n.js";

/** Coloured message box: kind is info, warn or ok. */
export const note = (kind, ...children) =>
  h("div", { class: `note note--${kind}`, role: kind === "warn" ? "status" : null }, ...children);

/** Similarity as a bar plus a percentage. */
export function scoreBar(score) {
  const pct = Math.round(Math.max(0, Math.min(1, score)) * 100);
  return h("div", { class: "score" },
    h("div", { class: "score__track", "aria-hidden": "true" }, h("div", { class: "score__fill", style: `width:${pct}%` })),
    `${pct}% ${t("match")}`);
}

/** Show a loading note in `container`, run `task`, then render its result or an error. */
export async function load(container, task, render) {
  container.replaceChildren(note("info", t("searching")));
  try {
    container.replaceChildren(...[render(await task())].flat(Infinity).filter(Boolean));
  } catch (err) {
    console.error(err);
    container.replaceChildren(note("warn", t("error")));
  }
}

/** Collapsible list of the records that made a result match. */
export function evidenceList(items, field, label = t("why"), open = false) {
  return h("details", { open },
    h("summary", {}, label),
    h("ul", {}, items.map((e) => h("li", {}, `${pick(e.record[field])} — ${Math.round(e.score * 100)}%`))));
}

/** One result card for any engine, shaped by CONFIG.engines[engine]. */
export function card(engine, result, lookups, muted = false) {
  const spec = CONFIG.engines[engine];
  const data = spec.lookup ? { name: result.key, ...result.record, ...lookups[spec.lookup]?.[result.key] } : result.record;
  const meta = spec.meta.map((f) => pick(data[f])).filter(Boolean);
  return h("article", { class: `card${muted ? " card--muted" : ""}` },
    h("h3", {}, pick(data[spec.title])),
    meta.length > 0 && h("div", { class: "card__meta" }, meta.map((m) => h("span", {}, m))),
    h("p", { class: "card__body" }, pick(data[spec.body]) ?? ""),
    scoreBar(result.score),
    spec.evidence && result.evidence?.length > 1 && evidenceList(result.evidence, spec.evidence));
}

/** A titled block of results from one engine, with a warning when nothing is confident. */
export function engineSection(engine, result, lookups, extra = null) {
  const id = `section-${engine}`;
  const confident = result.status === "ok";
  return h("section", { class: "section", "aria-labelledby": id },
    h("h2", { id, class: "section__head" }, h("span", { "aria-hidden": "true" }, CONFIG.engines[engine].icon), t(`engine_${engine}`)),
    !confident && note("warn", result.results.length ? t("noMatch") : t("noResults")),
    result.results.map((r) => card(engine, r, lookups, !confident)),
    extra);
}

/** What happened to a filed complaint: routed, sent to review, and whether it repeats one. */
export function complaintOutcome(entry, lookups) {
  const name = (id) => pick(lookups.departments?.[id]?.name) ?? id;
  return [
    entry.repeat_of && note("info", `🔁 ${t("repeat")}: “${entry.repeat_of.text}”`, scoreBar(entry.repeat_of.score)),
    entry.status === "routed"
      ? note("ok", h("strong", {}, `${t("routedTo")}: ${pick(entry.department.name) ?? entry.department.id}`),
        scoreBar(entry.score),
        evidenceList(entry.because, CONFIG.engines[CONFIG.complaintEngine].evidence, t("because"), true),
        entry.runner_up && h("p", {}, `${t("runnerUp")}: ${name(entry.runner_up.key)} (${Math.round(entry.runner_up.score * 100)}%)`))
      : note("warn", t("review")),
  ].filter(Boolean);
}

/** Department tile with its live count. */
export const tile = (dept) =>
  h("div", { class: "tile" }, h("div", { class: "tile__count" }, String(dept.count)), pick(dept.name));
