"""Single entry point for settings: everything comes from config.yaml."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parent.parent


class Config:
    """Read-only view over a nested dict with attribute and item access."""

    def __init__(self, data: dict[str, Any]):
        self._data = data

    def __getattr__(self, key: str) -> Any:
        try:
            return self._wrap(self._data[key])
        except KeyError as exc:
            raise AttributeError(f"config has no key '{key}'") from exc

    __getitem__ = __getattr__

    def get(self, key: str, default: Any = None) -> Any:
        return self._wrap(self._data.get(key, default))

    def items(self):
        return ((k, self._wrap(v)) for k, v in self._data.items())

    @staticmethod
    def _wrap(value: Any) -> Any:
        return Config(value) if isinstance(value, dict) else value


def path(relative: str) -> Path:
    """Resolve a config path against the project root."""
    p = Path(relative)
    return p if p.is_absolute() else ROOT / p


@lru_cache(maxsize=1)
def settings() -> Config:
    file = path(os.environ.get("BHARATGEN_CONFIG", "config.yaml"))
    with open(file, encoding="utf-8") as fh:
        return Config(yaml.safe_load(fh))
