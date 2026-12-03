from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.exceptions import ValidationError


def ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def validate_timezone(tz_name: str) -> ZoneInfo:
    try:
        return ZoneInfo(tz_name)
    except ZoneInfoNotFoundError as exc:
        raise ValidationError(f"Invalid IANA timezone: {tz_name}") from exc


def get_week_bounds(
    tz_name: str = "UTC",
    reference_dt: datetime | None = None,
    week_offset: int = 0,
) -> tuple[datetime, datetime, datetime]:
    """
    Returns (week_start_utc, week_end_exclusive_utc, week_end_inclusive_utc)
    for Monday 00:00:00 through Sunday 23:59:59 in the given IANA timezone.
    """
    tz = validate_timezone(tz_name)
    ref = ensure_utc(reference_dt) or datetime.now(UTC)
    local_ref = ref.astimezone(tz)

    local_monday = (local_ref - timedelta(days=local_ref.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    target_start_local = local_monday + timedelta(weeks=week_offset)
    target_end_exclusive_local = target_start_local + timedelta(days=7)
    target_end_inclusive_local = target_end_exclusive_local - timedelta(seconds=1)

    return (
        target_start_local.astimezone(UTC),
        target_end_exclusive_local.astimezone(UTC),
        target_end_inclusive_local.astimezone(UTC),
    )
