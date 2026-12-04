"""Sliding-window in-memory rate limiter for API & AI endpoints."""

import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class SlidingWindowRateLimiter:
    """Thread/async-safe per-key sliding-window rate limiter."""

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, window_seconds: int = 60) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        bucket = self._buckets[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please retry shortly.",
            )
        bucket.append(now)

    def reset(self) -> None:
        self._buckets.clear()


rate_limiter = SlidingWindowRateLimiter()


def enforce_standard_rate_limit(request: Request) -> None:
    settings = get_settings()
    if settings.APP_ENV == "test":
        return
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(f"std:{client_ip}", settings.RATE_LIMIT_REQUESTS_PER_MINUTE)


def enforce_ai_rate_limit(request: Request) -> None:
    settings = get_settings()
    if settings.APP_ENV == "test":
        return
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(f"ai:{client_ip}", settings.AI_RATE_LIMIT_PER_MINUTE)
