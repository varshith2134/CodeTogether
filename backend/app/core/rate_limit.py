import threading
import time
from dataclasses import dataclass

from fastapi import Request

from app.core.exceptions import RateLimitError


@dataclass
class _Window:
    count: int = 0
    reset_at: float = 0.0


class SlidingWindowRateLimiter:
    """In-memory fixed-window limiter keyed by an arbitrary string.

    State is per-process. With multiple uvicorn workers each process enforces
    its own window, so the effective limit is roughly (limit * workers).
    Acceptable at this app's scale; use Redis for a strict global limit.
    """

    def __init__(self, limit: int, window_seconds: int):
        self.limit = limit
        self.window_seconds = window_seconds
        self._windows: dict[str, _Window] = {}
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        if self.limit <= 0:
            return
        now = time.monotonic()
        with self._lock:
            window = self._windows.get(key)
            if window is None or now >= window.reset_at:
                window = _Window(count=0, reset_at=now + self.window_seconds)
                self._windows[key] = window
            window.count += 1
            if window.count > self.limit:
                retry_after = max(1, int(window.reset_at - now) + 1)
                raise RateLimitError(
                    "Too many authentication attempts. Please try again later.",
                    details={"retry_after_seconds": retry_after},
                )
            self._prune(now)

    def _prune(self, now: float) -> None:
        if len(self._windows) <= 1024:
            return
        for key in [k for k, w in self._windows.items() if now >= w.reset_at]:
            del self._windows[key]


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_auth_rate_limit(request: Request) -> None:
    limiter: SlidingWindowRateLimiter | None = getattr(
        request.app.state, "auth_rate_limiter", None
    )
    if limiter is None:
        return
    limiter.check(client_ip(request))
