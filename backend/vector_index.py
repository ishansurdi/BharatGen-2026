"""Stores vectors on disk and finds the nearest ones to a query (cosine)."""
from __future__ import annotations

import numpy as np

from backend.config import path, settings


class VectorIndex:
    """Unit vectors plus the record index each vector belongs to."""

    def __init__(self, vectors: np.ndarray, owners: np.ndarray):
        self.vectors = vectors
        self.owners = owners

    @staticmethod
    def exists(name: str) -> bool:
        return (path(settings().storage.vectors_dir) / f"{name}.vectors.npy").exists()

    @classmethod
    def load(cls, name: str) -> "VectorIndex":
        base = path(settings().storage.vectors_dir) / name
        vectors = np.load(f"{base}.vectors.npy").astype(settings().search.dtype)
        return cls(vectors, np.load(f"{base}.owners.npy"))

    def save(self, name: str) -> None:
        base = path(settings().storage.vectors_dir) / name
        base.parent.mkdir(parents=True, exist_ok=True)
        np.save(f"{base}.vectors.npy", self.vectors.astype(settings().storage.dtype))
        np.save(f"{base}.owners.npy", self.owners.astype(np.int32))

    def nearest(self, query: np.ndarray, k: int, skip: int | None = None) -> tuple[np.ndarray, np.ndarray]:
        """Return (rows, scores) of the k nearest vectors, best first; skip leaves one row out (evaluation)."""
        scores = (self.vectors @ query.astype(self.vectors.dtype)).astype(np.float32)
        if skip is not None:
            scores[skip] = -2.0
        k = min(k, len(scores))
        if k == 0:
            return np.zeros(0, np.int64), scores[:0]
        top = np.argpartition(-scores, k - 1)[:k]
        top = top[np.argsort(-scores[top])]
        return top, scores[top]

    def search(self, query: np.ndarray, k: int) -> tuple[np.ndarray, np.ndarray]:
        """Return (owners, scores) of the k nearest vectors, best first."""
        rows, scores = self.nearest(query, k)
        return self.owners[rows], scores
