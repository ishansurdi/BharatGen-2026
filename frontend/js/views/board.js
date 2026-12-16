import { api } from "../api.js";
import { illustration, load, match, note, stats, tile } from "../components.js";
import { h } from "../dom.js";
import { count, currentLang, num, pick, t } from "../i18n.js";
import { icon } from "../icons.js";

const pct = (x) => Math.round(x * 100);
const fill = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t(key));
const FILTERS = ["all", "routed", "review", "repeat"];

/** The routing desk: how routing works, a live decision log with reasons, departments and the review queue. */
export function boardView(state, focus) {
  const body = h("div", { "aria-live": "polite" });
  const refresh = (highlight = focus) => load(body, api.board, (data) => desk(data, highlight, refresh), 4);
  refresh();
  return h("div", { class: "container board" },
    h("header", { class: "board__hero" },
      h("div", {},
        h("p", { class: "hero__kicker" }, t("boardKicker")),
        h("h1", {}, t("boardTitle")),
        h("p", { class: "hero__lede" }, t("boardLede")),
        note("info", "alert", h("p", {}, t("boardNote")))),
      state.figures.board.el),
    body);
}

function desk(data, highlight, refresh) {
  const names = Object.fromEntries(data.departments.map((d) => [d.id, pick(d.name)]));
  const log = data.log ?? [];
  const rules = data.rules ?? { assign_at: 0.6, repeat_at: 0.9, group_at: 0.75 };
  const max = Math.max(0, ...data.departments.map((d) => d.count));
  const entries = h("ol", { class: "log" }, log.map((e) => logEntry(e, names, rules, e.id === highlight)));
  if (highlight) requestAnimationFrame(() => document.getElementById(highlight)?.scrollIntoView({ block: "center" }));

  const filter = (kind) => {
    filters.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.value === kind)));
    entries.querySelectorAll(".log__entry").forEach((li) => {
      li.hidden = kind !== "all" && !(kind === "repeat" ? li.dataset.repeat : li.dataset.status === kind);
    });
  };
  const filters = h("div", { class: "segmented", role: "group", "aria-label": t("logTitle") },
    FILTERS.map((k) => h("button", { type: "button", value: k, "aria-pressed": String(k === "all"), onClick: () => filter(k) }, t(`filter_${k}`))));

  return [
    flow(rules),
    stats([
      [num(log.length), t("stat_filed")],
      [num(log.filter((e) => e.status === "routed").length), t("stat_assigned")],
      [num(log.filter((e) => e.status === "review").length), t("stat_review")],
      [num(log.filter((e) => e.repeat_of).length), t("stat_repeats")],
    ]),
    h("div", { class: "board__grid" },
      h("section", { class: "board__log", "aria-labelledby": "log-title" },
        h("div", { class: "board__head" }, h("div", {}, h("h2", { id: "log-title" }, t("logTitle")), h("p", { class: "block__lede" }, t("logLede"))), filters),
        tryIt(refresh),
        log.length ? entries : h("div", { class: "empty" }, illustration("empty"), h("p", {}, t("logEmpty")))),
      h("aside", { class: "board__side" },
        h("section", { "aria-labelledby": "dept-title" },
          h("h2", { id: "dept-title" }, t("deptTitle")),
          h("div", { class: "tiles" }, data.departments.map((d) => tile(d, max)))),
        h("section", { "aria-labelledby": "review-title" },
          h("h2", { id: "review-title" }, t("reviewTitle")),
          data.review_groups.length
            ? data.review_groups.map((g) => h("article", { class: "card" },
              h("div", { class: "card__top" }, h("h3", { class: "card__title" }, t("emerging")), h("span", { class: "chip chip--warn" }, count(g.size, "reports"))),
              h("ul", {}, g.texts.map((text) => h("li", {}, text)))))
            : h("div", { class: "empty" }, illustration("empty"), h("p", {}, t("reviewEmpty")))))),
  ];
}

/** The routing rules as a flow: arrive, compare, then assign, review or flag, with the live thresholds. */
const flow = (rules) => {
  const v = { a: pct(rules.assign_at), r: pct(rules.repeat_at) };
  const step = (n, iconName, kind = "") => h("li", { class: `flow__step ${kind}` },
    h("span", { class: "flow__icon" }, icon(iconName)),
    h("h3", {}, fill(`flow${n}`, v)), h("p", {}, fill(`flow${n}_d`, v)));
  return h("section", { class: "flow", "aria-labelledby": "flow-title" },
    h("h2", { id: "flow-title" }, t("flowTitle")),
    h("ol", { class: "flow__track" },
      step(1, "complaint"), step(2, "vector"),
      h("li", { class: "flow__branch" }, h("ol", {}, step(3, "check", "is-ok"), step(4, "alert", "is-warn"), step(5, "repeat", "is-info")))));
};

/** A small form that files a complaint live, then reloads the board with it highlighted. */
const tryIt = (refresh) => {
  const input = h("textarea", { id: "try", rows: 2, maxlength: 500, placeholder: t("examples")[1] });
  const send = h("button", { class: "btn", type: "submit" }, icon("complaint"), t("trySend"));
  return h("form", {
    class: "try", onSubmit: async (e) => {
      e.preventDefault();
      if (!input.value.trim()) return input.focus();
      send.disabled = true;
      try { refresh((await api.fileComplaint(input.value.trim())).id); } catch { send.disabled = false; }
    },
  }, h("label", { for: "try" }, t("tryTitle")), h("p", { class: "hint" }, t("tryHint")), input, h("div", {}, send));
};

const ago = (iso) => {
  const s = Math.round((new Date(iso) - Date.now()) / 1000);
  const [n, unit] = Math.abs(s) < 60 ? [s, "second"] : Math.abs(s) < 3600 ? [Math.round(s / 60), "minute"] : [Math.round(s / 3600), "hour"];
  return new Intl.RelativeTimeFormat(`${currentLang()}-IN`, { numeric: "auto" }).format(n, unit);
};

/** One line of the log: the request, the decision, and why, with the matches it rests on. */
function logEntry(e, names, rules, isNew) {
  const routed = e.status === "routed";
  const lead = routed && e.runner_up ? pct(e.score) - pct(e.runner_up.score) : null;
  return h("li", {
    class: `log__entry${isNew ? " is-new" : ""}`, id: e.id, "data-status": e.status, "data-repeat": e.repeat_of ? "1" : null,
  },
    h("div", { class: "log__head" },
      h("span", { class: "log__id" }, e.id),
      h("time", { datetime: e.time }, ago(e.time)),
      h("span", { class: `chip chip--${routed ? "ok" : "warn"}` }, icon(routed ? "check" : "alert"), t(`decision_${e.status}`)),
      e.repeat_of && h("span", { class: "chip" }, icon("repeat"), t("filter_repeat"))),
    h("p", { class: "log__text" }, `“${e.text}”`),
    h("div", { class: "log__decision" },
      routed
        ? [h("span", { class: "log__dept" }, icon("complaint"), names[e.department.id] ?? pick(e.department.name) ?? e.department.id), match(e.score)]
        : h("span", {}, fill("belowLine", { s: pct(e.closest?.[0]?.score ?? 0), a: pct(rules.assign_at) }))),
    h("details", { class: "log__why", open: isNew },
      h("summary", {}, t("why")),
      routed
        ? [h("p", {}, t("because")),
          h("ul", {}, (e.because ?? []).map((b) => h("li", {}, `“${pick(b.record.text)}”`, h("b", {}, ` ${pct(b.score)}%`)))),
          e.runner_up && h("p", { class: "hint" }, `${t("runnerUp")}: ${names[e.runner_up.key] ?? e.runner_up.key} (${pct(e.runner_up.score)}%) · ${fill("margin", { n: lead })}`)]
        : [h("p", {}, t("closestLabel")),
          h("ul", {}, (e.closest ?? []).map((c) => h("li", {}, names[c.key] ?? c.key, h("b", {}, ` ${pct(c.score)}%`))))],
      e.repeat_of && h("p", { class: "hint" }, `${t("repeat")}: “${e.repeat_of.text}” (${pct(e.repeat_of.score)}%)`)));
}
