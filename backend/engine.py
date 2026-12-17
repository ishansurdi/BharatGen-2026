"""One search engine class for every corpus; behaviour comes from its config block."""
from __future__ import annotations

import re
from collections import defaultdict

import numpy as np

from backend.config import Config, settings
from backend.corpus import Corpus
from backend.vector_index import VectorIndex, shorten

DEVANAGARI = re.compile(r"[ऀ-ॿ]")


class Engine:
    """
    Finds the nearest records, groups them by a field and ranks the groups.

    Every step below uses only Param 2 vectors and plain arithmetic on them:
    1. Several indexes per corpus: the main one (e.g. farmer questions) and any listed in
       extra_indexes (e.g. farmer answers); a record's score is its best vector in any of them.
    2. Neighbour re-search: the query is moved toward its closest stored records and searched
       again, so records worded differently from the question but alike in meaning surface.
    3. Confidence from the score and the gap to the runner-up, not one fixed cut-off alone.
    4. Among answers about equally close, the one written in the asker's language goes first.
    """

    def __init__(self, name: str, cfg: Config, corpus: Corpus | None = None,
                 index: VectorIndex | None = None, extras: list[VectorIndex] | None = None):
        self.name, self.cfg = name, cfg
        self.corpus = corpus or Corpus(cfg.corpus, cfg.text_fields)
        self.index = index or VectorIndex.load(name)
        if extras is None:
            extras = [VectorIndex.load(f"{name}-{field}") for field in cfg.get("extra_indexes", []) or []
                      if VectorIndex.exists(f"{name}-{field}")]
        self.indexes = [self.index, *extras]

    def search(self, query: np.ndarray, lang: str | None = None, skip_owner: int | None = None) -> dict:
        query = shorten(query, self.index.vectors.shape[1])
        best = self._nearest(query, skip_owner)
        groups: dict[str, list[tuple[float, int]]] = defaultdict(list)
        for owner, score in best.items():
            groups[str(self.corpus.records[owner].get(self.cfg.group_by, owner))].append((score, owner))

        ranked = sorted((self._result(key, hits) for key, hits in groups.items()),
                        key=lambda r: -r["rank"])
        ranked = self._prefer_language(ranked, lang)[: self.cfg.top_k]
        for r in ranked:
            r.pop("rank")
        return {"engine": self.name, "label": self.cfg.label,
                "status": "ok" if self._confident(ranked) else "no_match", "results": ranked}

    # ---- steps ----

    def _nearest(self, query: np.ndarray, skip_owner: int | None) -> dict[int, tuple[float, float]]:
        """Best (shown score, ranking score) per record across every index, with the neighbour re-search."""
        k, nb = settings().search.candidates, settings().search.neighbours
        best: dict[int, tuple[float, float]] = {}
        for index in self.indexes:
            skip = None if skip_owner is None else np.flatnonzero(index.owners == skip_owner)
            rows, scores = index.nearest(query, k, skip=skip if skip is not None and len(skip) else None)
            rank_scores = scores
            if nb.weight > 0 and len(rows):
                centre = index.vectors[rows[: nb.k]].astype(np.float32).mean(0)
                moved = query + nb.weight * centre
                moved = moved / np.linalg.norm(moved)
                more, _ = index.nearest(moved, k, skip=skip if skip is not None and len(skip) else None)
                rows = np.unique(np.concatenate([rows, more]))
                vecs = index.vectors[rows].astype(np.float32)
                scores = vecs @ query.astype(np.float32)
                rank_scores = (1 - nb.blend) * scores + nb.blend * (vecs @ moved)
            for row, s, r in zip(rows.tolist(), scores.tolist(), np.asarray(rank_scores).tolist()):
                owner = int(index.owners[row])
                if owner == skip_owner:
                    continue
                prev = best.get(owner, (-1.0, -1.0))
                best[owner] = (max(s, prev[0]), max(r, prev[1]))
        return best

    def _result(self, key: str, hits: list[tuple[tuple[float, float], int]]) -> dict:
        hits = sorted(hits, key=lambda x: -x[0][1])[: self.cfg.evidence_k]
        shown = [s for (s, _), _ in hits]
        ranks = [r for (_, r), _ in hits]
        mean = self.cfg.aggregate != "max"
        score = float(np.mean(shown)) if mean else max(shown)
        rank = float(np.mean(ranks)) if mean else max(ranks)
        return {"key": key, "score": round(score, 4), "rank": rank,
                "record": self.corpus.records[hits[0][1]],
                "evidence": [{"score": round(s, 4), "record": self.corpus.records[i]} for (s, _), i in hits]}

    def _confident(self, ranked: list[dict]) -> bool:
        """Sure when the best is above min_score; just above it, only if it also clearly beats the next one."""
        if not ranked or ranked[0]["score"] < self.cfg.min_score:
            return False
        band, gap = self.cfg.get("unsure_band", 0) or 0, self.cfg.get("min_gap", 0) or 0
        if len(ranked) > 1 and ranked[0]["score"] < self.cfg.min_score + band:
            return ranked[0]["score"] - ranked[1]["score"] >= gap
        return True

    def _prefer_language(self, ranked: list[dict], lang: str | None) -> list[dict]:
        """Move the first answer written in the asker's language to the top, if it is about as close."""
        field = self.cfg.get("language_field")
        if not field or not lang or not ranked:
            return ranked
        margin = self.cfg.get("language_margin", 0.02)
        for i, r in enumerate(ranked):
            if ranked[0]["score"] - r["score"] > margin:
                break
            if lang in self._languages_of(str(r["record"].get(field, ""))):
                return [r, *ranked[:i], *ranked[i + 1:]]
        return ranked

    def _languages_of(self, text: str) -> list[str]:
        """Who can read a stored text: Devanagari records are read by the languages set in config."""
        if DEVANAGARI.search(text):
            return list(self.cfg.get("devanagari_readers", ["mr", "hi"]))
        return ["en"]
