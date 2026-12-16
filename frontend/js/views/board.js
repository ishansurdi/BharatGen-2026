import { api } from "../api.js";
import { illustration, load, match, note, tile } from "../components.js";
import { h } from "../dom.js";
import { count, pick, t } from "../i18n.js";
import { icon } from "../icons.js";

const pct = (x) => Math.round(x * 100);
const fill = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t(key));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** The routing desk: how routing works, played on real complaints, then every decision and its reason. */
export function boardView(state, focus) {
  const body = h("div", { "aria-live": "polite" });
  load(body, api.board, (data) => desk(data, focus), 4);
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

function desk(data, highlight) {
  const names = Object.fromEntries(data.departments.map((d) => [d.id, pick(d.name)]));
  const log = data.log ?? [];
  const rules = data.rules ?? { assign_at: 0.6, repeat_at: 0.9 };
  const max = Math.max(0, ...data.departments.map((d) => d.count));
  if (highlight) requestAnimationFrame(() => document.getElementById(highlight)?.scrollIntoView({ block: "center" }));
  return [
    flowChart(rules, log, names),
    h("div", { class: "board__grid" },
      h("section", { class: "board__log", "aria-labelledby": "log-title" },
        h("h2", { id: "log-title" }, t("logTitle")),
        h("p", { class: "block__lede" }, t("logLede")),
        log.length
          ? h("ol", { class: "log" }, log.map((e) => logEntry(e, names, rules, e.id === highlight)))
          : h("div", { class: "empty" }, illustration("empty"), h("p", {}, t("logEmpty")))),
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

/** Which way one complaint went, its score, and what to say at the end of the arrow. */
const outcome = (e, names) => {
  if (e.status === "routed") return { kind: "ok", score: e.score, says: names[e.department.id] ?? pick(e.department.name) };
  return { kind: "warn", score: e.closest?.[0]?.score ?? 0, says: t("decision_review") };
};

/**
 * The routing rules as a flow chart that replays the latest complaints through it: the slip arrives,
 * the arrow carries it to the comparison, the score fills against the line, and one branch lights up.
 */
function flowChart(rules, log, names) {
  const v = { a: pct(rules.assign_at), r: pct(rules.repeat_at) };
  const slip = h("p", { class: "flow__slip" });
  const bar = h("i");
  const score = h("b", {}, "—");
  const text = (n) => [h("h3", {}, fill(`flow${n}`, v)), h("p", {}, fill(`flow${n}_d`, v))];
  const node = (n, iconName, extra) => h("li", { class: "flow__node" }, h("span", { class: "flow__icon" }, icon(iconName)), text(n), extra);
  const wire = () => h("li", { class: "flow__wire", "aria-hidden": "true" }, h("i"));
  const outs = Object.fromEntries([["ok", 3, "check"], ["warn", 4, "alert"], ["info", 5, "repeat"]].map(([kind, n, name]) =>
    [kind, h("li", { class: `flow__out is-${kind}` },
      h("span", { class: "flow__icon" }, icon(name)), h("div", {}, text(n), h("span", { class: "flow__result" })))]));
  const fork = h("li", { class: "flow__fork" }, h("ol", {}, Object.values(outs)));
  const steps = [
    node(1, "complaint", slip), wire(),
    node(2, "vector", h("div", { class: "flow__gauge", style: `--line:${v.a}%` }, h("span", { class: "flow__meter" }, bar), score)),
    wire(), fork,
  ];
  const chart = h("ol", { class: "flow__chart" }, steps);

  // Each part of one complaint's journey, set only when its step lights up.
  const arrive = (e) => { slip.textContent = `“${e.text}”`; };
  const measure = (o) => { bar.style.width = `${pct(o.score)}%`; score.textContent = `${pct(o.score)}%`; };
  const land = (e, o) => {
    outs[o.kind].querySelector(".flow__result").textContent = `→ ${o.says}`;
    if (e.repeat_of) outs.info.querySelector(".flow__result").textContent = `→ “${e.repeat_of.text}”`;
    return [outs[o.kind], e.repeat_of && outs.info].filter(Boolean);
  };
  const reset = () => {
    chart.querySelectorAll(".is-lit").forEach((el) => el.classList.remove("is-lit"));
    chart.querySelectorAll(".flow__result").forEach((el) => { el.textContent = ""; });
    bar.style.width = "0";
    score.textContent = "—";
  };

  // Replay the latest few complaints, one at a time, until the page changes.
  const recent = log.slice(0, 4);
  const lit = (el) => el.classList.add("is-lit");
  if (recent.length && !still()) {
    chart.classList.add("is-playing");
    (async () => {
      for (let k = 0; ; k++) {
        await wait(k ? 500 : 400);
        if (!chart.isConnected) return;
        reset();
        const e = recent[k % recent.length];
        const o = outcome(e, names);
        arrive(e); lit(steps[0]); await wait(800);
        lit(steps[1]); await wait(650);
        lit(steps[2]); await wait(60); measure(o); await wait(1100);
        lit(steps[3]); await wait(650);
        lit(fork); await wait(400);
        land(e, o).forEach(lit); await wait(3600);
      }
    })();
  } else {
    if (recent.length) { const o = outcome(recent[0], names); arrive(recent[0]); measure(o); land(recent[0], o); }
    chart.querySelectorAll(".flow__node, .flow__wire, .flow__fork, .flow__out").forEach(lit);
  }

  return h("section", { class: "flow", "aria-labelledby": "flow-title" },
    h("h2", { id: "flow-title" }, t("flowTitle")),
    h("p", { class: "block__lede" }, t("flowLede")),
    chart);
}

/** One line of the log: what was asked, where it went, and why. */
function logEntry(e, names, rules, isNew) {
  const routed = e.status === "routed";
  return h("li", { class: `log__entry${isNew ? " is-new" : ""}`, id: e.id, "data-status": e.status },
    h("p", { class: "log__text" }, `“${e.text}”`),
    h("div", { class: "log__decision" },
      routed
        ? [h("span", { class: "log__dept" }, icon("check"), `${t("decision_routed")}: ${names[e.department.id] ?? pick(e.department.name)}`), match(e.score)]
        : h("span", { class: "log__review" }, icon("alert"), t("decision_review"))),
    h("div", { class: "log__why" },
      routed
        ? [h("p", {}, t("because")),
          h("ul", {}, (e.because ?? []).map((b) => h("li", {}, `“${pick(b.record.text)}”`, h("b", {}, ` ${pct(b.score)}%`)))),
          e.runner_up && h("p", { class: "hint" }, `${t("runnerUp")}: ${names[e.runner_up.key] ?? e.runner_up.key} (${pct(e.runner_up.score)}%) · ${fill("margin", { n: pct(e.score) - pct(e.runner_up.score) })}`)]
        : [h("p", {}, fill("belowLine", { s: pct(e.closest?.[0]?.score ?? 0), a: pct(rules.assign_at) })),
          h("ul", {}, (e.closest ?? []).map((c) => h("li", {}, names[c.key] ?? c.key, h("b", {}, ` ${pct(c.score)}%`))))],
      e.repeat_of && h("p", { class: "hint" }, `${t("repeat")}: “${e.repeat_of.text}” (${pct(e.repeat_of.score)}%)`)));
}
