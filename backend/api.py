"""HTTP API and static frontend. Run: uvicorn backend.api:app"""
from __future__ import annotations

import mimetypes
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend.config import path, settings
from backend.search_service import SearchService

mimetypes.add_type("text/javascript", ".js")  # Windows may map .js to text/plain
cfg = settings().api
state: dict[str, SearchService] = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    state["service"] = SearchService.from_config()
    yield


app = FastAPI(title="BharatGen Embeddathon", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=cfg.cors_origins, allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def revalidate(request, call_next):
    """Browsers must check every file with the server, so an edited module is never mixed with a stale one."""
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache"
    return response


class RateLimit:
    """At most `requests` model-backed calls per visitor in any `per_seconds` window."""

    def __init__(self, requests: int, per_seconds: int):
        self.requests, self.per_seconds = requests, per_seconds
        self.seen: dict[str, deque[float]] = defaultdict(deque)

    def check(self, request: Request) -> None:
        forwarded = request.headers.get("x-forwarded-for", "")
        who = forwarded.split(",")[0].strip() or (request.client.host if request.client else "?")
        now, times = time.monotonic(), self.seen[who]
        while times and now - times[0] > self.per_seconds:
            times.popleft()
        if len(times) >= self.requests:
            raise HTTPException(429, "Too many searches. Please wait a minute.")
        times.append(now)


limit = RateLimit(cfg.rate_limit.requests, cfg.rate_limit.per_seconds)


class TextIn(BaseModel):
    text: str


def _clean(body: TextIn) -> str:
    text = body.text.strip()
    if not text or len(text) > cfg.max_query_chars:
        raise HTTPException(422, f"Text must be 1 to {cfg.max_query_chars} characters")
    return text


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "engines": {name: len(e.corpus) for name, e in state["service"].engines.items()}}


@app.post("/api/search")
def search(body: TextIn, request: Request) -> dict:
    limit.check(request)
    return state["service"].search(_clean(body))


@app.post("/api/complaints")
def file_complaint(body: TextIn, request: Request) -> dict:
    limit.check(request)
    if "complaint" not in state["service"].engines:
        raise HTTPException(503, "Complaint routing is not built yet")
    return state["service"].file_complaint(_clean(body))


@app.get("/api/board")
def board() -> dict:
    return state["service"].board.snapshot()


if path(cfg.static_dir).exists():
    app.mount("/", StaticFiles(directory=path(cfg.static_dir), html=True), name="frontend")
