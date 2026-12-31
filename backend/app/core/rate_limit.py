import json
import math
import threading
import time
from collections import deque
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from fastapi import Request

from app.core.errors import AppError

PLANS_CONFIG_PATH = Path(__file__).resolve().parents[3] / "shared" / "config" / "plans.json"
MAX_TRACKED_KEYS = 10_000


@dataclass(frozen=True)
class RateLimitRule:
    max_requests: int
    window_seconds: int


@lru_cache(maxsize=1)
def load_rate_limit_rules() -> dict[str, RateLimitRule]:
    with PLANS_CONFIG_PATH.open("r", encoding="utf-8") as handle:
        raw = json.load(handle)["rate_limits"]
    return {
        name: RateLimitRule(
            max_requests=int(spec["max_requests"]),
            window_seconds=int(spec["window_seconds"]),
        )
        for name, spec in raw.items()
    }


class RateLimiter:
    """Thread-safe, bounded in-process sliding-window limiter for single-worker deployments."""

    def __init__(self, rules: dict[str, RateLimitRule] | None = None) -> None:
        self._rules = rules if rules is not None else load_rate_limit_rules()
        self._buckets: dict[tuple[str, str], deque[float]] = {}
        self._lock = threading.Lock()
        self._last_prune = time.monotonic()

    def _prune(self, now: float) -> None:
        expired_keys: list[tuple[str, str]] = []
        for key, timestamps in self._buckets.items():
            rule = self._rules.get(key[0])
            if rule is None:
                expired_keys.append(key)
                continue
            cutoff = now - rule.window_seconds
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            if not timestamps:
                expired_keys.append(key)
        for key in expired_keys:
            self._buckets.pop(key, None)
        self._last_prune = now

    def check(self, bucket: str, subject: str) -> int | None:
        rule = self._rules.get(bucket)
        if rule is None:
            raise ValueError(f"Unknown rate limit bucket: '{bucket}'.")

        now = time.monotonic()
        cutoff = now - rule.window_seconds
        key = (bucket, subject)

        with self._lock:
            if len(self._buckets) >= MAX_TRACKED_KEYS or (now - self._last_prune) >= 60.0:
                self._prune(now)

            timestamps = self._buckets.get(key)
            if timestamps is None:
                if len(self._buckets) >= MAX_TRACKED_KEYS:
                    oldest_key = next(iter(self._buckets))
                    self._buckets.pop(oldest_key, None)
                timestamps = deque()
                self._buckets[key] = timestamps

            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= rule.max_requests:
                retry_after = max(1, int(math.ceil(rule.window_seconds - (now - timestamps[0]))))
                return retry_after

            timestamps.append(now)
            return None


def enforce_rate_limit(request: Request, bucket: str, subject: str) -> None:
    limiter: RateLimiter = request.app.state.rate_limiter
    retry_after = limiter.check(bucket, subject)
    if retry_after is not None:
        raise AppError(
            429,
            "RATE_LIMITED",
            "Too many requests. Please wait before trying again.",
            f"Retry after {retry_after} seconds.",
            extra={"retry_after_seconds": retry_after},
            headers={"Retry-After": str(retry_after)},
        )


def visitor_address(request: Request) -> str:
    """Return the visitor's network address; it is only counted in memory, never stored."""
    # Behind the host's proxy, every connection comes from the proxy itself.
    forwarded = request.headers.get("CF-Connecting-IP")
    return forwarded or (request.client.host if request.client else "unknown")
