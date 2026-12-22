"""
How many new checks one visitor, and all of them together, may start.

The count is kept in memory: it starts at zero again when the server restarts.
"""
import os
import time
from collections import deque

HOUR = 3_600
DAY = 24 * HOUR


def number_from_env(name: str) -> int | None:
    """None when the setting is missing or empty, which means no limit."""
    value = os.environ.get(name, "").strip()
    return int(value) if value else None


class CheckLimit:
    def __init__(self, per_visitor_and_hour: int | None, per_day: int | None, now=time.monotonic):
        self._per_visitor_and_hour = per_visitor_and_hour
        self._per_day = per_day
        self._now = now
        self._starts: deque[tuple[float, str]] = deque()    # of the last day, oldest first

    def allows(self, visitor: str) -> bool:
        """True when one more check may start. It is counted then."""
        if self._per_visitor_and_hour is None and self._per_day is None:
            return True
        now = self._now()
        while self._starts and self._starts[0][0] <= now - DAY:
            self._starts.popleft()
        own = sum(1 for at, who in self._starts if who == visitor and at > now - HOUR)
        if self._per_visitor_and_hour is not None and own >= self._per_visitor_and_hour:
            return False
        if self._per_day is not None and len(self._starts) >= self._per_day:
            return False
        self._starts.append((now, visitor))
        return True
