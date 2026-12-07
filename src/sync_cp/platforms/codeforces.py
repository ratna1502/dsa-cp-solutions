"""Codeforces platform syncer using the official Codeforces public API."""

import os

from sync_cp.models import PlatformSummary, ProblemSubmission
from sync_cp.platforms.base import BasePlatformSyncer, extract_pre_tag_code


class CodeforcesSyncer(BasePlatformSyncer):
    """Fetch user rating, solved problems, and optional source code from Codeforces."""

    platform_key = "codeforces"
    API_BASE = "https://codeforces.com/api"

    def _fetch_profile_info(self) -> tuple[str, str]:
        url = f"{self.API_BASE}/user.info?handles={self.handle}"
        data = self.http.get_json(url)
        if data.get("status") != "OK" or not data.get("result"):
            return "-", ""
        user = data["result"][0]
        rating = user.get("rating")
        max_rating = user.get("maxRating")
        rank = str(user.get("rank", "")).strip()
        rating_str = str(rating) if rating is not None else "Unrated"
        extra_parts = []
        if rank:
            extra_parts.append(rank.title())
        if max_rating is not None:
            extra_parts.append(f"Max {max_rating}")
        return rating_str, " | ".join(extra_parts)

    def _build_problem_url(self, contest_id: int | str, index: str) -> str:
        cid = int(contest_id)
        if cid >= 100000:
            return f"https://codeforces.com/gym/{cid}/problem/{index}"
        return f"https://codeforces.com/contest/{cid}/problem/{index}"

    def _build_submission_url(self, contest_id: int | str, sub_id: int | str) -> str:
        cid = int(contest_id)
        if cid >= 100000:
            return f"https://codeforces.com/gym/{cid}/submission/{sub_id}"
        return f"https://codeforces.com/contest/{cid}/submission/{sub_id}"

    def _try_fetch_source(self, submission_url: str, cookie: str) -> str | None:
        headers = {"Cookie": cookie} if cookie else None
        try:
            page_html = self.http.get_text(submission_url, headers=headers)
        except Exception:
            return None
        return extract_pre_tag_code(page_html, "program-source-text")

    def sync(self) -> PlatformSummary:
        """Query Codeforces user.info and user.status and collect unique AC problems."""
        rating_str, extra = self._fetch_profile_info()
        status_url = f"{self.API_BASE}/user.status?handle={self.handle}"
        payload = self.http.get_json(status_url)
        if payload.get("status") != "OK":
            raise RuntimeError(payload.get("comment", "Codeforces API error"))

        deduped: dict[str, ProblemSubmission] = {}
        for item in payload.get("result", []):
            if item.get("verdict") != "OK":
                continue
            problem = item.get("problem", {})
            contest_id = problem.get("contestId") or item.get("contestId")
            index = str(problem.get("index", "")).strip()
            if contest_id is None or not index:
                continue

            problem_id = f"{contest_id}{index}"
            timestamp = int(item.get("creationTimeSeconds", 0) or 0)
            existing = deduped.get(problem_id)
            if existing and existing.timestamp >= timestamp:
                continue

            sub_id = str(item.get("id", ""))
            prob_rating = problem.get("rating")
            deduped[problem_id] = ProblemSubmission(
                platform=self.platform_key,
                problem_id=problem_id,
                title=str(problem.get("name", problem_id)).strip(),
                url=self._build_problem_url(contest_id, index),
                submission_id=sub_id,
                submission_url=self._build_submission_url(contest_id, sub_id),
                language=str(item.get("programmingLanguage", "")).strip(),
                difficulty=str(prob_rating) if prob_rating is not None else "",
                tags=[str(t) for t in problem.get("tags", [])],
                timestamp=timestamp,
            )

        submissions = sorted(deduped.values(), key=lambda s: s.timestamp, reverse=True)
        if self.config.get("fetch_source", False):
            limit = int(self.config.get("max_source_fetches", 10))
            cookie = os.environ.get("CODEFORCES_COOKIE", "").strip()
            for sub in submissions[:limit]:
                if sub.submission_url:
                    sub.code = self._try_fetch_source(sub.submission_url, cookie)

        return PlatformSummary(
            platform=self.platform_key,
            handle=self.handle,
            profile_url=self.profile_url or f"https://codeforces.com/profile/{self.handle}",
            solved_count=len(submissions),
            rating=rating_str,
            extra=extra,
            status="ok",
            submissions=submissions,
        )
