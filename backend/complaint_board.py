"""Department board: routes complaints, flags repeats and groups the review queue."""
from __future__ import annotations

import json
from collections import deque
from datetime import datetime, timezone

import numpy as np

from backend.config import Config, path


class ComplaintBoard:
    """In-memory state of routed complaints for the demo board."""

    def __init__(self, cfg: Config, assign_at: float):
        self.cfg, self.assign_at = cfg, assign_at
        with open(path(cfg.departments), encoding="utf-8") as fh:
            self.departments = {d["id"]: d for d in json.load(fh)}
        self.counts = {dept_id: 0 for dept_id in self.departments}
        self.review: list[dict] = []
        self.recent: deque[tuple[np.ndarray, dict]] = deque(maxlen=cfg.recent_window)
        self.log: deque[dict] = deque(maxlen=cfg.log_size)
        self.filed = 0

    def route(self, text: str, query: np.ndarray, result: dict) -> dict:
        """Assign a complaint from an Engine result, or send it to human review."""
        ranked = result["results"]
        self.filed += 1
        entry = {"id": f"C-{self.filed:04d}", "time": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                 "text": text, "repeat_of": self._repeat_of(query)}
        if result["status"] == "ok":
            top = ranked[0]
            entry.update(status="routed", department=self.departments.get(top["key"], {"id": top["key"]}),
                         score=top["score"], because=top["evidence"],
                         runner_up=ranked[1] if len(ranked) > 1 else None)
            self.counts[top["key"]] = self.counts.get(top["key"], 0) + 1
        else:
            entry.update(status="review", closest=ranked[:2])
            self.review.append({"text": text, "vector": query})
        self.recent.append((query, {"id": entry["id"], "text": text, "department": entry.get("department", {}).get("id")}))
        self.log.appendleft(entry)
        return entry

    def snapshot(self) -> dict:
        """Department counts, the grouped review queue, the latest decisions and the rules behind them."""
        return {"departments": [dict(d, count=self.counts[i]) for i, d in self.departments.items()],
                "review_groups": self._group_review(), "log": list(self.log),
                "rules": {"assign_at": self.assign_at, "repeat_at": self.cfg.repeat_threshold,
                          "group_at": self.cfg.group_threshold}}

    def _repeat_of(self, query: np.ndarray) -> dict | None:
        if not self.recent:
            return None
        sims = np.array([float(v @ query) for v, _ in self.recent])
        i = int(sims.argmax())
        return dict(self.recent[i][1], score=round(float(sims[i]), 4)) if sims[i] >= self.cfg.repeat_threshold else None

    def _group_review(self) -> list[dict]:
        """Greedy grouping: each item joins the first group whose leader is similar enough."""
        groups: list[dict] = []
        for item in self.review:
            home = next((g for g in groups if float(g["leader"] @ item["vector"]) >= self.cfg.group_threshold), None)
            if home is None:
                groups.append({"leader": item["vector"], "texts": [item["text"]]})
            else:
                home["texts"].append(item["text"])
        groups.sort(key=lambda g: -len(g["texts"]))
        return [{"size": len(g["texts"]), "texts": g["texts"]} for g in groups]
