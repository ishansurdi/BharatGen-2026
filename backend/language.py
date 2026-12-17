"""Which language a question is written in, so its answer can be shown in that language.

Plain code, run alongside Param 2 on every search (the rules allow non-AI logic only together with
the model). Param 2 itself places the same meaning in any language at the same spot, which is what
makes cross-language search work, and is also why it cannot tell Marathi from Hindi.
"""
from __future__ import annotations

import re

from backend.config import Config, settings


class LanguageGuess:
    def __init__(self, cfg: Config | None = None):
        self.cfg = cfg or settings().language
        self.scripts = [(re.compile(pattern), code) for code, pattern in self.cfg.scripts.items()]
        self.markers = {code: set(words) for code, words in self.cfg.markers.items()}

    def detect(self, text: str) -> dict:
        """{"asked": the question's language, "shown": the language its answer is shown in}."""
        asked = next((code for pattern, code in self.scripts if pattern.search(text)), self.cfg.default)
        if asked == "deva":
            asked = self._devanagari(text)
        shown = asked if asked in self.cfg.shown else self.cfg.fallback
        return {"asked": asked, "shown": shown}

    def _devanagari(self, text: str) -> str:
        """Marathi or Hindi, by words and endings only one of them uses; Marathi when unsure (Maharashtra)."""
        words = re.findall(r"[\u0900-\u097F]+", text)
        score = {code: sum(w in self.markers[code] or w.endswith(tuple(self.cfg.endings[code])) for w in words)
                 for code in ("mr", "hi")}
        score["mr"] += text.count("ळ")
        return "hi" if score["hi"] > score["mr"] else "mr"
