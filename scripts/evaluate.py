"""Evaluate Sahayak the way a user meets it: one question in, the one answer the page shows out.

Usage: python scripts/evaluate.py [--holdout N]

What it measures (settings in config.yaml under `evaluation`):
- Product answer. Every question in eval/queries.json goes through the real search service. The
  answer is picked with the same rule as the results page (frontend/js/views/results.js): the
  highest-scoring confident register, except that a law match at or above lawFirstAt leads; a
  "Register a complaint" section follows a non-complaint answer when the complaint register is
  confident too. That shown answer is judged against what the question expects.
- Inside each register: rank of the first correct record (top-1, top-3, reciprocal rank).
- Language: the language the code guessed for the question, and its script.
- Cut-off sweep: how accuracy, wrong answers and unanswered questions move with the minimum score.
- Farmer hold-out: stored Kisan Call Centre questions searched with their own record left out.
- Speed: time to search once the question's vector is known, and Param 2 call time when measured.

Question vectors come from Param 2 Embedding once and are cached (data/vectors/eval_queries.npz),
so a re-run makes no model calls. Writes eval/outputs.csv, eval/outputs.jsonl and eval/results.md.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
import re
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.config import path, settings  # noqa: E402
from backend.search_service import SearchService  # noqa: E402

SCRIPT_OF = {"en": "Latin", "hi": "Devanagari", "mr": "Devanagari", "bn": "Bengali-Assamese", "ur": "Perso-Arabic",
             "ta": "Tamil", "te": "Telugu", "kn": "Kannada", "ml": "Malayalam", "gu": "Gujarati", "pa": "Gurmukhi",
             "or": "Odia"}


class QuestionVectors:
    """Param 2 vectors for the test questions, embedded once and cached on disk."""

    def __init__(self, service: SearchService):
        self.service = service
        self.file = path(settings().storage.vectors_dir) / "eval_queries.npz"
        self.times_file = path(settings().storage.vectors_dir) / "eval_embed_ms.json"

    def load(self, texts: list[str]) -> tuple[dict[str, np.ndarray], dict[str, float]]:
        cache = dict(np.load(self.file)) if self.file.exists() else {}
        times = json.loads(self.times_file.read_text()) if self.times_file.exists() else {}
        keys = {t: "q" + hashlib.sha1(t.encode()).hexdigest()[:16] for t in texts}
        missing = [t for t in dict.fromkeys(texts) if keys[t] not in cache]
        for i, text in enumerate(missing, 1):
            start = time.perf_counter()
            cache[keys[text]] = self.service.embedder.embed_query(text)
            times[keys[text]] = round((time.perf_counter() - start) * 1000, 1)
            if i % 50 == 0 or i == len(missing):
                print(f"embedded {i}/{len(missing)} new questions", flush=True)
                np.savez(self.file, **cache)
                self.times_file.write_text(json.dumps(times))
        return ({t: cache[keys[t]].astype(np.float32) for t in texts},
                {t: times[keys[t]] for t in texts if keys[t] in times})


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
    """Whether a record is what a question expects."""

    @staticmethod
    def fits(register: str, expect: dict, result: dict) -> bool:
        if register == "farmer":
            return result["record"].get("crop") in expect["crop"]
        return result["key"] in expect["key"]

    @staticmethod
    def fits_strict(register: str, expect: dict, result: dict) -> bool:
        if register == "farmer":
            return Judge.fits(register, expect, result) and result["record"].get("query_type") in expect["topic"]
        return Judge.fits(register, expect, result)

    @staticmethod
    def rank(register: str, expect: dict, results: list[dict]) -> int | None:
        return next((i for i, r in enumerate(results, 1) if Judge.fits(register, expect, r)), None)


def title_of(register: str, result: dict) -> str:
    rec = result["record"]
    if register == "farmer":
        return f"{rec.get('crop')} / {rec.get('query_type')}: {str(rec.get('question', ''))[:80]}"
    if register == "complaint":
        return f"department: {result['key']}"
    title = rec.get("title") or ""
    return title.get("en", "") if isinstance(title, dict) else str(title)[:80]


class Evaluation:
    def __init__(self, holdout: int):
        cfg = settings().evaluation
        self.cfg, self.holdout = cfg, holdout
        self.doc = json.loads(path(cfg.queries).read_text(encoding="utf-8"))
        self.questions = self.doc["queries"]
        self.service = SearchService.from_config()
        self.page = ResultsPage(path(cfg.frontend_config))

    def run(self) -> None:
        vectors, embed_ms = QuestionVectors(self.service).load([q["text"] for q in self.questions])
        self.service.embedder.embed_query = lambda text: vectors[text]
        rows = [self._answer(q, embed_ms.get(q["text"])) for q in self.questions]
        out = path(self.cfg.out_dir)
        out.mkdir(exist_ok=True)
        self._write_outputs(rows, out)
        report = Report(self.doc, rows, self.page, self.cfg.sweep, self._holdout(), self._leakage(vectors))
        (out / "results.md").write_text(report.markdown(), encoding="utf-8")
        print(report.headline())

    def _answer(self, q: dict, embed_ms: float | None) -> dict:
        start = time.perf_counter()
        data = self.service.search(q["text"])
        search_ms = (time.perf_counter() - start) * 1000
        shown = self.page.pick(data["engines"])
        reg, want = q["register"], q["expect"]
        if reg == "none":
            correct = strict = shown["register"] is None
        else:
            correct = shown["register"] == reg and Judge.fits(reg, want, shown["result"])
            strict = correct and Judge.fits_strict(reg, want, shown["result"])
        own = data["engines"].get(reg, {}).get("results", []) if reg != "none" else []
        return {
            "id": q["id"], "concept": q["concept"], "language": q["language"], "question": q["text"],
            "expected_register": reg, "expected": want, "expected_offer": q["offer"],
            "detected_language": data["language"]["asked"], "shown_language": data["language"]["shown"],
            "answer_register": shown["register"],
            "answer_key": shown["result"]["key"] if shown["result"] else None,
            "answer_title": title_of(shown["register"], shown["result"]) if shown["result"] else None,
            "answer_score": round(shown["result"]["score"], 4) if shown["result"] else None,
            "complaint_offer": shown["offer"],
            "correct": correct, "correct_strict": strict,
            # a complaint is also served when the right office appears under a law answer
            "office_reached": (correct or (reg == "complaint" and shown["offer"] in want["key"])) if reg == "complaint" else None,
            "rank_in_register": Judge.rank(reg, want, own) if own else None,
            "top_scores": {n: round(e["results"][0]["score"], 4) for n, e in data["engines"].items() if e["results"]},
            "search_ms": round(search_ms, 1), "embed_ms": embed_ms,
            "_engines": data["engines"],
        }

    @staticmethod
    def _write_outputs(rows: list[dict], out: Path) -> None:
        public = [{k: v for k, v in r.items() if not k.startswith("_")} for r in rows]
        with open(out / "outputs.jsonl", "w", encoding="utf-8") as fh:
            for r in public:
                fh.write(json.dumps(r, ensure_ascii=False) + "\n")
        cols = ["id", "language", "concept", "question", "expected_register", "expected", "expected_offer",
                "detected_language", "answer_register", "answer_key", "answer_title", "answer_score",
                "complaint_offer", "correct", "correct_strict", "office_reached", "rank_in_register", "search_ms", "embed_ms"]
        with open(out / "outputs.csv", "w", encoding="utf-8-sig", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore")
            w.writeheader()
            for r in public:
                w.writerow({**r, "expected": json.dumps(r["expected"], ensure_ascii=False)})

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

    def _leakage(self, vectors: dict[str, np.ndarray]) -> dict:
        """Closest stored complaint example to each test question, to show tests are not copies."""
        index = self.service.engines["complaint"].index
        best = {}
        for q in self.questions:
            v = vectors[q["text"]][: index.vectors.shape[1]]
            best[q["id"]] = float((index.vectors @ (v / np.linalg.norm(v))).max())
        return best


class Report:
    def __init__(self, doc, rows, page, sweep, holdout, leakage):
        self.doc, self.rows, self.page, self.sweep = doc, rows, page, sweep
        self.holdout, self.leakage = holdout, leakage
        self.langs = doc["languages"]
        self.multi = [r for r in rows if r["concept"] != "core"]

    @staticmethod
    def pct(x: float | None) -> str:
        return "–" if x is None else f"{x:.0%}"

    @staticmethod
    def mean(xs) -> float | None:
        xs = list(xs)
        return sum(xs) / len(xs) if xs else None

    def stats(self, rows: list[dict]) -> dict:
        ans = [r for r in rows if r["expected_register"] != "none"]
        off = [r for r in rows if r["expected_register"] == "none"]
        offers = [r for r in rows if r["expected_offer"]]
        m = self.mean
        return {
            "n": len(rows),
            "answer": m(r["correct"] for r in rows),
            "answer_answerable": m(r["correct"] for r in ans),
            "strict": m(r["correct_strict"] for r in ans),
            "register": m(r["answer_register"] == r["expected_register"] for r in ans),
            "top1": m(r["rank_in_register"] == 1 for r in ans),
            "top3": m((r["rank_in_register"] or 99) <= 3 for r in ans),
            "mrr": m(1 / r["rank_in_register"] if r["rank_in_register"] else 0 for r in ans) or 0,
            "wrong": m(r["answer_register"] is not None and not r["correct"] for r in ans),
            "unanswered": m(r["answer_register"] is None for r in ans),
            "offtopic": m(r["correct"] for r in off),
            "offer": m(r["complaint_offer"] == r["expected_offer"] for r in offers),
            "office": m(r["office_reached"] for r in rows if r["expected_register"] == "complaint"),
            "served": m(r["office_reached"] if r["expected_register"] == "complaint" else r["correct"] for r in rows),
        }

    def detect(self, rows: list[dict], code: str) -> tuple[float, float]:
        script = self.langs.get(code, {}).get("script")
        exact = self.mean(r["detected_language"] == code for r in rows)
        same_script = self.mean(SCRIPT_OF.get(r["detected_language"]) == script for r in rows)
        return exact, same_script

    def headline(self) -> str:
        s = self.stats(self.multi)
        return (f"{len(self.multi)} questions in {len(self.langs)} languages: answer {self.pct(s['answer'])}, "
                f"wrong {self.pct(s['wrong'])}, unanswered {self.pct(s['unanswered'])}, "
                f"off-topic held back {self.pct(s['offtopic'])}")

    def by_language(self) -> tuple[dict, list[str]]:
        by_lang = defaultdict(list)
        for r in self.multi:
            by_lang[r["language"]].append(r)
        return by_lang, sorted(by_lang, key=lambda c: (-self.stats(by_lang[c])["answer"], c))

    def markdown(self) -> str:
        p, L = self.pct, []
        core = [r for r in self.rows if r["concept"] == "core"]
        L += ["# Sahayak evaluation: full results", "",
              "Generated by `python scripts/evaluate.py`. Every number is computed from `outputs.jsonl` "
              "(one row per question, with the answer Sahayak showed). Metric definitions are in `README.md`.", "",
              "## 1. Overall", "",
              "| Set | Questions | Answer correct | Answerable correct | Crop and topic correct | Right register | "
              "Top-1 in register | Top-3 in register | MRR | Wrong answer shown | Unanswered | Off-topic held back | "
              "Complaint offer correct | Complaint: right office shown | Need served |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
        for name, st in ((f"{len(self.langs)} languages, 18 questions each", self.stats(self.multi)),
                         ("Earlier English, Marathi, Hindi set", self.stats(core)), ("All", self.stats(self.rows))):
            L.append(f"| {name} | {st['n']} | {p(st['answer'])} | {p(st['answer_answerable'])} | {p(st['strict'])} | "
                     f"{p(st['register'])} | {p(st['top1'])} | {p(st['top3'])} | {st['mrr']:.2f} | {p(st['wrong'])} | "
                     f"{p(st['unanswered'])} | {p(st['offtopic'])} | {p(st['offer'])} | {p(st['office'])} | {p(st['served'])} |")

        by_lang, order = self.by_language()
        L += ["", "## 2. By language", "",
              "Detection is the language guessed from the question by plain code (no model): exact = the right "
              "language, script = the right writing system. Stored records are in English, Marathi and Hindi, so "
              "only those three get the answer in their own language; the rest see it in English or as recorded.", "",
              "| Language | Script | Checked by a speaker | Answer correct | Need served | Right register | Top-1 in register | "
              "Top-3 | MRR | Wrong shown | Unanswered | Off-topic held back | Offer correct | Mean answer score | "
              "Detected exactly | Script recognised |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
        for code in order:
            rows, info = by_lang[code], self.langs[code]
            st, (ex, scr) = self.stats(rows), self.detect(rows, code)
            score = self.mean(r["answer_score"] for r in rows if r["answer_score"] is not None) or 0
            checked = "yes" if info["checked"] else ("no, low confidence" if info["low_confidence"] else "no")
            L.append(f"| {info['name']} ({code}) | {info['script']} | {checked} | {p(st['answer'])} | {p(st['served'])} | "
                     f"{p(st['register'])} | {p(st['top1'])} | {p(st['top3'])} | {st['mrr']:.2f} | {p(st['wrong'])} | "
                     f"{p(st['unanswered'])} | {p(st['offtopic'])} | {p(st['offer'])} | {score:.2f} | {p(ex)} | {p(scr)} |")

        L += ["", "## 3. By register", "",
              "| Register | Questions | Answer correct | Need served | Right register | Top-1 in register | Top-3 | MRR | "
              "Wrong shown | Unanswered |", "|---|---|---|---|---|---|---|---|---|---|"]
        for reg in ("farmer", "complaint", "legal", "none"):
            rows = [r for r in self.multi if r["expected_register"] == reg]
            st = self.stats(rows)
            if reg == "none":
                L.append(f"| off-topic | {st['n']} | {p(st['offtopic'])} | {p(st['offtopic'])} | – | – | – | – | {p(1 - st['offtopic'])} | – |")
            else:
                L.append(f"| {reg} | {st['n']} | {p(st['answer'])} | {p(st['served'])} | {p(st['register'])} | {p(st['top1'])} | "
                         f"{p(st['top3'])} | {st['mrr']:.2f} | {p(st['wrong'])} | {p(st['unanswered'])} |")

        L += ["", "## 4. Where answers went (expected register, then the register shown)", "",
              "| Expected | farmer | complaint | legal | nothing |", "|---|---|---|---|---|"]
        for reg in ("farmer", "complaint", "legal", "none"):
            rows = [r for r in self.multi if r["expected_register"] == reg]
            cnt = lambda x: sum(r["answer_register"] == x for r in rows)
            L.append(f"| {reg if reg != 'none' else 'off-topic'} | {cnt('farmer')} | {cnt('complaint')} | "
                     f"{cnt('legal')} | {cnt(None)} |")

        en_text = {r["concept"]: r["question"] for r in self.multi if r["language"] == "en"}
        L += ["", "## 5. Every question in every language", "",
              "✓ the correct answer was shown. ◐ a law answer was shown with the right office below it (complaints only). ✗ a wrong answer was shown. – nothing was shown "
              "(the correct result for N1 and N2).", "",
              "| Question | " + " | ".join(order) + " | Correct |", "|---|" + "---|" * (len(order) + 1)]
        for cid in en_text:
            cells, ok = [], 0
            for code in order:
                r = next(x for x in by_lang[code] if x["concept"] == cid)
                cells.append("✓" if r["correct"] else "◐" if r["office_reached"] else ("–" if r["answer_register"] is None else "✗"))
                ok += bool(r["correct"] or r["office_reached"])
            L.append(f"| {cid}: {en_text[cid]} | " + " | ".join(cells) + f" | {ok}/{len(order)} |")

        cuts = ", ".join(f"{n} {settings().engines[n].min_score}" for n in ("farmer", "complaint", "legal"))
        L += ["", "## 6. Minimum score sweep", "",
              f"The same questions with one cut-off for every register (the product uses {cuts}).", "",
              "| Cut-off | Answer correct | Wrong shown | Unanswered | Off-topic held back |", "|---|---|---|---|---|"]
        for t in self.sweep:
            ans, off = [], []
            for r in self.multi:
                shown = self.page.pick(r["_engines"], cut={n: t for n in r["_engines"]})
                reg = r["expected_register"]
                if reg == "none":
                    off.append(shown["register"] is None)
                else:
                    ok = shown["register"] == reg and Judge.fits(reg, r["expected"], shown["result"])
                    ans.append((ok, shown["register"] is not None and not ok, shown["register"] is None))
            allok = [a[0] for a in ans] + off
            L.append(f"| {t:.2f} | {p(self.mean(allok))} | {p(self.mean(a[1] for a in ans))} | "
                     f"{p(self.mean(a[2] for a in ans))} | {p(self.mean(off))} |")

        right = [r["answer_score"] for r in self.multi if r["correct"] and r["answer_score"]]
        wrong = [r["answer_score"] for r in self.multi if not r["correct"] and r["answer_score"]]
        L += ["", "## 7. Scores of shown answers", "",
              f"- Correct answers: {len(right)}, mean score {self.mean(right) or 0:.3f}, lowest {min(right, default=0):.3f}.",
              f"- Wrong answers: {len(wrong)}, mean score {self.mean(wrong) or 0:.3f}, highest {max(wrong, default=0):.3f}."]

        if self.holdout:
            h = self.holdout
            L += ["", "## 8. Farmer hold-out (stored questions)", "",
                  f"{h['n']} stored Kisan Call Centre questions, each searched with its own record left out. Experts "
                  "word every answer differently, so a hit is an answer about the same crop (and topic).", "",
                  "| Same crop, top-1 | Same crop and topic, top-1 | Same crop and topic, top-5 |", "|---|---|---|",
                  f"| {p(h['crop1'])} | {p(h['both1'])} | {p(h['both5'])} |"]

        search = sorted(r["search_ms"] for r in self.rows)
        embeds = sorted(r["embed_ms"] for r in self.rows if r["embed_ms"])
        q = lambda xs, f: xs[min(len(xs) - 1, int(f * len(xs)))] if xs else 0
        L += ["", "## 9. Speed", "", "| Step | Median | 95th percentile |", "|---|---|---|",
              f"| Search once the question's vector is known (all three registers, this laptop) | "
              f"{q(search, .5):.0f} ms | {q(search, .95):.0f} ms |"]
        if embeds:
            L.append(f"| Param 2 Embedding call for one question, network included ({len(embeds)} calls) | "
                     f"{q(embeds, .5):.0f} ms | {q(embeds, .95):.0f} ms |")

        near = sorted(self.leakage.values(), reverse=True)
        L += ["", "## 10. Test questions are not copies of stored examples", "",
              f"Similarity of each test question to its closest stored complaint example: highest {near[0]:.3f}, "
              f"median {near[len(near) // 2]:.3f}; {sum(v >= 0.95 for v in near)} of {len(near)} at 0.95 or above."]
        return "\n".join(L) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--holdout", type=int, default=settings().evaluation.farmer_holdout,
                        help="stored farmer questions searched with their own record left out (0 skips)")
    Evaluation(parser.parse_args().holdout).run()


if __name__ == "__main__":
    main()
