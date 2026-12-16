"""Embed each engine's corpus once and save its vectors. Resumes after failures.

Usage: python scripts/build_index.py [engine ...] [--limit N]
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.config import path, settings  # noqa: E402
from backend.corpus import Corpus  # noqa: E402
from backend.embedder import Embedder  # noqa: E402
from backend.vector_index import VectorIndex  # noqa: E402


def build(name: str, embedder: Embedder, limit: int | None) -> None:
    cfg = settings()
    texts, owners = Corpus(cfg.engines[name].corpus, cfg.engines[name].text_fields).texts()
    texts, owners = texts[:limit], owners[:limit]
    parts = path(cfg.storage.vectors_dir) / f"{name}.parts"
    parts.mkdir(parents=True, exist_ok=True)
    size = cfg.build.chunk_size
    for start in range(0, len(texts), size):
        part, chunk = parts / f"{start:08d}.npy", texts[start:start + size]
        if not part.exists() or len(np.load(part, mmap_mode="r")) != len(chunk):
            np.save(part, embedder.embed(chunk).astype(cfg.storage.dtype))
        print(f"{name}: {min(start + size, len(texts))}/{len(texts)}", flush=True)
    vectors = np.vstack([np.load(p) for p in sorted(parts.glob("*.npy"))])[: len(texts)]
    VectorIndex(vectors, np.array(owners)).save(name)
    print(f"{name}: saved {len(vectors)} vectors")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("engines", nargs="*", default=list(dict(settings().engines.items())))
    parser.add_argument("--limit", type=int, default=None, help="embed only the first N texts (cost test)")
    args = parser.parse_args()
    embedder = Embedder()
    for name in args.engines:
        build(name, embedder, args.limit)


if __name__ == "__main__":
    main()
