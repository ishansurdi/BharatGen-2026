"""Loads any JSONL corpus and lists the texts to embed for each record."""
from __future__ import annotations

import json

from backend.config import path


class Corpus:
    """Records from one JSONL file; each record may give several texts to embed."""

    def __init__(self, file: str, text_fields: list[str]):
        with open(path(file), encoding="utf-8") as fh:
            self.records = [json.loads(line) for line in fh if line.strip()]
        self.text_fields = text_fields

    def texts(self) -> tuple[list[str], list[int]]:
        """Return (texts, owners): owners[i] is the record index that texts[i] came from."""
        texts, owners = [], []
        for i, record in enumerate(self.records):
            for field in self.text_fields:
                value = record.get(field)
                if isinstance(value, dict):      # one text per language, e.g. {"en": ..., "mr": ...}
                    value = list(value.values())
                for text in value if isinstance(value, list) else [value]:
                    if text and str(text).strip():
                        texts.append(str(text).strip())
                        owners.append(i)
        return texts, owners

    def __len__(self) -> int:
        return len(self.records)
