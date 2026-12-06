"""In-memory sliding-window limits against password guessing and sign-up flooding.

One process (the demo runs one uvicorn worker), so memory is enough; a multi-worker deployment would
move this to MySQL or Redis. Keys never hold a password: an action name, the client IP, a username.
"""
from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()

# action -> (max events, window seconds)
LIMITS = {"login_failed": (8, 300), "signup": (5, 3600)}


def _prune(q: deque, window: int, now: float) -> None:
    while q and now - q[0] > window:
        q.popleft()


def blocked(action: str, key: str) -> int:
    """Seconds to wait if the limit is reached, else 0."""
    limit, window = LIMITS[action]
    now = time.monotonic()
    with _lock:
        q = _hits[f"{action}:{key}"]
        _prune(q, window, now)
        return int(window - (now - q[0])) + 1 if len(q) >= limit else 0


def hit(action: str, key: str) -> None:
    with _lock:
        _hits[f"{action}:{key}"].append(time.monotonic())


def clear(action: str | None = None, key: str | None = None) -> None:
    """After a successful login (that username's failures), or in tests (everything)."""
    with _lock:
        if action is None:
            _hits.clear()
        else:
            _hits.pop(f"{action}:{key}", None)
