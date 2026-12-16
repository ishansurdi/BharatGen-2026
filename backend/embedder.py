"""The only place in the project that calls an AI model (Param 2 Embedding)."""
from __future__ import annotations

import os
import time
from collections import OrderedDict

import numpy as np
import requests

from backend.config import Config, path, settings


class Embedder:
    """Turns text into unit-length vectors through the Param 2 Embedding API."""

    def __init__(self, cfg: Config | None = None):
        self.cfg = cfg or settings().model
        self._session = requests.Session()
        self._session.headers["Authorization"] = f"Bearer {self._read_key()}"
        self._cache: OrderedDict[str, np.ndarray] = OrderedDict()

    def embed(self, texts: list[str]) -> np.ndarray:
        """Embed many texts in batches; returns an (n, dim) float32 array."""
        size = self.cfg.batch_size
        parts = [self._request(texts[i:i + size]) for i in range(0, len(texts), size)]
        return np.vstack(parts) if parts else np.zeros((0, self.cfg.dim), np.float32)

    def embed_query(self, text: str) -> np.ndarray:
        """Embed one query, served from a small LRU cache when repeated."""
        key = text.strip()
        if key in self._cache:
            self._cache.move_to_end(key)
            return self._cache[key]
        vec = self._request([key], self.cfg.query_instruction)[0]
        self._cache[key] = vec
        if len(self._cache) > self.cfg.query_cache_size:
            self._cache.popitem(last=False)
        return vec

    def _request(self, batch: list[str], instruction: str | None = None) -> np.ndarray:
        body = {"model": self.cfg.name, "input": batch}
        if instruction:
            body["instruction"] = instruction
        for attempt in range(1, self.cfg.max_retries + 1):
            try:
                r = self._session.post(self.cfg.endpoint, json=body, timeout=self.cfg.timeout_s)
                if r.status_code == 200:
                    rows = sorted(r.json()["data"], key=lambda d: d["index"])
                    return _normalise(np.array([d["embedding"] for d in rows], np.float32))
                if r.status_code not in (429, 500, 502, 503, 504):
                    raise RuntimeError(f"Embedding API error {r.status_code}: {r.text[:200]}")
            except requests.RequestException:
                if attempt == self.cfg.max_retries:
                    raise
            time.sleep(self.cfg.retry_backoff_s * attempt)
        raise RuntimeError("Embedding API kept failing after retries")

    def _read_key(self) -> str:
        key = os.environ.get(self.cfg.key_env, "").strip()
        file = path(self.cfg.key_file)
        if not key and file.exists():
            for line in file.read_text(encoding="utf-8").splitlines():
                name, _, value = line.partition("=")
                if name.strip() == self.cfg.key_env:
                    key = value.strip().strip("\"'")
        if not key:
            raise RuntimeError(f"Set {self.cfg.key_env} in the environment or in {self.cfg.key_file}")
        return key


def _normalise(m: np.ndarray) -> np.ndarray:
    return m / np.clip(np.linalg.norm(m, axis=1, keepdims=True), 1e-12, None)
