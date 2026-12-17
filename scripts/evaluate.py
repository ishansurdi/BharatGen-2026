"""Evaluate Sahayak the way a user meets it: one question in, the one answer the page shows out.

Usage: python scripts/evaluate.py [--holdout N] [--repeat N]

Every question in eval/queries.json goes through the real search service and calls Param 2 Embedding live:
nothing is cached, so each run is a fresh test of the model and the product (settings: `evaluation` in config.yaml).

- Product answer: picked with the results page's own rule (frontend/js/views/results.js): the highest-scoring
  confident register, except that a law match at or above lawFirstAt leads; a "Register a complaint" section
  follows a non-complaint answer when the complaint register is confident too. That answer is judged.
- Two-need questions: correct when the answer serves either need; "both" when the other need is the complaint office.
- Inside each register: rank of the first correct record (top-1, top-3, reciprocal rank).
- Language detection, cut-off sweep, score calibration, margin between registers, agreement across languages.
- Model: call time, failures, and whether the same question twice gives the same vector and the same answer.
- Farmer hold-out: stored Kisan Call Centre questions searched with their own record left out.

Writes eval/outputs.csv, eval/outputs.jsonl, eval/results.md and the charts in eval/figures/.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import random
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.config import path, settings  # noqa: E402
from backend.search_service import SearchService  # noqa: E402

SCRIPT_OF = {"en": "Latin", "hi": "Devanagari", "mr": "Devanagari", "bn": "Bengali-Assamese", "ur": "Perso-Arabic",
             "ta": "Tamil", "te": "Telugu", "kn": "Kannada", "ml": "Malayalam", "gu": "Gujarati", "pa": "Gurmukhi",
             "or": "Odia"}
VARIATIONS = {"plain": "Plain, in the language's own script", "code_mix": "Mixed with English words",
              "romanised": "Written in Latin letters", "multi_intent": "Two needs in one question",
              "short": "A few keywords", "typo": "Spelling mistakes, no punctuation",
              "long": "Long story, question at the end", "two_languages": "Mixed with Hindi"}


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """95% interval for a proportion k/n (Wilson score)."""
    if not n:
        return 0.0, 0.0
    p = k / n
    centre, half = p + z * z / (2 * n), z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return max(0.0, (centre - half) / (1 + z * z / n)), min(1.0, (centre + half) / (1 + z * z / n))


class LiveModel:
    """Times every Param 2 call the search makes; never serves a cached vector."""

    def __init__(self, service: SearchService):
        self.embedder = service.embedder
        self.calls: list[dict] = []
        self.last = None
        self._embed = self.embedder.embed_query
        self.embedder.embed_query = self._timed

    def _timed(self, text: str) -> np.ndarray:
        self.embedder._cache.clear()  # the product keeps a small cache for repeat visitors; the test must not use it
        start = time.perf_counter()
        try:
            vec = self._embed(text)
        except Exception as err:
            self.calls.append({"ms": (time.perf_counter() - start) * 1000, "ok": False, "error": str(err)[:120]})
            raise
        self.calls.append({"ms": (time.perf_counter() - start) * 1000, "ok": True})
        self.last = vec
        return vec


class ResultsPage:
    """The answer-picking rule of frontend/js/views/results.js, so the evaluation judges what users see."""

    def __init__(self, frontend_config: Path):
        js = frontend_config.read_text(encoding="utf-8")
        self.order = re.findall(r'"(\w+)"', re.search(r"engineOrder:\s*\[([^\]]*)\]", js).group(1))
        self.law_first_at = float(re.search(r"lawFirstAt:\s*([\d.]+)", js).group(1))
        self.complaint = re.search(r'complaintEngine:\s*"(\w+)"', js).group(1)

    def pick(self, engines: dict, cut: dict[str, float] | None = None) -> dict:
        def ok(name: str) -> bool:
            res = engines[name]["results"]
            return bool(res) and (res[0]["score"] >= cut[name] if cut else engines[name]["status"] == "ok")
        live = [n for n in self.order if n in engines and ok(n)]
        if not live:
            return {"register": None, "result": None, "offer": None}
        main = max(live, key=lambda n: engines[n]["results"][0]["score"])
        if "legal" in live and engines["legal"]["results"][0]["score"] >= self.law_first_at:
            main = "legal"
        offer = engines[self.complaint]["results"][0]["key"] if main != self.complaint and self.complaint in live else None
        return {"register": main, "result": engines[main]["results"][0], "offer": offer}


class Judge:
    """Whether a shown answer is what a question expects."""

    @staticmethod
    def fits(register: str, expect: dict, result: dict) -> bool:
        if register == "farmer":
            return result["record"].get("crop") in expect["crop"]
        return result["key"] in expect["key"]

    @staticmethod
    def needs(q: dict) -> list[dict]:
        return [{"register": q["register"], "expect": q["expect"]}] + (q.get("also") or [])

    @classmethod
    def verdict(cls, q: dict, shown: dict) -> dict:
        """correct, strict (crop and topic), which need was met, and whether a complaint's office was reached."""
        if q["register"] == "none":
            ok = shown["register"] is None
            return {"correct": ok, "strict": ok, "met": None, "office": None, "both": None}
        needs = cls.needs(q)
        met = next((i for i, n in enumerate(needs) if shown["register"] == n["register"]
                    and cls.fits(n["register"], n["expect"], shown["result"])), None)
        strict = met is not None and (shown["register"] != "farmer" or
                                      shown["result"]["record"].get("query_type") in needs[met]["expect"]["topic"])
        office = None
        complaints = [n for n in needs if n["register"] == "complaint"]
        if complaints:
            office = any((shown["register"] == "complaint" and shown["result"]["key"] in n["expect"]["key"])
                         or shown["offer"] in n["expect"]["key"] for n in complaints)
        both = None
        if len(needs) > 1:
            others = [n for i, n in enumerate(needs) if i != met]
            both = met is not None and all(n["register"] == "complaint" and shown["offer"] in n["expect"]["key"] for n in others)
        return {"correct": met is not None, "strict": strict, "met": met, "office": office, "both": both}

    @classmethod
    def rank(cls, q: dict, engines: dict) -> int | None:
        if q["register"] == "none":
            return None
        results = engines.get(q["register"], {}).get("results", [])
        return next((i for i, r in enumerate(results, 1) if cls.fits(q["register"], q["expect"], r)), None)


def title_of(register: str, result: dict) -> str:
    rec = result["record"]
    if register == "farmer":
        return f"{rec.get('crop')} / {rec.get('query_type')}: {str(rec.get('question', ''))[:80]}"
    if register == "complaint":
        return f"department: {result['key']}"
    title = rec.get("title") or ""
    return title.get("en", "") if isinstance(title, dict) else str(title)[:80]


class Evaluation:
    def __init__(self, holdout: int, repeat: int):
        self.cfg, self.holdout, self.repeat = settings().evaluation, holdout, repeat
        self.doc = json.loads(path(self.cfg.queries).read_text(encoding="utf-8"))
        self.questions = self.doc["queries"]
        self.service = SearchService.from_config()
        self.page = ResultsPage(path(self.cfg.frontend_config))
        self.model = LiveModel(self.service)

    def run(self) -> None:
        started = time.time()
        rows = []
        for i, q in enumerate(self.questions, 1):
            rows.append(self._answer(q))
            if i % 100 == 0 or i == len(self.questions):
                print(f"asked {i}/{len(self.questions)}", flush=True)
        repeat = self._repeat(rows)
        out = path(self.cfg.out_dir)
        (out / "figures").mkdir(parents=True, exist_ok=True)
        self._write_outputs(rows, out)
        report = Report(self.doc, rows, self.page, self.cfg.sweep, self._holdout(), self.model.calls, repeat,
                        time.time() - started)
        (out / "results.md").write_text(report.markdown(), encoding="utf-8")
        Charts(report, out / "figures").draw()
        print(report.headline())

    def _answer(self, q: dict) -> dict:
        start = time.perf_counter()
        try:
            data = self.service.search(q["text"])
        except Exception as err:  # a failed model call is a failed question, and is counted
            data = {"language": {"asked": None, "shown": None}, "engines": {}, "error": str(err)[:120]}
        total_ms = (time.perf_counter() - start) * 1000
        embed_ms = self.model.calls[-1]["ms"]
        shown = self.page.pick(data["engines"]) if data["engines"] else {"register": None, "result": None, "offer": None}
        v = Judge.verdict(q, shown)
        tops = sorted(((round(e["results"][0]["score"], 4), n) for n, e in data["engines"].items() if e["results"]),
                      reverse=True)
        return {
            "id": q["id"], "concept": q["concept"], "language": q["language"], "variation": q.get("variation", "plain"),
            "question": q["text"], "expected_register": q["register"], "expected": q["expect"],
            "also": q.get("also"), "expected_offer": q["offer"],
            "detected_language": data["language"]["asked"], "shown_language": data["language"]["shown"],
            "answer_register": shown["register"],
            "answer_key": shown["result"]["key"] if shown["result"] else None,
            "answer_title": title_of(shown["register"], shown["result"]) if shown["result"] else None,
            "answer_score": round(shown["result"]["score"], 4) if shown["result"] else None,
            "complaint_offer": shown["offer"],
            "correct": v["correct"], "correct_strict": v["strict"], "office_reached": v["office"], "both_needs": v["both"],
            "served": v["office"] if q["register"] == "complaint" else v["correct"],
            "rank_in_register": Judge.rank(q, data["engines"]),
            "top_scores": {n: s for s, n in tops},
            "margin": round(tops[0][0] - tops[1][0], 4) if len(tops) > 1 else None,
            "embed_ms": round(embed_ms, 1), "search_ms": round(total_ms - embed_ms, 1), "total_ms": round(total_ms, 1),
            "model_error": data.get("error"),
            "_engines": data["engines"], "_vector": None if data.get("error") else self.model.last,
        }

    def _repeat(self, rows: list[dict]) -> dict | None:
        """Ask a sample of questions a second time, live: same vector, same answer?"""
        sample = [r for r in random.Random(11).sample(rows, min(self.repeat, len(rows))) if r["_vector"] is not None]
        if not sample:
            return None
        cos, same = [], 0
        for r in sample:
            data = self.service.search(r["question"])
            cos.append(float(np.dot(self.model.last, r["_vector"])))
            again = self.page.pick(data["engines"])
            same += (again["result"]["key"] if again["result"] else None) == r["answer_key"]
        return {"n": len(sample), "min_cos": min(cos), "mean_cos": sum(cos) / len(cos), "same_answer": same / len(sample)}

    @staticmethod
    def _write_outputs(rows: list[dict], out: Path) -> None:
        public = [{k: v for k, v in r.items() if not k.startswith("_")} for r in rows]
        with open(out / "outputs.jsonl", "w", encoding="utf-8") as fh:
            for r in public:
                fh.write(json.dumps(r, ensure_ascii=False) + "\n")
        cols = ["id", "language", "variation", "concept", "question", "expected_register", "expected", "also",
                "expected_offer", "detected_language", "answer_register", "answer_key", "answer_title", "answer_score",
                "margin", "complaint_offer", "correct", "correct_strict", "office_reached", "both_needs", "served",
                "rank_in_register", "embed_ms", "search_ms", "total_ms", "model_error"]
        with open(out / "outputs.csv", "w", encoding="utf-8-sig", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore")
            w.writeheader()
            for r in public:
                w.writerow({**r, "expected": json.dumps(r["expected"], ensure_ascii=False),
                            "also": json.dumps(r["also"], ensure_ascii=False) if r["also"] else ""})

    def _holdout(self) -> dict | None:
        """Stored farmer questions searched with their own record left out; hit = same crop (and topic)."""
        farmer = self.service.engines.get("farmer")
        if not farmer or not self.holdout:
            return None
        rows = random.Random(7).sample(range(len(farmer.index.owners)), min(self.holdout, len(farmer.index.owners)))
        crop1 = both1 = both5 = 0
        for row in rows:
            owner = int(farmer.index.owners[row])
            want = farmer.corpus.records[owner]
            got = [r["record"] for r in farmer.search(farmer.index.vectors[row], skip_owner=owner)["results"]]
            same = lambda g: g.get("crop") == want.get("crop") and g.get("query_type") == want.get("query_type")
            crop1 += bool(got) and got[0].get("crop") == want.get("crop")
            both1 += bool(got) and same(got[0])
            both5 += any(same(g) for g in got[:5])
        n = len(rows)
        return {"n": n, "crop1": crop1 / n, "both1": both1 / n, "both5": both5 / n}


class Report:
    PLAIN_NEEDS = {"code_mix": ["F1", "C2"], "romanised": ["F3", "L1"], "multi_intent": ["F2", "C1", "C2", "L2"],
                   "short": ["F6"], "typo": ["C5"], "long": ["F4"], "two_languages": ["L4"]}

    def __init__(self, doc, rows, page, sweep, holdout, calls, repeat, seconds):
        self.doc, self.rows, self.page, self.sweep = doc, rows, page, sweep
        self.holdout, self.calls, self.repeat, self.seconds = holdout, calls, repeat, seconds
        self.langs = doc["languages"]
        self.multi = [r for r in rows if r["concept"] != "core"]
        self.sweep_rows = self._sweep()

    @staticmethod
    def pct(x: float | None) -> str:
        return "–" if x is None else f"{x:.0%}"

    @staticmethod
    def mean(xs) -> float | None:
        xs = list(xs)
        return sum(xs) / len(xs) if xs else None

    def ci(self, flags: list) -> str:
        flags = [bool(f) for f in flags]
        if not flags:
            return "–"
        lo, hi = wilson(sum(flags), len(flags))
        return f"{self.pct(sum(flags) / len(flags))} ({lo:.0%}–{hi:.0%})"

    def stats(self, rows: list[dict]) -> dict:
        ans = [r for r in rows if r["expected_register"] != "none"]
        off = [r for r in rows if r["expected_register"] == "none"]
        m = self.mean
        return {
            "n": len(rows),
            "served": m(bool(r["served"]) for r in rows),
            "answer": m(r["correct"] for r in rows),
            "strict": m(r["correct_strict"] for r in ans),
            "register": m(r["answer_register"] == r["expected_register"] for r in ans),
            "top1": m(r["rank_in_register"] == 1 for r in ans),
            "top3": m((r["rank_in_register"] or 99) <= 3 for r in ans),
            "mrr": m(1 / r["rank_in_register"] if r["rank_in_register"] else 0 for r in ans) or 0,
            "wrong": m(r["answer_register"] is not None and not r["served"] for r in ans),
            "unanswered": m(r["answer_register"] is None for r in ans),
            "offtopic": m(r["correct"] for r in off),
            "offer": m(r["complaint_offer"] == r["expected_offer"] for r in rows if r["expected_offer"]),
        }

    def headline(self) -> str:
        s = self.stats(self.rows)
        return (f"{len(self.rows)} questions in {len(self.langs)} languages, Param 2 called live {len(self.calls)} times: "
                f"need served {self.pct(s['served'])}, answer correct {self.pct(s['answer'])}, "
                f"wrong {self.pct(s['wrong'])}, off-topic held back {self.pct(s['offtopic'])}")

    def by(self, key: str) -> dict[str, list[dict]]:
        out = defaultdict(list)
        for r in self.rows:
            out[r[key]].append(r)
        return out

    @staticmethod
    def answer_label(r: dict) -> str | None:
        """What a reader recognises: the crop for a farmer answer, the department or section otherwise."""
        if r["answer_register"] is None:
            return None
        if r["answer_register"] == "farmer":
            return f"farmer: {r['answer_title'].split(' / ')[0]}"
        return f"{r['answer_register']}: {r['answer_key']}"

    def language_order(self) -> list[str]:
        g = self.by("language")
        return sorted(g, key=lambda c: (-self.stats(g[c])["served"], c))

    def variation_order(self) -> list[str]:
        g = self.by("variation")
        return sorted(g, key=lambda v: -self.stats(g[v])["served"])

    def plain_baseline(self, var: str) -> float | None:
        cids = self.PLAIN_NEEDS.get(var)
        rows = [r for r in self.rows if r["variation"] == "plain" and (cids is None or r["concept"] in cids)]
        return self.mean(bool(r["served"]) for r in rows)

    def _sweep(self) -> list[tuple]:
        out = []
        for t in self.sweep:
            ans, off = [], []
            for r in self.rows:
                if not r["_engines"]:
                    continue
                shown = self.page.pick(r["_engines"], cut={n: t for n in r["_engines"]})
                v = Judge.verdict({"register": r["expected_register"], "expect": r["expected"], "also": r["also"]}, shown)
                if r["expected_register"] == "none":
                    off.append(v["correct"])
                else:
                    served = bool(v["office"] if r["expected_register"] == "complaint" else v["correct"])
                    ans.append((served, shown["register"] is not None and not served, shown["register"] is None))
            out.append((t, self.mean([a[0] for a in ans] + off), self.mean(a[1] for a in ans),
                        self.mean(a[2] for a in ans), self.mean(off)))
        return out

    def markdown(self) -> str:
        p, L = self.pct, []
        s = self.stats(self.rows)
        L += ["# Sahayak evaluation: full results", "",
              f"Generated by `python scripts/evaluate.py` on {time.strftime('%d %b %Y, %H:%M')}. "
              f"Each of the {len(self.rows)} questions was sent to Param 2 Embedding live ({len(self.calls)} model calls "
              f"in all, none served from a cache) and then through the same search and answer rule as the live demo. "
              f"The run took {self.seconds / 60:.1f} minutes. Every number is computed from `outputs.jsonl`; "
              "intervals in brackets are 95% Wilson intervals. Metric definitions are in `README.md`.", "",
              "## 1. Overall", "",
              "| Metric | Result (95% interval) |", "|---|---|",
              f"| Questions / languages / ways of typing | {len(self.rows)} / {len(self.langs)} / {len(self.by('variation'))} |",
              f"| Need served | {self.ci([r['served'] for r in self.rows])} |",
              f"| Answer correct (first thing shown is an expected record) | {self.ci([r['correct'] for r in self.rows])} |",
              f"| Crop and topic correct (answerable questions) | {p(s['strict'])} |",
              f"| Right register (answerable questions) | {p(s['register'])} |",
              f"| Top-1 / top-3 in the expected register, MRR | {p(s['top1'])} / {p(s['top3'])} / {s['mrr']:.2f} |",
              f"| Wrong answer shown (answerable questions) | {p(s['wrong'])} |",
              f"| Unanswered (answerable questions) | {p(s['unanswered'])} |",
              f"| Off-topic held back | {self.ci([r['correct'] for r in self.rows if r['expected_register'] == 'none'])} |",
              f"| Complaint offer names the right office | {p(s['offer'])} |",
              f"| Model calls that failed | {sum(not c['ok'] for c in self.calls)} of {len(self.calls)} |"]

        L += ["", "## 2. By way of typing", "",
              "The same needs typed the way people really type. Each way other than plain covers one or two needs per "
              "language, so the last column gives the plain questions for the same needs, in the same 23 languages.", "",
              "| Way of typing | Questions | Need served | Answer correct | Wrong shown | Unanswered | Plain, same needs |",
              "|---|---|---|---|---|---|---|"]
        g = self.by("variation")
        for var in self.variation_order():
            rows, st = g[var], self.stats(g[var])
            base = self.plain_baseline(var) if var != "plain" else None
            L.append(f"| {VARIATIONS[var]} | {len(rows)} | {self.ci([r['served'] for r in rows])} | {p(st['answer'])} | "
                     f"{p(st['wrong'])} | {p(st['unanswered'])} | {p(base)} |")
        mi = g.get("multi_intent", [])
        if mi:
            L += ["", f"Two needs in one question ({len(mi)} questions): at least one need answered "
                  f"{p(self.mean(r['correct'] for r in mi))}; the first-named need answered "
                  f"{p(self.mean(r['correct'] and r['answer_register'] == r['expected_register'] for r in mi))}; "
                  f"both needs on the page (an answer plus the right office below it) {p(self.mean(bool(r['both_needs']) for r in mi))}."]

        order, g = self.language_order(), self.by("language")
        L += ["", "## 3. By language", "",
              "Detection is the language guessed by plain code from the question's script (no model). Stored records are "
              "in English, Marathi and Hindi; every other language reaches them through Param 2's shared vector space.", "",
              "| Language | Script | Questions | Need served | Answer correct | Top-1 in register | MRR | Wrong shown | "
              "Unanswered | Off-topic held back | Mean answer score | Detected exactly | Script recognised |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
        for code in order:
            rows, info = g[code], self.langs[code]
            st = self.stats(rows)
            plain = [r for r in rows if r["variation"] == "plain"]
            ex = self.mean(r["detected_language"] == code for r in plain)
            scr = self.mean(SCRIPT_OF.get(r["detected_language"]) == info["script"] for r in plain)
            score = self.mean(r["answer_score"] for r in rows if r["answer_score"] is not None) or 0
            L.append(f"| {info['name']} ({code}) | {info['script']} | {st['n']} | {self.ci([r['served'] for r in rows])} | "
                     f"{p(st['answer'])} | {p(st['top1'])} | {st['mrr']:.2f} | {p(st['wrong'])} | {p(st['unanswered'])} | "
                     f"{p(st['offtopic'])} | {score:.2f} | {p(ex)} | {p(scr)} |")
        L += ["", "Detection columns count plain questions only, since mixed and romanised questions are written to look "
              "like another script. English, Marathi and Hindi include the 35 earlier questions."]

        L += ["", "## 4. By register", "",
              "| Register | Questions | Need served | Answer correct | Right register | Top-1 in register | Top-3 | MRR | "
              "Wrong shown | Unanswered |", "|---|---|---|---|---|---|---|---|---|---|"]
        for reg in ("farmer", "complaint", "legal", "none"):
            rows = [r for r in self.rows if r["expected_register"] == reg]
            st = self.stats(rows)
            if reg == "none":
                L.append(f"| off-topic | {st['n']} | {p(st['offtopic'])} | {p(st['offtopic'])} | – | – | – | – | "
                         f"{p(1 - st['offtopic'])} | – |")
            else:
                L.append(f"| {reg} | {st['n']} | {p(st['served'])} | {p(st['answer'])} | {p(st['register'])} | "
                         f"{p(st['top1'])} | {p(st['top3'])} | {st['mrr']:.2f} | {p(st['wrong'])} | {p(st['unanswered'])} |")
        L += ["", "Where answers went (expected register, then the register shown):", "",
              "| Expected | farmer | complaint | legal | nothing |", "|---|---|---|---|---|"]
        for reg in ("farmer", "complaint", "legal", "none"):
            rows = [r for r in self.rows if r["expected_register"] == reg]
            cnt = lambda x: sum(r["answer_register"] == x for r in rows)
            L.append(f"| {reg if reg != 'none' else 'off-topic'} | {cnt('farmer')} | {cnt('complaint')} | "
                     f"{cnt('legal')} | {cnt(None)} |")

        concepts = list(dict.fromkeys(r["concept"] for r in self.multi))
        en_text = {r["concept"]: r["question"] for r in self.multi if r["language"] == "en"}
        L += ["", "## 5. Every question in every language", "",
              "✓ correct answer shown. ◐ a law answer shown with the right office below it (complaints). "
              "✗ wrong answer shown. – nothing shown (the correct result for off-topic N1–N3). "
              "V1–V10 are the ways of typing; the English text is shown, each language has its own.", "",
              "| Question | " + " | ".join(order) + " | Served |", "|---|" + "---|" * (len(order) + 1)]
        for cid in concepts:
            cells, ok, n = [], 0, 0
            for code in order:
                r = next((x for x in g[code] if x["concept"] == cid), None)
                if r is None:
                    cells.append(" ")
                    continue
                n += 1
                cells.append("✓" if r["correct"] and r["served"] else "◐" if r["served"] else
                             ("–" if r["answer_register"] is None else "✗"))
                ok += bool(r["served"])
            label = en_text.get(cid, cid).replace("|", "/")
            L.append(f"| {cid}: {label[:70]}{'…' if len(label) > 70 else ''} | " + " | ".join(cells) + f" | {ok}/{n} |")

        agree = []
        for cid in concepts:
            keys = [self.answer_label(r) for r in self.multi if r["concept"] == cid and r["variation"] == "plain"]
            if keys:
                top, n = Counter(keys).most_common(1)[0]
                agree.append((cid, n / len(keys), top))
        if agree:
            shares = sorted(a for _, a, _ in agree)
            low = min(agree, key=lambda x: x[1])
            L += ["", "## 6. Do all languages land on the same record?", "",
                  "For each plain question, the share of the 23 languages whose shown answer is the most common one: the "
                  "same crop for farmer answers, the same department or law section otherwise. High agreement means the "
                  "meaning, not the wording, decides the answer.", "",
                  f"Median agreement {p(shares[len(shares) // 2])}; lowest {low[0]} at {p(low[1])}; "
                  f"{sum(a >= 0.8 for a in shares)} of {len(shares)} questions at 80% or more.", "",
                  "| Question | Same answer | Most common answer |", "|---|---|---|"]
            L += [f"| {cid} | {p(a)} | {top or 'nothing shown'} |" for cid, a, top in agree]

        cuts = ", ".join(f"{n} {settings().engines[n].min_score}" for n in ("farmer", "complaint", "legal"))
        L += ["", "## 7. Minimum score sweep", "",
              f"All {len(self.rows)} questions with one cut-off for every register (the product uses {cuts}).", "",
              "| Cut-off | Need served | Wrong shown | Unanswered | Off-topic held back |", "|---|---|---|---|---|"]
        L += [f"| {t:.2f} | {p(a)} | {p(b)} | {p(c)} | {p(d)} |" for t, a, b, c, d in self.sweep_rows]

        shown = [r for r in self.rows if r["answer_score"] is not None and r["expected_register"] != "none"]
        L += ["", "## 8. Can the score be trusted?", "",
              "Of the answers actually shown to answerable questions, how many were right, by the answer's score:", "",
              "| Score of the shown answer | Answers | Right (95% interval) |", "|---|---|---|"]
        for lo, hi in ((0.6, 0.7), (0.7, 0.75), (0.75, 0.8), (0.8, 0.85), (0.85, 1.01)):
            b = [bool(r["served"]) for r in shown if lo <= r["answer_score"] < hi]
            if b:
                L.append(f"| {lo:.2f}–{min(hi, 1):.2f} | {len(b)} | {self.ci(b)} |")
        right = [r["answer_score"] for r in shown if r["served"]]
        wrong = [r["answer_score"] for r in shown if not r["served"]]
        leaked = [r["answer_score"] for r in self.rows if r["expected_register"] == "none" and r["answer_score"]]
        margins = [(r["margin"], bool(r["served"])) for r in shown if r["margin"] is not None]
        close = [ok for m, ok in margins if m < 0.03]
        clear = [ok for m, ok in margins if m >= 0.03]
        L += ["", f"- Mean score of right answers {self.mean(right) or 0:.3f}; of wrong answers {self.mean(wrong) or 0:.3f}.",
              f"- Off-topic questions that got an answer: {len(leaked)}, highest score {max(leaked, default=0):.3f}.",
              f"- When the best and second-best registers were within 0.03 of each other ({len(close)} answers), "
              f"{p(self.mean(close))} were right; with a clearer gap ({len(clear)}), {p(self.mean(clear))} were right."]

        fails = [r for r in self.rows if not r["served"]]
        kinds = Counter()
        for r in fails:
            if r["model_error"]:
                kinds["model call failed"] += 1
            elif r["expected_register"] == "none":
                kinds["off-topic question answered"] += 1
            elif r["answer_register"] is None:
                kinds["nothing shown"] += 1
            elif r["answer_register"] != r["expected_register"] and not r["also"]:
                kinds["answer from another register"] += 1
            elif r["expected_register"] == "farmer":
                kinds["farmer answer about another crop"] += 1
            else:
                kinds["right register, wrong record"] += 1
        L += ["", "## 9. What went wrong", "", f"{len(fails)} of {len(self.rows)} questions were not served.", "",
              "| Kind of failure | Questions |", "|---|---|"]
        L += [f"| {k} | {n} |" for k, n in kinds.most_common()]
        worst = sorted((r for r in fails if r["answer_score"]), key=lambda r: -r["answer_score"])[:12]
        L += ["", "The most confident wrong answers:", "", "| Question | Expected | Shown | Score |", "|---|---|---|---|"]
        for r in worst:
            exp = (r["expected"].get("crop") or r["expected"].get("key") or ["–"])[0]
            L.append(f"| {r['id']}: {r['question'][:60].replace('|', '/')} | {r['expected_register']}: {exp} | "
                     f"{r['answer_register']}: {(r['answer_title'] or '')[:55].replace('|', '/')} | {r['answer_score']:.3f} |")

        if self.holdout:
            h = self.holdout
            L += ["", "## 10. Farmer hold-out (stored questions)", "",
                  f"{h['n']} stored Kisan Call Centre questions, each searched with its own record left out. Experts word "
                  "every answer differently, so a hit is an answer about the same crop (and topic).", "",
                  "| Same crop, top-1 | Same crop and topic, top-1 | Same crop and topic, top-5 |", "|---|---|---|",
                  f"| {p(h['crop1'])} | {p(h['both1'])} | {p(h['both5'])} |"]

        q = lambda xs, f: sorted(xs)[min(len(xs) - 1, int(f * len(xs)))] if xs else 0
        emb = [c["ms"] for c in self.calls if c["ok"]]
        srch = [r["search_ms"] for r in self.rows if not r["model_error"]]
        tot = [r["total_ms"] for r in self.rows if not r["model_error"]]
        L += ["", "## 11. Param 2 Embedding and speed", "",
              "| Step | Median | 95th percentile | Slowest |", "|---|---|---|---|",
              f"| Param 2 call for one question, network included ({len(emb)} calls) | {q(emb, .5):.0f} ms | "
              f"{q(emb, .95):.0f} ms | {max(emb, default=0):.0f} ms |",
              f"| Search once the vector is known (161,785 + 62 + 33 records, this laptop) | {q(srch, .5):.0f} ms | "
              f"{q(srch, .95):.0f} ms | {max(srch, default=0):.0f} ms |",
              f"| Whole question, end to end | {q(tot, .5):.0f} ms | {q(tot, .95):.0f} ms | {max(tot, default=0):.0f} ms |", "",
              f"- Model calls that failed after retries: {sum(not c['ok'] for c in self.calls)} of {len(self.calls)}."]
        if self.repeat:
            rp = self.repeat
            L.append(f"- Asked twice: {rp['n']} questions were sent to Param 2 a second time. Similarity of the two "
                     f"vectors: lowest {rp['min_cos']:.4f}, mean {rp['mean_cos']:.4f}. The same answer was shown "
                     f"{p(rp['same_answer'])} of the time.")
        return "\n".join(L) + "\n"


class Charts:
    """Three static charts for the README. Colours: the validated default slots 1 and 2 (blue, orange) on white."""
    BLUE, ORANGE, INK, MUTED, GRID = "#257de0", "#f47230", "#191919", "#666666", "#e6e6e6"

    def __init__(self, report: Report, folder: Path):
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        self.plt, self.r, self.folder = plt, report, folder
        plt.rcParams.update({"font.size": 10, "axes.edgecolor": self.MUTED, "axes.labelcolor": self.INK,
                             "xtick.color": self.MUTED, "ytick.color": self.INK, "axes.spines.top": False,
                             "axes.spines.right": False})

    def draw(self) -> None:
        self._bars(self.r.by("language"), self.r.language_order(), "by_language.png",
                   "Need served by language (bar), with 95% interval (line)",
                   lambda c: f"{self.r.langs[c]['name']} ({c})")
        self._bars(self.r.by("variation"), self.r.variation_order(), "by_typing.png",
                   "Need served by way of typing (bar), with 95% interval (line)", lambda v: VARIATIONS[v])
        self._scores()

    def _bars(self, groups, order, file, title, label):
        fig, ax = self.plt.subplots(figsize=(8.5, 0.32 * len(order) + 1.3), dpi=160)
        for i, k in enumerate(order):
            flags = [bool(x["served"]) for x in groups[k]]
            v = sum(flags) / len(flags)
            lo, hi = wilson(sum(flags), len(flags))
            ax.barh(i, v, height=0.62, color=self.BLUE)
            ax.plot([lo, hi], [i, i], color=self.INK, linewidth=1.2)
            ax.text(1.02, i, f"{v:.0%}  (n={len(flags)})", va="center", fontsize=9, color=self.INK)
        ax.set_yticks(range(len(order)), [label(k) for k in order])
        ax.invert_yaxis()
        ax.set_xlim(0, 1)
        ax.set_xticks([0, .25, .5, .75, 1], ["0%", "25%", "50%", "75%", "100%"])
        ax.xaxis.grid(True, color=self.GRID)
        ax.set_axisbelow(True)
        ax.set_title(title, loc="left", fontsize=11, color=self.INK)
        fig.tight_layout()
        fig.savefig(self.folder / file)
        self.plt.close(fig)

    def _scores(self):
        shown = [x for x in self.r.rows if x["answer_score"] is not None]
        right = [x["answer_score"] for x in shown if x["served"]]
        wrong = [x["answer_score"] for x in shown if not x["served"]]
        fig, (ax, ax2) = self.plt.subplots(1, 2, figsize=(10.5, 3.8), dpi=160, gridspec_kw={"width_ratios": [3, 2]})
        bins = np.arange(0.6, 0.97, 0.0125)
        ax.hist([right, wrong], bins=bins, color=[self.BLUE, self.ORANGE], stacked=True, edgecolor="white", linewidth=1,
                label=[f"Right answer ({len(right)})", f"Wrong answer ({len(wrong)})"])
        ax.axvline(0.65, color=self.INK, linewidth=1, linestyle="--")
        ax.text(0.653, ax.get_ylim()[1] * 0.93, "cut-off 0.65", fontsize=8, color=self.INK)
        ax.set_xlabel("Score of the answer shown")
        ax.set_ylabel("Questions")
        ax.yaxis.grid(True, color=self.GRID)
        ax.set_axisbelow(True)
        ax.legend(frameon=False, fontsize=9)
        ax.set_title("Scores of shown answers", loc="left", fontsize=11, color=self.INK)
        ts = [row[0] for row in self.r.sweep_rows]
        for idx, name, color in ((1, "Need served", self.BLUE), (4, "Off-topic\nheld back", self.ORANGE)):
            ys = [row[idx] for row in self.r.sweep_rows]
            ax2.plot(ts, ys, color=color, linewidth=2, marker="o", markersize=5)
            ax2.text(ts[-1] + 0.006, ys[-1], name, va="center", fontsize=9, color=self.INK)
        ax2.axvline(0.65, color=self.INK, linewidth=1, linestyle="--")
        ax2.set_xlim(ts[0] - 0.01, ts[-1] + 0.075)
        ax2.set_ylim(0, 1.05)
        ax2.set_yticks([0, .25, .5, .75, 1], ["0%", "25%", "50%", "75%", "100%"])
        ax2.yaxis.grid(True, color=self.GRID)
        ax2.set_axisbelow(True)
        ax2.set_xlabel("Minimum score")
        ax2.set_title("Choosing the cut-off", loc="left", fontsize=11, color=self.INK)
        fig.tight_layout()
        fig.savefig(self.folder / "scores_and_cutoff.png")
        self.plt.close(fig)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--holdout", type=int, default=settings().evaluation.farmer_holdout,
                        help="stored farmer questions searched with their own record left out (0 skips)")
    parser.add_argument("--repeat", type=int, default=settings().evaluation.repeat,
                        help="questions sent to Param 2 a second time to check the answer is stable (0 skips)")
    args = parser.parse_args()
    Evaluation(args.holdout, args.repeat).run()


if __name__ == "__main__":
    main()
