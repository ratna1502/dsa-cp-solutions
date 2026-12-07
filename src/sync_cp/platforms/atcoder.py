"""AtCoder platform syncer powered by Kenkoooo's AtCoder Problems API."""

import os

from sync_cp.models import PlatformSummary, ProblemSubmission
from sync_cp.platforms.base import BasePlatformSyncer, extract_pre_tag_code


class AtCoderSyncer(BasePlatformSyncer):
    """Fetch accepted AtCoder submissions and optional source code."""

    platform_key = "atcoder"
    KENKOOOO_BASE = "https://kenkoooo.com/atcoder/atcoder-api/v3"

    def _try_fetch_source(self, submission_url: str, cookie: str) -> str | None:
        headers = {"Cookie": f"REVEL_SESSION={cookie}"} if cookie else None
        try:
            page_html = self.http.get_text(submission_url, headers=headers)
        except Exception:
            return None
        return extract_pre_tag_code(page_html, "submission-code")

    def _fetch_ac_rank(self) -> str:
        url = f"{self.KENKOOOO_BASE}/user/ac_rank?user={self.handle}"
        try:
            data = self.http.get_json(url)
            rank = data.get("rank")
            if rank is not None:
                return f"AC Rank #{rank}"
        except Exception:
            pass
        return ""

    def sync(self) -> PlatformSummary:
        """Fetch all accepted submissions from Kenkoooo API and deduplicate by problem."""
        url = f"{self.KENKOOOO_BASE}/user/submissions?user={self.handle}&from_second=0"
        items = self.http.get_json(url)
        if not isinstance(items, list):
            raise RuntimeError("Unexpected AtCoder API response format")

        deduped: dict[str, ProblemSubmission] = {}
        for item in items:
            if item.get("result") != "AC":
                continue
            problem_id = str(item.get("problem_id", "")).strip()
            contest_id = str(item.get("contest_id", "")).strip()
            if not problem_id or not contest_id:
                continue

            timestamp = int(item.get("epoch_second", 0) or 0)
            existing = deduped.get(problem_id)
            if existing and existing.timestamp >= timestamp:
                continue

            sub_id = str(item.get("id", ""))
            point = item.get("point")
            diff = f"{int(point)} pts" if isinstance(point, (int, float)) and point > 0 else ""
            deduped[problem_id] = ProblemSubmission(
                platform=self.platform_key,
                problem_id=problem_id,
                title=problem_id.upper(),
                url=f"https://atcoder.jp/contests/{contest_id}/tasks/{problem_id}",
                submission_id=sub_id,
                submission_url=f"https://atcoder.jp/contests/{contest_id}/submissions/{sub_id}",
                language=str(item.get("language", "")).strip(),
                difficulty=diff,
                tags=[contest_id.upper()],
                timestamp=timestamp,
            )

        submissions = sorted(deduped.values(), key=lambda s: s.timestamp, reverse=True)
        if self.config.get("fetch_source", False):
            limit = int(self.config.get("max_source_fetches", 10))
            cookie = os.environ.get("ATCODER_REVEL_SESSION", "").strip()
            for sub in submissions[:limit]:
                if sub.submission_url:
                    sub.code = self._try_fetch_source(sub.submission_url, cookie)

        return PlatformSummary(
            platform=self.platform_key,
            handle=self.handle,
            profile_url=self.profile_url or f"https://atcoder.jp/users/{self.handle}",
            solved_count=len(submissions),
            rating="-",
            extra=self._fetch_ac_rank(),
            status="ok",
            submissions=submissions,
        )
