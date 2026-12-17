"""Measure search quality on held-out questions, for each search setting worth comparing.

Usage: python scripts/evaluate.py [--farmer N]

- Complaint and law: the team-written questions in data/curated/eval_queries.json (none copied from
  the records). Each is embedded once with Param 2 and cached in data/vectors/eval_queries.npz.
- Farmer: leave-one-out. A stored KCC question is used as the query with its own vector left out;
  a hit is when the top answer is about the same crop and the same topic (KCC query type) as the
  answer that question really got. Exact answer text is too strict: experts word every call
  differently. No model calls.
- "none" questions should leave every register unsure.
Writes eval/results.md.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import random
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.config import path, settings  # noqa: E402
from backend.corpus import Corpus  # noqa: E402
from backend.engine import Engine  # noqa: E402
from backend.vector_index import VectorIndex  # noqa: E402

SETTINGS = {  # name: (neighbour weight, blend)
    "plain": (0.0, 0.0),
    "neighbours 0.15": (0.15, 0.5),
    "neighbours 0.3": (0.3, 0.5),
    "neighbours 0.6": (0.6, 0.5),
}


def query_vectors(texts: list[str]) -> dict[str, np.ndarray]:
    cache_file = path(settings().storage.vectors_dir) / "eval_queries.npz"
    cache = dict(np.load(cache_file)) if cache_file.exists() else {}
    keys = {t: "q" + hashlib.sha1(t.encode()).hexdigest()[:16] for t in texts}
    missing = [t for t in texts if keys[t] not in cache]
    if missing:
        from backend.embedder import Embedder
        embedder = Embedder()
        for t in missing:
            cache[keys[t]] = embedder.embed_query(t)
        np.savez(cache_file, **cache)
    return {t: cache[keys[t]].astype(np.float32) for t in texts}


def farmer_engine() -> Engine | None:
    cfg = settings().engines.farmer
    parts = sorted((path(settings().storage.vectors_dir) / "farmer.parts").glob("*.npy"))
    if not parts:
        return None
    vectors = np.vstack([np.load(p) for p in parts]).astype(np.float32)
    corpus = Corpus(cfg.corpus, cfg.text_fields)
    _, owners = corpus.texts()
    owners = np.array(owners[: len(vectors)])
    return Engine("farmer", cfg, corpus, VectorIndex(vectors, owners), extras=[])


def set_neighbours(weight: float, blend: float) -> None:
    nb = settings().search.neighbours
    nb._data["weight"], nb._data["blend"] = weight, blend


def run(n_farmer: int) -> str:
    cases = json.loads(path("data/curated/eval_queries.json").read_text(encoding="utf-8"))
    texts = [c["q"] for group in ("complaint", "legal", "none") for c in cases[group]]
    vecs = query_vectors(texts)
    engines = {n: Engine(n, settings().engines[n]) for n in ("complaint", "legal")}
    farmer = farmer_engine()
    sample = []
    if farmer:
        sample = random.Random(7).sample(range(len(farmer.index.owners)), min(n_farmer, len(farmer.index.owners)))

    lines = ["# Search evaluation", "",
             f"Complaint questions: {len(cases['complaint'])}. Law questions: {len(cases['legal'])}. "
             f"Off-topic questions: {len(cases['none'])}. Farmer leave-one-out: {len(sample)} stored questions.", "",
             "| Setting | Complaint top-1 | Law top-1 | Law top-3 | Off-topic left unsure | Farmer top-1 same crop and topic | Farmer top-5 |",
             "|---|---|---|---|---|---|---|"]
    for name, (weight, blend) in SETTINGS.items():
        set_neighbours(weight, blend)
        c1 = np.mean([engines["complaint"].search(vecs[c["q"]])["results"][0]["key"] in c["want"] for c in cases["complaint"]])
        law = [[r["key"] for r in engines["legal"].search(vecs[c["q"]])["results"]] for c in cases["legal"]]
        l1 = np.mean([k[0] in c["want"] for k, c in zip(law, cases["legal"])])
        l3 = np.mean([bool(set(k[:3]) & set(c["want"])) for k, c in zip(law, cases["legal"])])
        none = np.mean([all(e.search(vecs[c["q"]])["status"] != "ok" for e in engines.values()) for c in cases["none"]])
        f1 = f5 = float("nan")
        if sample:
            hits1, hits5 = [], []
            same = lambda a, b: a.get("crop") == b.get("crop") and a.get("query_type") == b.get("query_type")
            for row in sample:
                owner = int(farmer.index.owners[row])
                want = farmer.corpus.records[owner]
                got = [r["record"] for r in farmer.search(farmer.index.vectors[row], skip_owner=owner)["results"]]
                hits1.append(bool(got) and same(got[0], want))
                hits5.append(any(same(g, want) for g in got[:5]))
            f1, f5 = np.mean(hits1), np.mean(hits5)
        lines.append(f"| {name} | {c1:.0%} | {l1:.0%} | {l3:.0%} | {none:.0%} | {f1:.0%} | {f5:.0%} |")
        print(lines[-1], flush=True)
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--farmer", type=int, default=300, help="farmer questions to test (0 skips)")
    report = run(parser.parse_args().farmer)
    out = path("eval/results.md")
    out.parent.mkdir(exist_ok=True)
    out.write_text(report, encoding="utf-8")
    print(f"written {out}")


if __name__ == "__main__":
    main()
