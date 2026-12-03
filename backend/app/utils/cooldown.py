from datetime import UTC, datetime

from app.utils.timezone import ensure_utc


def remaining_cooldown_seconds(
    last_synced_at: datetime | None,
    cooldown_seconds: int,
    now: datetime | None = None,
) -> int:
    if last_synced_at is None or cooldown_seconds <= 0:
        return 0
    current = ensure_utc(now) or datetime.now(UTC)
    last = ensure_utc(last_synced_at)
    assert last is not None
    elapsed = (current - last).total_seconds()
    remaining = int(cooldown_seconds - elapsed)
    return max(0, remaining)
