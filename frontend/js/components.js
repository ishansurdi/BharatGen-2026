import { CONFIG } from "./config.js";
import { h } from "./dom.js";
import { count, num, pick, t } from "./i18n.js";
import { icon } from "./icons.js";

const pct = (score) => Math.round(Math.max(0, Math.min(1, score)) * 100);

/** Message box with an icon: kind is info, warn or ok. */
export const note = (kind, iconName, ...children) =>
  h("div", { class: `note note--${kind}`, role: kind === "warn" ? "status" : null },
    icon(iconName), h("div", { class: "note__body" }, ...children));

/** Row of toggle buttons; the pressed one matches `current`. */
export const segmented = (label, options, current, onPick) =>
  h("div", { class: "segmented", role: "group", "aria-label": label },
    options.map((o) => h("button", { type: "button", "aria-pressed": String(o.value === current), onClick: () => onPick(o.value) }, o.label)));

/** Match strength in words and a bar, so it never depends on colour alone. */
export function match(score) {
  const level = CONFIG.matchLevels.find((l) => score >= l.min).key;
  return h("div", { class: `match match--${level}` },
    `${t(`match_${level}`)} · ${pct(score)}%`,
    h("div", { class: "match__track", "aria-hidden": "true" }, h("div", { class: "match__fill", style: `width:${pct(score)}%` })));
}

/** Placeholder blocks shown while a request runs. */
export const skeleton = (rows = 3) =>
  h("div", { class: "skeleton", role: "status", "aria-label": t("searching") }, Array.from({ length: rows }, () => h("div", {})));

/** Show a skeleton in `container`, run `task`, then render its result or an error. */
export async function load(container, task, render, rows = 3) {
  container.setAttribute("aria-busy", "true");
  container.replaceChildren(skeleton(rows));
  try {
    container.replaceChildren(...[render(await task())].flat(Infinity).filter(Boolean));
  } catch (err) {
    console.error(err);
    container.replaceChildren(note("warn", "alert", t("error")));
  }
  container.removeAttribute("aria-busy");
}

/** Collapsible list of the records that made a result match. */
export const evidenceList = (items, field, label = t("why"), open = false) =>
  h("details", { open },
    h("summary", {}, label),
    h("ul", {}, items.map((e) => h("li", {}, `${pick(e.record[field])} — ${pct(e.score)}%`))));

/** A phone number as a tappable link. */
export const helpline = (number) =>
  /^[\d-]+$/.test(number ?? "") ? h("a", { href: `tel:${number.replace(/-/g, "")}` }, `${t("call")} ${number}`) : number;

/** One result card for any engine, shaped by CONFIG.engines[engine]. */
export function card(engine, result, lookups, muted = false) {
  const spec = CONFIG.engines[engine];
  const data = spec.lookup ? { name: result.key, ...result.record, ...lookups[spec.lookup]?.[result.key] } : result.record;
  const meta = spec.meta.map((f) => (f === "helpline" ? helpline(data[f]) : pick(data[f]))).filter(Boolean);
  return h("article", { class: `card${muted ? " card--muted" : ""}` },
    h("div", { class: "card__top" }, h("h3", { class: "card__title" }, pick(data[spec.title])), match(result.score)),
    h("p", { class: "card__body", lang: spec.bodyLang ?? null }, pick(data[spec.body]) ?? ""),
    meta.length > 0 && h("div", { class: "card__meta" }, meta.map((m) => h("span", {}, m))),
    spec.evidence && result.evidence?.length > 1 && evidenceList(result.evidence, spec.evidence));
}

/** A titled block of results from one engine, with a warning when nothing is confident. */
export function engineSection(engine, result, lookups, extra = null) {
  const confident = result.status === "ok";
  return h("section", { class: "section", id: `section-${engine}`, "aria-labelledby": `heading-${engine}` },
    h("div", { class: "section__head" },
      h("span", { class: "section__icon" }, icon(engine)),
      h("h2", { id: `heading-${engine}` }, t(`engine_${engine}`)),
      h("span", { class: "section__count" }, count(result.results.length, "results"))),
    !confident && note("warn", "alert", result.results.length ? t("noMatch") : t("noResults")),
    result.results.map((r) => card(engine, r, lookups, !confident)),
    extra);
}

/** Jump links to each engine's section, showing whether it found a confident answer. */
export const summary = (engines) =>
  h("nav", { class: "summary", "aria-label": t("results") },
    CONFIG.engineOrder.filter((e) => engines[e]).map((e) => h("a", {
      class: `chip chip--${engines[e].status === "ok" ? "ok" : "warn"}`, href: `#section-${e}`,
    }, icon(e), t(`engine_${e}`), icon(engines[e].status === "ok" ? "check" : "alert"))));

/** The routing slip for a filed complaint: where it went and why, or that a person will check it. */
export function complaintOutcome(entry, lookups) {
  const name = (id) => pick(lookups.departments?.[id]?.name) ?? id;
  const routed = entry.status === "routed";
  return [
    entry.repeat_of && note("info", "repeat", h("p", {}, `${t("repeat")}: “${entry.repeat_of.text}” (${pct(entry.repeat_of.score)}%)`)),
    h("div", { class: "slip", role: "status" },
      h("div", { class: `slip__head${routed ? "" : " slip__head--review"}` },
        icon(routed ? "check" : "alert"),
        routed ? `${t("routedTo")}: ${pick(entry.department.name) ?? entry.department.id}` : t("review")),
      routed && h("div", { class: "slip__body" },
        h("div", { class: "slip__row" }, match(entry.score), helpline(entry.department.helpline),
          entry.runner_up && h("span", {}, `${t("runnerUp")}: ${name(entry.runner_up.key)} (${pct(entry.runner_up.score)}%)`)),
        evidenceList(entry.because, CONFIG.engines[CONFIG.complaintEngine].evidence, t("because"), true))),
  ];
}

/** Department tile: name, live count, a bar against the busiest department, and its helpline. */
export const tile = (dept, max) =>
  h("div", { class: "tile" },
    h("div", { class: "tile__name" }, pick(dept.name)),
    h("div", { class: "tile__count" }, num(dept.count)),
    h("div", { class: "tile__bar", "aria-hidden": "true" }, h("div", { style: `width:${max ? (dept.count / max) * 100 : 0}%` })),
    dept.helpline && h("div", {}, helpline(dept.helpline)));

/** Big numbers about the data, each with a label. */
export const stats = (items) =>
  h("dl", { class: "stats" }, items.map(([value, label]) =>
    h("div", { class: "stat" }, h("dt", { class: "stat__label" }, label), h("dd", { class: "stat__value" }, value))));

/** An Icons8 picture named in CONFIG.art; decorative, so screen readers skip it. */
export const art = (name, size = 48) =>
  h("img", { class: "art", src: CONFIG.icons8(CONFIG.art[name]), alt: "", width: size, height: size, loading: "lazy" });

/** A line illustration from CONFIG.illustrations; decorative. */
export const illustration = (name, cls = "") =>
  h("img", { class: `illustration ${cls}`, src: CONFIG.illustrations[name], alt: "", loading: "lazy" });

/** A page section with an anchor id, a heading and an optional lede. */
export const section = (id, title, lede, ...children) =>
  h("section", { class: "block", id, "aria-labelledby": `${id}-title` },
    h("h2", { id: `${id}-title` }, title),
    lede && h("p", { class: "block__lede" }, lede),
    children);
