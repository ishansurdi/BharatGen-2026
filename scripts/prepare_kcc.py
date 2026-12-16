"""Clean raw Kisan Call Centre records into data/clean/farmer.jsonl (no model calls)."""
from __future__ import annotations

import glob
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.config import path, settings  # noqa: E402


def main() -> None:
    cfg = settings().prepare.kcc
    drop = re.compile("|".join(map(re.escape, cfg.drop_patterns)), re.I)
    seen, kept, total = set(), [], 0
    for file in sorted(glob.glob(str(path(cfg.raw_glob)))):
        with open(file, encoding="utf-8") as fh:
            for line in fh:
                total += 1
                r = json.loads(line)
                question = " ".join((r.get("QueryText") or "").split())
                answer = (r.get("KccAns") or "").strip()
                kind = (r.get("QueryType") or "").strip()
                if (len(question) < cfg.min_question_chars or len(answer) < cfg.min_answer_chars
                        or drop.search(f"{question} {kind} {answer[:80]}")):
                    continue
                answer_key = hashlib.sha1(" ".join(answer.split()).encode()).hexdigest()[:16]
                if (question.lower(), answer_key) in seen:
                    continue
                seen.add((question.lower(), answer_key))
                kept.append({"id": f"kcc-{r.get('KCCCallID')}", "question": question, "answer": answer,
                             "answer_key": answer_key, "query_type": kind, "crop": r.get("Crop"),
                             "district": r.get("DistrictName"), "block": r.get("BlockName"),
                             "year": r.get("year"), "month": r.get("month"), "source": "Kisan Call Centre"})
    out = path(cfg.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "w", encoding="utf-8") as fh:
        fh.writelines(json.dumps(k, ensure_ascii=False) + "\n" for k in kept)
    print(f"{len(kept)} of {total} records kept -> {out}")


if __name__ == "__main__":
    main()
