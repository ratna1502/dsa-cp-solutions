"""CodeChef platform syncer using community API with HTML profile fallback."""

import re

from sync_cp.models import PlatformSummary, ProblemSubmission
from sync_cp.platforms.base import BasePlatformSyncer


class CodeChefSyncer(BasePlatformSyncer):
    """Fetch CodeChef rating, stars, and solved problem metadata."""

    platform_key = "codechef"
    COMMUNITY_API = "https://codechef-api.vercel.app/handle"

    def _parse_html_profile(self, page_html: str) -> tuple[str, str, int | None, list[ProblemSubmission]]:
        rating_match = re.search(r'class=["\']rating-number["\'][^>]*>\s*(\d+)', page_html)
        stars_match = re.search(r'class=["\']rating-star["\'][^>]*>(.*?)</div>', page_html, re.DOTALL)
        solved_match = re.search(r"Total Problems Solved:\s*(\d+)", page_html, re.IGNORECASE)

        rating = rating_match.group(1) if rating_match else "-"
        stars = ""
        if stars_match:
            star_count = stars_match.group(1).count("★") or stars_match.group(1).count("&#9733;")
            if star_count:
                stars = f"{star_count}★"
        solved = int(solved_match.group(1)) if solved_match else None

        submissions: list[ProblemSubmission] = []
        problem_links = re.findall(
            r'href=["\'](?:https://www\.codechef\.com)?/problems/([A-Za-z0-9_]+)["\'][^>]*>([^<]*)</a>',
            page_html,
        )
        seen: set[str] = set()
        for code, title in problem_links:
            if code in seen:
                continue
            seen.add(code)
            submissions.append(
                ProblemSubmission(
                    platform=self.platform_key,
                    problem_id=code,
                    title=title.strip() or code,
                    url=f"https://www.codechef.com/problems/{code}",
                )
            )
        return rating, stars, solved, submissions

    def sync(self) -> PlatformSummary:
        """Fetch CodeChef stats via community JSON API or fallback HTML parsing."""
        profile_url = self.profile_url or f"https://www.codechef.com/users/{self.handle}"
        rating = "-"
        extra_parts: list[str] = []
        solved_count: int | None = None
        submissions: list[ProblemSubmission] = []

        try:
            data = self.http.get_json(f"{self.COMMUNITY_API}/{self.handle}")
            if data.get("success"):
                if data.get("currentRating") is not None:
                    rating = str(data["currentRating"])
                if data.get("stars"):
                    extra_parts.append(str(data["stars"]))
                if data.get("highestRating"):
                    extra_parts.append(f"Max {data['highestRating']}")
                if data.get("globalRank"):
                    extra_parts.append(f"Global #{data['globalRank']}")
                return PlatformSummary(
                    platform=self.platform_key,
                    handle=self.handle,
                    profile_url=profile_url,
                    solved_count=solved_count,
                    rating=rating,
                    extra=" | ".join(extra_parts),
                    status="ok",
                    submissions=submissions,
                )
        except Exception:
            pass

        page_html = self.http.get_text(profile_url)
        rating, stars, solved_count, submissions = self._parse_html_profile(page_html)
        if stars:
            extra_parts.append(stars)
        return PlatformSummary(
            platform=self.platform_key,
            handle=self.handle,
            profile_url=profile_url,
            solved_count=solved_count,
            rating=rating,
            extra=" | ".join(extra_parts),
            status="ok",
            submissions=submissions,
        )
