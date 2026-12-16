"""Count what the farmer records are about, for the home page charts (no model calls)."""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.config import path, settings  # noqa: E402


def top(counter: Counter, n: int, skip: set) -> list[dict]:
    """The n largest labels (bracketed aliases dropped), skipping catch-all values."""
    return [{"label": re.sub(r"\s*\(.*\)", "", k), "count": v}
            for k, v in counter.most_common() if k not in skip][:n]


def main() -> None:
    cfg = settings().prepare.insights
    skip = set(cfg.skip)
    crops, topics, districts, months, total = Counter(), Counter(), Counter(), Counter(), 0
    with open(path(cfg.source), encoding="utf-8") as fh:
        for line in fh:
            r = json.loads(line)
            total += 1
            crops[r.get("crop") or ""] += 1
            topics[r.get("query_type") or ""] += 1
            districts[(r.get("district") or "").title()] += 1
            if str(r.get("month") or "").isdigit():
                months[int(r["month"])] += 1
    out = {"total": total, "districts": len(districts) - ("" in districts),
           "topics": top(topics, cfg.top_n, skip), "crops": top(crops, cfg.top_n, skip),
           "months": [months[m] for m in range(1, 13)]}
    target = path(cfg.out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{total} records -> {target}")


if __name__ == "__main__":
    main()
