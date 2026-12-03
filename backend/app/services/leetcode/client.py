import asyncio
from typing import Any

import httpx

from app.core.config import Settings, get_settings
from app.core.exceptions import ExternalServiceError, NotFoundError

RETRYABLE_STATUS = frozenset({429, 500, 502, 503, 504})
MAX_ATTEMPTS = 2


class AlfaLeetCodeClient:
    """HTTP client for alfa-leetcode-api."""

    def __init__(
        self,
        *,
        base_url: str | None = None,
        timeout_seconds: float | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        settings: Settings = get_settings()
        self.base_url = (base_url or settings.leetcode_api_base_url).rstrip("/")
        self.timeout = timeout_seconds or settings.leetcode_api_timeout_seconds
        self.transport = transport

    @staticmethod
    def _retry_delay(response: httpx.Response) -> float:
        retry_after = response.headers.get("Retry-After")
        if retry_after:
            try:
                return min(max(float(retry_after), 0.5), 3.0)
            except ValueError:
                pass
        return 1.5

    async def _get_json(self, path: str, params: dict[str, Any] | None = None) -> Any:
        url = f"{self.base_url}{path}"
        response: httpx.Response | None = None
        for attempt in range(MAX_ATTEMPTS):
            try:
                async with httpx.AsyncClient(
                    timeout=self.timeout, transport=self.transport
                ) as client:
                    response = await client.get(url, params=params)
            except httpx.TimeoutException as exc:
                raise ExternalServiceError(
                    f"LeetCode upstream timed out while requesting {path}."
                ) from exc
            except httpx.HTTPError as exc:
                raise ExternalServiceError(
                    f"Failed to reach LeetCode upstream service: {exc}"
                ) from exc

            if response.status_code in RETRYABLE_STATUS and attempt < MAX_ATTEMPTS - 1:
                await asyncio.sleep(self._retry_delay(response))
                continue
            break

        assert response is not None

        if response.status_code == 404:
            raise NotFoundError("LeetCode user was not found.")
        if response.status_code == 429:
            raise ExternalServiceError("LeetCode upstream rate limit reached. Try again shortly.")
        if response.status_code >= 500:
            raise ExternalServiceError(
                f"LeetCode upstream returned server error ({response.status_code})."
            )
        if response.status_code >= 400:
            raise ExternalServiceError(
                f"LeetCode upstream rejected request ({response.status_code})."
            )

        try:
            data = response.json()
        except ValueError as exc:
            raise ExternalServiceError("LeetCode upstream returned invalid JSON.") from exc

        if isinstance(data, dict) and data.get("errors"):
            errors = data.get("errors")
            raise NotFoundError(f"LeetCode user lookup failed: {errors}")

        return data

    async def fetch_profile(self, username: str) -> dict[str, Any]:
        data = await self._get_json(f"/{username}")
        if not isinstance(data, dict) or not (data.get("username") or data.get("matchedUser")):
            raise NotFoundError(f"LeetCode username '{username}' was not found.")
        return data

    async def fetch_solved(self, username: str) -> dict[str, Any]:
        data = await self._get_json(f"/{username}/solved")
        if not isinstance(data, dict):
            raise ExternalServiceError("Unexpected solved statistics payload from LeetCode API.")
        return data

    async def fetch_contest(self, username: str) -> dict[str, Any] | None:
        try:
            data = await self._get_json(f"/{username}/contest")
            return data if isinstance(data, dict) else None
        except NotFoundError:
            return None
        except ExternalServiceError:
            return None

    async def fetch_accepted_submissions(self, username: str, limit: int = 50) -> dict[str, Any]:
        data = await self._get_json(f"/{username}/acSubmission", params={"limit": limit})
        if isinstance(data, list):
            return {"submission": data}
        if not isinstance(data, dict):
            raise ExternalServiceError("Unexpected accepted submissions payload from LeetCode API.")
        return data

    async def fetch_problem_difficulty(self, slug: str) -> str | None:
        """Look up a problem's difficulty; the submission feed does not include it."""
        data = await self._get_json("/select", params={"titleSlug": slug})
        if isinstance(data, dict):
            difficulty = data.get("difficulty")
            if isinstance(difficulty, str) and difficulty.strip():
                return difficulty.strip().title()
        return None

    async def fetch_calendar(self, username: str) -> dict[str, Any]:
        try:
            data = await self._get_json(f"/{username}/calendar")
            return data if isinstance(data, dict) else {}
        except (NotFoundError, ExternalServiceError):
            return {}
