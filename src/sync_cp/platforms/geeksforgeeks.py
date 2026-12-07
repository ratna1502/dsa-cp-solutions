"""GeeksforGeeks platform syncer via public profile page parsing."""

import json
import re
from typing import Any

from sync_cp.models import PlatformSummary, ProblemSubmission
from sync_cp.platforms.base import BasePlatformSyncer


class GeeksforGeeksSyncer(BasePlatformSyncer):
    """Fetch GeeksforGeeks solved counts, coding score, and solved problem links."""

    platform_key = "geeksforgeeks"

    def _extract_next_data(self, page_html: str) -> dict[str, Any]:
        match = re.search(
            r'<script[^>]*\bid=["\']__NEXT_DATA__["\'][^>]*>(.*?)</script>',
            page_html,
            re.DOTALL | re.IGNORECASE,
        )
        if not match:
            return {}
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            return {}

    def _extract_from_next_data(
        self, next_data: dict[str, Any]
    ) -> tuple[int | None, str, str, list[ProblemSubmission]]:
        props = (next_data.get("props") or {}).get("pageProps") or {}
        user_info = props.get("userInfo") or {}
        submissions_data = props.get("userSubmissionsInfo") or {}

        solved_count: int | None = None
        if "total_problems_solved" in user_info:
            solved_count = int(user_info["total_problems_solved"])

        score = user_info.get("score")
        streak = user_info.get("pod_solved_longest_streak") or user_info.get("current_streak")
        rating = f"Score {score}" if score is not None else "-"
        extra = f"Streak {streak}" if streak is not None else ""

        submissions: list[ProblemSubmission] = []
        if isinstance(submissions_data, dict):
            for difficulty, problems in submissions_data.items():
                if not isinstance(problems, dict):
                    continue
                for prob_id, meta in problems.items():
                    if not isinstance(meta, dict):
                        continue
                    pname = str(meta.get("pname") or prob_id).strip()
                    slug = str(meta.get("slug") or "").strip()
                    url = (
                        f"https://www.geeksforgeeks.org/problems/{slug}/1"
                        if slug
                        else f"https://practice.geeksforgeeks.org/problems/{prob_id}"
                    )
                    submissions.append(
                        ProblemSubmission(
                            platform=self.platform_key,
                            problem_id=slug or str(prob_id),
                            title=pname,
                            url=url,
                            difficulty=str(difficulty),
                        )
                    )
        if solved_count is None and submissions:
            solved_count = len(submissions)
        return solved_count, rating, extra, submissions

    def sync(self) -> PlatformSummary:
        """Fetch GeeksforGeeks public profile page and parse Next.js/HTML stats."""
        profile_url = self.profile_url or f"https://www.geeksforgeeks.org/user/{self.handle}/"
        page_html = self.http.get_text(profile_url)
        next_data = self._extract_next_data(page_html)
        solved_count, rating, extra, submissions = self._extract_from_next_data(next_data)

        if solved_count is None:
            m = re.search(r"Problem[s]?\s+Solved[^0-9]*(\d+)", page_html, re.IGNORECASE)
            if m:
                solved_count = int(m.group(1))
        if rating == "-":
            s = re.search(r"Coding\s+Score[^0-9]*(\d+)", page_html, re.IGNORECASE)
            if s:
                rating = f"Score {s.group(1)}"

        return PlatformSummary(
            platform=self.platform_key,
            handle=self.handle,
            profile_url=profile_url,
            solved_count=solved_count,
            rating=rating,
            extra=extra,
            status="ok",
            submissions=submissions,
        )
