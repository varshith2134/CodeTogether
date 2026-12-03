"""Backfill difficulty for stored submissions that are missing it.

Run inside the backend container:
    python -m app.scripts.backfill_difficulties [max_lookups]

Each distinct slug costs one upstream call; the default cap keeps a run well
inside alfa-leetcode-api's 120 requests/hour limit. Run again if needed.
"""
import asyncio
import sys

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models.accepted_submission import AcceptedSubmission
from app.repositories.leetcode_repo import LeetCodeRepository
from app.services.leetcode.client import AlfaLeetCodeClient


async def backfill(max_lookups: int) -> None:
    db = SessionLocal()
    try:
        repo = LeetCodeRepository(db)
        client = AlfaLeetCodeClient()
        slugs = db.scalars(
            select(AcceptedSubmission.question_slug)
            .where(
                (AcceptedSubmission.difficulty.is_(None))
                | (AcceptedSubmission.difficulty == "Unknown")
            )
            .distinct()
            .limit(max_lookups)
        ).all()

        resolved = 0
        for slug in slugs:
            try:
                difficulty = await client.fetch_problem_difficulty(slug)
            except Exception as exc:  # upstream unavailable; stop and retry later
                print(f"Stopping early: {exc}")
                break
            if difficulty is None:
                continue
            repo.set_problem_difficulty(slug, difficulty)
            repo.apply_difficulty_to_submissions(slug, difficulty)
            db.commit()
            resolved += 1
            await asyncio.sleep(0.3)

        print(f"Resolved {resolved} of {len(slugs)} distinct slugs.")
    finally:
        db.close()


if __name__ == "__main__":
    asyncio.run(backfill(int(sys.argv[1]) if len(sys.argv) > 1 else 80))
