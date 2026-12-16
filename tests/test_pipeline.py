"""Pipeline tests with a word-hashing stand-in for the API (test-only, not a model)."""
import json
import zlib

import numpy as np

from backend.complaint_board import ComplaintBoard
from backend.config import Config
from backend.corpus import Corpus
from backend.engine import Engine
from backend.vector_index import VectorIndex


def fake_embed(texts, dim=64):
    m = np.zeros((len(texts), dim), np.float32)
    for i, text in enumerate(texts):
        for word in text.lower().split():
            m[i, zlib.crc32(word.encode()) % dim] += 1
    return m / np.linalg.norm(m, axis=1, keepdims=True)


def make_engine(tmp_path, rows, **overrides):
    file = tmp_path / "c.jsonl"
    file.write_text("\n".join(json.dumps(r) for r in rows), encoding="utf-8")
    cfg = Config({"label": "t", "text_fields": ["text", "extra"], "group_by": "group", "aggregate": "max",
                  "evidence_k": 2, "top_k": 3, "min_score": 0.5, **overrides})
    corpus = Corpus(str(file), cfg.text_fields)
    texts, owners = corpus.texts()
    return Engine("t", cfg, corpus, VectorIndex(fake_embed(texts), np.array(owners)))


ROWS = [{"text": "water supply stopped in village", "group": "water"},
        {"text": "no drinking water tanker", "extra": ["tap water dirty"], "group": "water"},
        {"text": "electricity bill too high", "group": "power"}]


def test_corpus_expands_list_fields(tmp_path):
    texts, owners = make_engine(tmp_path, ROWS).corpus.texts()
    assert texts[2] == "tap water dirty" and owners == [0, 1, 1, 2]


def test_engine_groups_and_ranks(tmp_path):
    result = make_engine(tmp_path, ROWS).search(fake_embed(["tap water dirty"])[0])
    assert result["status"] == "ok"
    assert result["results"][0]["key"] == "water"
    assert len({e["record"]["text"] for e in result["results"][0]["evidence"]}) == 2


def test_engine_reports_no_match(tmp_path):
    result = make_engine(tmp_path, ROWS).search(fake_embed(["cricket match score"])[0])
    assert result["status"] == "no_match"


def test_board_routes_flags_repeats_and_groups_review(tmp_path):
    depts = tmp_path / "d.json"
    depts.write_text(json.dumps([{"id": "water", "name": "Water"}, {"id": "power", "name": "Power"}]))
    board = ComplaintBoard(Config({"departments": str(depts), "repeat_threshold": 0.9,
                                   "recent_window": 10, "group_threshold": 0.7, "log_size": 10}), 0.6)
    engine = make_engine(tmp_path, ROWS)
    for text in ["tap water dirty", "tap water dirty"]:
        q = fake_embed([text])[0]
        entry = board.route(text, q, engine.search(q))
    assert entry["status"] == "routed" and entry["department"]["id"] == "water"
    assert entry["repeat_of"]["text"] == "tap water dirty"
    for text in ["stray dogs near school", "stray dogs near school gate"]:
        q = fake_embed([text])[0]
        board.route(text, q, engine.search(q))
    snap = board.snapshot()
    assert {d["id"]: d["count"] for d in snap["departments"]} == {"water": 2, "power": 0}
    assert snap["review_groups"][0]["size"] == 2
    assert [e["id"] for e in snap["log"]] == ["C-0004", "C-0003", "C-0002", "C-0001"]
    assert snap["log"][-1]["status"] == "routed" and snap["log"][0]["status"] == "review"
    assert snap["rules"] == {"assign_at": 0.6, "repeat_at": 0.9, "group_at": 0.7}
