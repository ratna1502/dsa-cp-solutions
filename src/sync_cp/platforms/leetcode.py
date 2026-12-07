"""LeetCode platform syncer using LeetCode GraphQL API."""

import os

from sync_cp.models import PlatformSummary, ProblemSubmission
from sync_cp.platforms.base import BasePlatformSyncer


PROFILE_QUERY = """
query getUserProfile($username: String!, $limit: Int!) {
  matchedUser(username: $username) {
    username
    submitStats: submitStatsGlobal {
      acSubmissionNum {
        difficulty
        count
      }
    }
  }
  recentAcSubmissionList(username: $username, limit: $limit) {
    id
    title
    titleSlug
    timestamp
  }
}
""".strip()

SUBMISSION_DETAILS_QUERY = """
query submissionDetails($submissionId: Int!) {
  submissionDetails(submissionId: $submissionId) {
    code
    lang {
      name
      verboseName
    }
    question {
      difficulty
      topicTags {
        name
      }
    }
  }
}
""".strip()


class LeetCodeSyncer(BasePlatformSyncer):
    """Fetch solved statistics, recent AC problems, and optional source code from LeetCode."""

    platform_key = "leetcode"
    GRAPHQL_URL = "https://leetcode.com/graphql"

    def _auth_headers(self) -> dict[str, str] | None:
        session = os.environ.get("LEETCODE_SESSION", "").strip()
        csrf = os.environ.get("LEETCODE_CSRF_TOKEN", "").strip()
        if not session or not csrf:
            return None
        return {
            "Referer": "https://leetcode.com",
            "Cookie": f"csrftoken={csrf}; LEETCODE_SESSION={session};",
            "x-csrftoken": csrf,
        }

    def _fetch_submission_details(
        self, sub_id: str, auth_headers: dict[str, str]
    ) -> tuple[str | None, str, str, list[str]]:
        try:
            resp = self.http.post_json(
                self.GRAPHQL_URL,
                {
                    "operationName": "submissionDetails",
                    "variables": {"submissionId": int(sub_id)},
                    "query": SUBMISSION_DETAILS_QUERY,
                },
                headers=auth_headers,
            )
            details = (resp.get("data") or {}).get("submissionDetails") or {}
            code = details.get("code")
            lang_info = details.get("lang") or {}
            lang = str(lang_info.get("verboseName") or lang_info.get("name") or "")
            q = details.get("question") or {}
            diff = str(q.get("difficulty") or "")
            tags = [str(t.get("name", "")) for t in q.get("topicTags", []) if t.get("name")]
            return code, lang, diff, tags
        except Exception:
            return None, "", "", []

    def sync(self) -> PlatformSummary:
        """Query LeetCode GraphQL for solved stats and recent accepted submissions."""
        limit = int(self.config.get("recent_limit", 25))
        resp = self.http.post_json(
            self.GRAPHQL_URL,
            {
                "query": PROFILE_QUERY,
                "variables": {"username": self.handle, "limit": limit},
            },
            headers={"Referer": "https://leetcode.com"},
        )
        data = resp.get("data") or {}
        matched = data.get("matchedUser")
        if not matched:
            raise RuntimeError(f"LeetCode user '{self.handle}' not found")

        counts: dict[str, int] = {}
        ac_stats = (matched.get("submitStats") or {}).get("acSubmissionNum") or []
        for entry in ac_stats:
            diff_name = str(entry.get("difficulty", ""))
            counts[diff_name] = int(entry.get("count", 0) or 0)

        total_solved = counts.get("All")
        breakdown = [
            f"E:{counts['Easy']}" if "Easy" in counts else "",
            f"M:{counts['Medium']}" if "Medium" in counts else "",
            f"H:{counts['Hard']}" if "Hard" in counts else "",
        ]
        extra = " ".join(part for part in breakdown if part)

        auth_headers = self._auth_headers()
        submissions: list[ProblemSubmission] = []
        seen_slugs: set[str] = set()
        for item in data.get("recentAcSubmissionList") or []:
            slug = str(item.get("titleSlug", "")).strip()
            if not slug or slug in seen_slugs:
                continue
            seen_slugs.add(slug)

            sub_id = str(item.get("id", "")).strip()
            code: str | None = None
            lang = ""
            difficulty = ""
            tags: list[str] = []
            if auth_headers and sub_id.isdigit():
                code, lang, difficulty, tags = self._fetch_submission_details(sub_id, auth_headers)

            submissions.append(
                ProblemSubmission(
                    platform=self.platform_key,
                    problem_id=slug,
                    title=str(item.get("title", slug)).strip(),
                    url=f"https://leetcode.com/problems/{slug}/",
                    submission_id=sub_id,
                    submission_url=f"https://leetcode.com/submissions/detail/{sub_id}/" if sub_id else "",
                    language=lang,
                    difficulty=difficulty,
                    tags=tags,
                    timestamp=int(item.get("timestamp", 0) or 0),
                    code=code,
                )
            )

        return PlatformSummary(
            platform=self.platform_key,
            handle=self.handle,
            profile_url=self.profile_url or f"https://leetcode.com/u/{self.handle}/",
            solved_count=total_solved,
            rating="-",
            extra=extra,
            status="ok",
            submissions=submissions,
        )
