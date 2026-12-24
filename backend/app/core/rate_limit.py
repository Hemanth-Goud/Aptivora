"""A small in-memory rate limiter.

It protects login (password guessing) and AI generation (API quota). Counts live in
this process's memory, which is enough for one server. Several servers would need
a shared store such as Redis.
"""

import time
from collections import defaultdict
from threading import Lock

from fastapi import HTTPException


class RateLimiter:
    def __init__(self, limit: int, window_seconds: int):
        self.limit = limit
        self.window = window_seconds
        self.hits: dict[str, list[float]] = defaultdict(list)
        self.lock = Lock()

    def _recent(self, key: str) -> list[float]:
        cutoff = time.monotonic() - self.window
        recent = [moment for moment in self.hits.get(key, []) if moment > cutoff]
        if recent:
            self.hits[key] = recent
        else:
            self.hits.pop(key, None)
        return recent

    def check(self, key: str, message: str) -> None:
        with self.lock:
            if len(self._recent(key)) >= self.limit:
                raise HTTPException(429, message)

    def add(self, key: str) -> None:
        with self.lock:
            self.hits[key].append(time.monotonic())

    def reset(self) -> None:
        with self.lock:
            self.hits.clear()


failed_logins = RateLimiter(limit=10, window_seconds=300)
ai_requests = RateLimiter(limit=30, window_seconds=3600)
chat_messages = RateLimiter(limit=60, window_seconds=3600)
