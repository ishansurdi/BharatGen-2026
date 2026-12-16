"""One search engine class for every corpus; behaviour comes from its config block."""
from __future__ import annotations

from collections import defaultdict

import numpy as np

from backend.config import Config, settings
from backend.corpus import Corpus
from backend.vector_index import VectorIndex


class Engine:
    """Finds the nearest records, groups them by a field and ranks the groups."""

    def __init__(self, name: str, cfg: Config, corpus: Corpus | None = None,
                 index: VectorIndex | None = None):
        self.name, self.cfg = name, cfg
        self.corpus = corpus or Corpus(cfg.corpus, cfg.text_fields)
        self.index = index or VectorIndex.load(name)

    def search(self, query: np.ndarray) -> dict:
        owners, scores = self.index.search(query, settings().search.candidates)
        best: dict[int, float] = {}
        for owner, score in zip(owners.tolist(), scores.tolist()):
            best[owner] = max(score, best.get(owner, -1.0))

        groups: dict[str, list[tuple[float, int]]] = defaultdict(list)
        for owner, score in best.items():
            groups[str(self.corpus.records[owner].get(self.cfg.group_by, owner))].append((score, owner))

        ranked = sorted((self._result(key, hits) for key, hits in groups.items()),
                        key=lambda r: -r["score"])[: self.cfg.top_k]
        confident = bool(ranked) and ranked[0]["score"] >= self.cfg.min_score
        return {"engine": self.name, "label": self.cfg.label,
                "status": "ok" if confident else "no_match", "results": ranked}

    def _result(self, key: str, hits: list[tuple[float, int]]) -> dict:
        hits = sorted(hits, reverse=True)[: self.cfg.evidence_k]
        values = [s for s, _ in hits]
        score = max(values) if self.cfg.aggregate == "max" else float(np.mean(values))
        return {"key": key, "score": round(score, 4),
                "record": self.corpus.records[hits[0][1]],
                "evidence": [{"score": round(s, 4), "record": self.corpus.records[i]} for s, i in hits]}
