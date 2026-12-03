import logging
from datetime import UTC, datetime

from app.core.config import get_settings
from app.core.exceptions import (
    ConflictError,
    ExternalServiceError,
    NotFoundError,
    RateLimitError,
)
from app.models.leetcode_profile import LeetCodeProfile
from app.models.user import User
from app.repositories.leetcode_repo import LeetCodeRepository
from app.services.leetcode.client import AlfaLeetCodeClient
from app.services.leetcode.normalizer import (
    normalize_accepted_submissions,
    normalize_calendar,
    normalize_solved_stats,
)
from app.utils.cooldown import remaining_cooldown_seconds
from app.utils.timezone import ensure_utc

logger = logging.getLogger(__name__)

MAX_DIFFICULTY_LOOKUPS_PER_SYNC = 15
_VALID_DIFFICULTIES = frozenset({"Easy", "Medium", "Hard"})


def _format_wait(seconds: int) -> str:
    if seconds >= 120:
        minutes = (seconds + 59) // 60
        return f"{minutes} minutes"
    return f"{seconds} seconds"


class LeetCodeSyncService:
    def __init__(
        self,
        leetcode_repo: LeetCodeRepository,
        client: AlfaLeetCodeClient | None = None,
    ):
        self.leetcode_repo = leetcode_repo
        self.client = client or AlfaLeetCodeClient()
        self.settings = get_settings()

    async def connect_username(self, user: User, username: str) -> LeetCodeProfile:
        clean_username = username.strip()
        existing_owner = self.leetcode_repo.get_profile_by_username(clean_username)
        if existing_owner is not None and existing_owner.user_id != user.id:
            raise ConflictError("This LeetCode username is already linked to another account.")

        # Verify username exists on LeetCode before saving
        profile_data = await self.client.fetch_profile(clean_username)
        canonical_username = str(profile_data.get("username") or clean_username).strip()
        profile_url = f"https://leetcode.com/u/{canonical_username}/"

        return self.leetcode_repo.upsert_profile(
            user_id=user.id,
            username=canonical_username,
            profile_url=profile_url,
        )

    async def _ensure_difficulties(self, submissions: list[dict]) -> None:
        """Best-effort enrichment: the upstream feed omits per-submission difficulty."""
        slugs = sorted({item["question_slug"] for item in submissions})
        if not slugs:
            return

        known = self.leetcode_repo.get_problem_difficulties(slugs)
        for slug, difficulty in known.items():
            self.leetcode_repo.apply_difficulty_to_submissions(slug, difficulty)

        missing = [slug for slug in slugs if slug not in known]
        for slug in missing[:MAX_DIFFICULTY_LOOKUPS_PER_SYNC]:
            try:
                difficulty = await self.client.fetch_problem_difficulty(slug)
            except ExternalServiceError as exc:
                logger.info("Difficulty lookups paused for this sync: %s", exc)
                break
            except NotFoundError:
                continue
            if difficulty in _VALID_DIFFICULTIES:
                self.leetcode_repo.set_problem_difficulty(slug, difficulty)
                self.leetcode_repo.apply_difficulty_to_submissions(slug, difficulty)

    async def sync_user(self, user: User, *, bypass_cooldown: bool = False) -> dict:
        profile = self.leetcode_repo.get_profile_by_user_id(user.id)
        if profile is None:
            raise NotFoundError("Connect a LeetCode username before refreshing statistics.")

        if not bypass_cooldown:
            remaining = remaining_cooldown_seconds(
                profile.last_synced_at,
                self.settings.leetcode_sync_cooldown_seconds,
            )
            if remaining > 0:
                wait = _format_wait(remaining)
                raise RateLimitError(
                    f"Please wait {wait} before refreshing LeetCode stats again.",
                    details={"retry_after_seconds": remaining},
                )

        username = profile.username
        try:
            solved_raw = await self.client.fetch_solved(username)
            contest_raw = await self.client.fetch_contest(username)
            submissions_raw = await self.client.fetch_accepted_submissions(
                username,
                limit=self.settings.leetcode_recent_submissions_limit,
            )
            calendar_raw = await self.client.fetch_calendar(username)
        except Exception as exc:
            # Preserve all prior snapshots, submissions, and last_synced_at on upstream failure.
            profile.sync_status = "failed"
            profile.last_sync_error = str(exc)
            self.leetcode_repo.db.add(profile)
            self.leetcode_repo.db.commit()
            logger.warning("LeetCode sync failed for %s: %s", username, exc)
            raise

        now = datetime.now(UTC)
        solved_stats = normalize_solved_stats(solved_raw, contest_raw)
        submissions = normalize_accepted_submissions(submissions_raw)
        calendar = normalize_calendar(calendar_raw)

        snapshot = self.leetcode_repo.create_snapshot(
            user_id=user.id,
            total_solved=solved_stats["total_solved"],
            easy_solved=solved_stats["easy_solved"],
            medium_solved=solved_stats["medium_solved"],
            hard_solved=solved_stats["hard_solved"],
            contest_rating=solved_stats["contest_rating"],
            captured_at=now,
        )
        new_submissions_added = self.leetcode_repo.upsert_accepted_submissions(
            user_id=user.id,
            items=submissions,
        )
        await self._ensure_difficulties(submissions)

        if submissions:
            earliest_in_batch = min(item["submitted_at"] for item in submissions)
            existing_start = ensure_utc(profile.submission_window_start)
            profile.submission_window_start = (
                min(existing_start, earliest_in_batch) if existing_start else earliest_in_batch
            )
        elif profile.submission_window_start is None:
            profile.submission_window_start = now

        profile.last_synced_at = now
        profile.sync_status = "success"
        profile.last_sync_error = None
        if calendar:
            profile.calendar_json = calendar
        self.leetcode_repo.db.add(profile)
        self.leetcode_repo.db.flush()

        return {
            "synced_at": now,
            "new_submissions_added": new_submissions_added,
            "snapshot": snapshot,
        }
