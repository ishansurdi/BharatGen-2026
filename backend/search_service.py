"""Embeds each query once and sends the vector to every engine."""
from __future__ import annotations

import logging

from backend.complaint_board import ComplaintBoard
from backend.config import path, settings
from backend.embedder import Embedder
from backend.engine import Engine

log = logging.getLogger(__name__)


class SearchService:
    def __init__(self, embedder: Embedder, engines: dict[str, Engine], board: ComplaintBoard):
        self.embedder, self.engines, self.board = embedder, engines, board

    @classmethod
    def from_config(cls) -> "SearchService":
        """Load every engine whose vectors have been built; skip the rest with a warning."""
        cfg = settings()
        engines = {}
        for name, engine_cfg in cfg.engines.items():
            if (path(cfg.storage.vectors_dir) / f"{name}.vectors.npy").exists():
                engines[name] = Engine(name, engine_cfg)
            else:
                log.warning("No vectors for engine '%s': run scripts/build_index.py", name)
        return cls(Embedder(), engines, ComplaintBoard(cfg.complaint_board, cfg.engines.complaint.min_score))

    def search(self, text: str) -> dict:
        query = self.embedder.embed_query(text)
        return {"query": text, "engines": {n: e.search(query) for n, e in self.engines.items()}}

    def file_complaint(self, text: str) -> dict:
        query = self.embedder.embed_query(text)
        return self.board.route(text, query, self.engines["complaint"].search(query))
