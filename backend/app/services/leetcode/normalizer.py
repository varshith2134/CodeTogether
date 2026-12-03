import json
from datetime import UTC, datetime
from typing import Any


def normalize_solved_stats(
    solved_payload: dict[str, Any],
    contest_payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    easy = solved_payload.get("easySolved")
    medium = solved_payload.get("mediumSolved")
    hard = solved_payload.get("hardSolved")
    total = solved_payload.get("solvedProblem")

    ac_num = solved_payload.get("acSubmissionNum")
    if isinstance(ac_num, list) and (total is None or easy is None):
        by_diff = {
            str(entry.get("difficulty", "")).lower(): entry.get("count", 0)
            for entry in ac_num
            if isinstance(entry, dict)
        }
        total = total if total is not None else by_diff.get("all", 0)
        easy = easy if easy is not None else by_diff.get("easy", 0)
        medium = medium if medium is not None else by_diff.get("medium", 0)
        hard = hard if hard is not None else by_diff.get("hard", 0)

    easy_i = int(easy or 0)
    medium_i = int(medium or 0)
    hard_i = int(hard or 0)
    total_i = int(total) if total is not None else (easy_i + medium_i + hard_i)

    contest_rating: float | None = None
    if isinstance(contest_payload, dict):
        raw_rating = contest_payload.get("contestRating")
        if raw_rating is not None:
            try:
                contest_rating = round(float(raw_rating), 2)
            except (TypeError, ValueError):
                contest_rating = None

    return {
        "total_solved": total_i,
        "easy_solved": easy_i,
        "medium_solved": medium_i,
        "hard_solved": hard_i,
        "contest_rating": contest_rating,
    }


def _normalize_difficulty(raw: Any) -> str:
    if not raw:
        return "Unknown"
    val = str(raw).strip().lower()
    if val == "easy":
        return "Easy"
    if val == "medium":
        return "Medium"
    if val == "hard":
        return "Hard"
    return "Unknown"


def normalize_accepted_submissions(payload: dict[str, Any]) -> list[dict[str, Any]]:
    raw_items = payload.get("submission")
    if raw_items is None and isinstance(payload.get("recentSubmissions"), list):
        raw_items = payload["recentSubmissions"]
    if not isinstance(raw_items, list):
        return []

    normalized: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for item in raw_items:
        if not isinstance(item, dict):
            continue
        status = str(item.get("statusDisplay", "Accepted")).strip().lower()
        if status and status != "accepted":
            continue

        slug = str(item.get("titleSlug") or item.get("question_slug") or "").strip()
        if not slug:
            continue

        ts_raw = item.get("timestamp") or item.get("submitted_at")
        try:
            ts_int = int(ts_raw)
        except (TypeError, ValueError):
            continue
        submitted_at = datetime.fromtimestamp(ts_int, tz=UTC)

        sub_id_raw = item.get("id") or item.get("submissionId")
        sub_id = (
            str(sub_id_raw).strip()
            if sub_id_raw is not None and str(sub_id_raw).strip()
            else None
        )
        dedup_key = f"id:{sub_id}" if sub_id else f"slug:{slug}:ts:{ts_int}"

        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)

        normalized.append(
            {
                "submission_id": sub_id,
                "dedup_key": dedup_key,
                "question_slug": slug,
                "question_title": str(item.get("title") or slug).strip(),
                "difficulty": _normalize_difficulty(item.get("difficulty")),
                "submitted_at": submitted_at,
            }
        )

    normalized.sort(key=lambda x: x["submitted_at"], reverse=True)
    return normalized


def normalize_calendar(payload: dict[str, Any]) -> dict[str, int]:
    raw_calendar = payload.get("submissionCalendar")
    if isinstance(raw_calendar, str):
        try:
            raw_calendar = json.loads(raw_calendar)
        except ValueError:
            raw_calendar = {}
    if not isinstance(raw_calendar, dict):
        return {}

    daily_counts: dict[str, int] = {}
    for epoch_str, count in raw_calendar.items():
        try:
            ts = int(epoch_str)
            day_iso = datetime.fromtimestamp(ts, tz=UTC).date().isoformat()
            daily_counts[day_iso] = daily_counts.get(day_iso, 0) + int(count)
        except (TypeError, ValueError):
            continue
    return dict(sorted(daily_counts.items()))
