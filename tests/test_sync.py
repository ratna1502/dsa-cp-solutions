"""Unit and end-to-end tests for CP & DSA GitHub sync."""

import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT_DIR / "src"
SCRIPTS_DIR = ROOT_DIR / "scripts"
for p in (str(SRC_DIR), str(SCRIPTS_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from sync import run_sync  # noqa: E402
from sync_cp.platforms.base import lang_to_extension, slugify  # noqa: E402


class FakeHttpClient:
    """In-memory HTTP client returning canned responses for tests."""

    def __init__(self, get_routes: dict[str, object], post_routes: dict[str, object] | None = None):
        self.get_routes = get_routes
        self.post_routes = post_routes or {}

    def get_text(self, url: str, headers: dict[str, str] | None = None) -> str:
        val = self.get_routes.get(url)
        if isinstance(val, Exception):
            raise val
        if val is None:
            raise RuntimeError(f"Unmocked GET URL: {url}")
        return val if isinstance(val, str) else json.dumps(val)

    def get_json(self, url: str, headers: dict[str, str] | None = None) -> object:
        val = self.get_routes.get(url)
        if isinstance(val, Exception):
            raise val
        if val is None:
            raise RuntimeError(f"Unmocked GET JSON URL: {url}")
        return json.loads(val) if isinstance(val, str) else val

    def post_json(
        self, url: str, payload: dict[str, object], headers: dict[str, str] | None = None
    ) -> object:
        handler = self.post_routes.get(url)
        if isinstance(handler, Exception):
            raise handler
        if callable(handler):
            return handler(payload, headers)
        if handler is None:
            raise RuntimeError(f"Unmocked POST URL: {url}")
        return handler


class SyncTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="sync_cp_test_"))
        (self.tmp / "data").mkdir()
        (self.tmp / "solutions").mkdir()
        (self.tmp / "docs").mkdir()
        shutil.copy2(ROOT_DIR / "config.json", self.tmp / "config.json")
        shutil.copy2(ROOT_DIR / "README.md", self.tmp / "README.md")

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_helpers(self) -> None:
        self.assertEqual(lang_to_extension("GNU C++20 (64)"), "cpp")
        self.assertEqual(lang_to_extension("Python 3"), "py")
        self.assertEqual(lang_to_extension("TypeScript"), "ts")
        self.assertEqual(lang_to_extension("Rust 2021"), "rs")
        self.assertEqual(slugify("Two Sum (II)"), "two-sum-ii")

    def test_full_sync_across_all_five_platforms(self) -> None:
        def leetcode_post(payload: dict, headers: dict | None) -> dict:
            if payload.get("operationName") == "submissionDetails":
                return {
                    "data": {
                        "submissionDetails": {
                            "code": "class Solution:\n    def twoSum(self, nums, target):\n        return [0, 1]",
                            "lang": {"name": "python3", "verboseName": "Python3"},
                            "question": {
                                "difficulty": "Easy",
                                "topicTags": [{"name": "Array"}],
                            },
                        }
                    }
                }
            return {
                "data": {
                    "matchedUser": {
                        "username": "Quantumluna",
                        "submitStats": {
                            "acSubmissionNum": [
                                {"difficulty": "All", "count": 42},
                                {"difficulty": "Easy", "count": 20},
                                {"difficulty": "Medium", "count": 18},
                                {"difficulty": "Hard", "count": 4},
                            ]
                        },
                    },
                    "recentAcSubmissionList": [
                        {
                            "id": "999111",
                            "title": "Two Sum",
                            "titleSlug": "two-sum",
                            "timestamp": "1733500000",
                        }
                    ],
                }
            }

        gfg_next_data = {
            "props": {
                "pageProps": {
                    "userInfo": {
                        "total_problems_solved": 15,
                        "score": 120,
                        "pod_solved_longest_streak": 5,
                    },
                    "userSubmissionsInfo": {
                        "Medium": {
                            "p1": {"pname": "Kadane's Algorithm", "slug": "kadanes-algorithm"}
                        }
                    },
                }
            }
        }
        gfg_html = f'<script id="__NEXT_DATA__" type="application/json">{json.dumps(gfg_next_data)}</script>'

        fake_http = FakeHttpClient(
            get_routes={
                "https://codeforces.com/api/user.info?handles=Quantumluna": {
                    "status": "OK",
                    "result": [{"rating": 1450, "maxRating": 1502, "rank": "specialist"}],
                },
                "https://codeforces.com/api/user.status?handle=Quantumluna": {
                    "status": "OK",
                    "result": [
                        {
                            "id": 1001,
                            "contestId": 1950,
                            "creationTimeSeconds": 1733400000,
                            "programmingLanguage": "GNU C++20 (64)",
                            "verdict": "OK",
                            "problem": {
                                "contestId": 1950,
                                "index": "A",
                                "name": "Stair, Peak, or Neither?",
                                "rating": 800,
                                "tags": ["implementation"],
                            },
                        },
                        {
                            "id": 1002,
                            "contestId": 1950,
                            "creationTimeSeconds": 1733400500,
                            "programmingLanguage": "GNU C++20 (64)",
                            "verdict": "WRONG_ANSWER",
                            "problem": {
                                "contestId": 1950,
                                "index": "B",
                                "name": "Upscaling",
                                "rating": 800,
                                "tags": ["implementation"],
                            },
                        },
                    ],
                },
                "https://codeforces.com/contest/1950/submission/1001": (
                    '<pre id="program-source-text">int main() { return 0; }</pre>'
                ),
                "https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=Quantumluna&from_second=0": [
                    {
                        "id": 55501,
                        "epoch_second": 1733300000,
                        "problem_id": "abc350_a",
                        "contest_id": "abc350",
                        "user_id": "Quantumluna",
                        "language": "C++ 20 (gcc 12.2)",
                        "point": 100.0,
                        "result": "AC",
                    }
                ],
                "https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user=Quantumluna": {
                    "rank": 12345
                },
                "https://atcoder.jp/contests/abc350/submissions/55501": (
                    '<pre id="submission-code">#include &lt;iostream&gt;\nint main(){}</pre>'
                ),
                "https://codechef-api.vercel.app/handle/savvy_craft_77": {
                    "success": True,
                    "currentRating": 1612,
                    "highestRating": 1650,
                    "stars": "3★",
                    "globalRank": 9800,
                },
                "https://www.geeksforgeeks.org/user/2026dsx4sf/": gfg_html,
            },
            post_routes={"https://leetcode.com/graphql": leetcode_post},
        )

        with patch.dict(
            os.environ,
            {"LEETCODE_SESSION": "sess", "LEETCODE_CSRF_TOKEN": "csrf"},
            clear=False,
        ):
            summaries, merged = run_sync(
                self.tmp,
                self.tmp / "config.json",
                http_client=fake_http,
            )

        self.assertEqual(len(summaries), 5)
        self.assertTrue(all(s.status == "ok" for s in summaries))
        self.assertEqual(len(merged), 4)

        # Verify source files saved for LeetCode, Codeforces, and AtCoder
        self.assertTrue((self.tmp / "solutions" / "leetcode" / "two-sum.py").exists())
        self.assertTrue(
            (self.tmp / "solutions" / "codeforces" / "1950a-stair-peak-or-neither.cpp").exists()
        )
        atcoder_file = self.tmp / "solutions" / "atcoder" / "abc350_a.cpp"
        self.assertTrue(atcoder_file.exists())
        self.assertIn("#include <iostream>", atcoder_file.read_text(encoding="utf-8"))

        # Verify submissions.json, docs/data/submissions.json & README.md updated
        index_data = json.loads((self.tmp / "data" / "submissions.json").read_text(encoding="utf-8"))
        self.assertTrue((self.tmp / "docs" / "data" / "submissions.json").exists())
        self.assertEqual(index_data["platforms"]["codeforces"]["rating"], "1450")
        self.assertEqual(index_data["platforms"]["codechef"]["rating"], "1612")
        self.assertEqual(index_data["platforms"]["geeksforgeeks"]["solved_count"], 15)

        readme = (self.tmp / "README.md").read_text(encoding="utf-8")
        self.assertIn("| **LeetCode** | [Quantumluna](https://leetcode.com/u/Quantumluna/) | 42 |", readme)
        self.assertIn("Two Sum", readme)
        self.assertIn("Kadane's Algorithm", readme)

    def test_partial_failure_does_not_abort_other_platforms(self) -> None:
        fake_http = FakeHttpClient(
            get_routes={
                "https://codeforces.com/api/user.info?handles=Quantumluna": RuntimeError("timeout"),
                "https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=Quantumluna&from_second=0": [],
                "https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user=Quantumluna": {},
                "https://codechef-api.vercel.app/handle/savvy_craft_77": RuntimeError("api down"),
                "https://www.codechef.com/users/savvy_craft_77": (
                    '<div class="rating-number">1520</div>'
                    '<div class="rating-star">★★</div>'
                    "<h3>Total Problems Solved: 28</h3>"
                ),
                "https://www.geeksforgeeks.org/user/2026dsx4sf/": "Problems Solved: 9",
            },
            post_routes={"https://leetcode.com/graphql": RuntimeError("rate limited")},
        )

        summaries, _ = run_sync(self.tmp, self.tmp / "config.json", http_client=fake_http)
        by_platform = {s.platform: s for s in summaries}
        self.assertEqual(by_platform["codeforces"].status, "error")
        self.assertEqual(by_platform["leetcode"].status, "error")
        self.assertEqual(by_platform["atcoder"].status, "ok")
        self.assertEqual(by_platform["codechef"].status, "ok")
        self.assertEqual(by_platform["codechef"].rating, "1520")
        self.assertEqual(by_platform["codechef"].solved_count, 28)
        self.assertEqual(by_platform["geeksforgeeks"].solved_count, 9)

    def test_roadmap_json_is_complete_and_valid(self) -> None:
        roadmap_path = ROOT_DIR / "docs" / "data" / "roadmap.json"
        self.assertTrue(roadmap_path.exists())
        roadmap = json.loads(roadmap_path.read_text(encoding="utf-8"))

        self.assertEqual(roadmap.get("duration_days"), 84)
        self.assertEqual(len(roadmap.get("months", [])), 3)
        weeks = roadmap.get("weeks", [])
        self.assertEqual(len(weeks), 12)

        seen_days: list[int] = []
        for week in weeks:
            for day in week.get("days", []):
                seen_days.append(day["day"])
                self.assertTrue(day["python_dsa"])
                self.assertTrue(day["sql"])
                self.assertTrue(day["ai_ds"])
                self.assertTrue(day["url"].startswith("https://"))
                self.assertTrue(day["sql_url"].startswith("https://"))
        self.assertEqual(seen_days, list(range(1, 85)))

        questions = roadmap.get("questions", [])
        self.assertGreaterEqual(len(questions), 50)
        q_ids = [q["id"] for q in questions]
        self.assertEqual(len(q_ids), len(set(q_ids)))
        for q in questions:
            for field in ("id", "track", "difficulty", "title", "source", "url", "hint"):
                self.assertTrue(q.get(field))
            self.assertTrue(q["url"].startswith("https://"))

    def test_curriculum_json_schema_and_20_subjects(self) -> None:
        curr_path = ROOT_DIR / "docs" / "data" / "curriculum.json"
        self.assertTrue(curr_path.exists())
        curr = json.loads(curr_path.read_text(encoding="utf-8"))

        self.assertEqual(curr.get("brand"), "LUNA's Centre")
        self.assertEqual(curr.get("owner"), "Ratna Singh")
        self.assertEqual(
            curr.get("question_statuses"),
            ["Not attempted", "Attempted", "Solved", "Needs revision"],
        )

        subjects = curr.get("subjects", [])
        self.assertEqual(len(subjects), 20)
        total_topic_questions = 0
        for subj in subjects:
            chapters = subj.get("chapters", [])
            self.assertGreaterEqual(len(chapters), 1)
            for ch in chapters:
                for top in ch.get("topics", []):
                    for field in ("id", "title", "concept_lesson", "example", "practical_exercise", "revision_summary"):
                        self.assertTrue(top.get(field))
                    q_list = top.get("questions", [])
                    self.assertGreaterEqual(len(q_list), 2)
                    total_topic_questions += len(q_list)
                    for q in q_list:
                        self.assertTrue(q["url"].startswith("https://"))
        self.assertGreaterEqual(total_topic_questions, 350)

        ml = next(s for s in subjects if s["id"] == "ml")
        ml_topics = [t for ch in ml["chapters"] for t in ch["topics"]]
        self.assertEqual(len(ml_topics), 30)

        proj_names = {p["name"] for p in curr.get("projects", [])}
        for required in ("TalentBridge AI", "LUNA", "IIT Ropar InstiMart", "AegisAML"):
            self.assertIn(required, proj_names)
        self.assertEqual(len(curr.get("projects", [])), 13)
        self.assertEqual(len(curr.get("interview_roles", [])), 9)
        self.assertEqual(len(curr.get("interview_rounds", [])), 14)

    def test_genai_mastery_json_has_all_22_modules_and_8_projects(self) -> None:
        gm_path = ROOT_DIR / "docs" / "data" / "genai_mastery.json"
        self.assertTrue(gm_path.exists())
        gm = json.loads(gm_path.read_text(encoding="utf-8"))

        modules = gm.get("modules", [])
        self.assertEqual(len(modules), 22)
        self.assertEqual([m["number"] for m in modules], list(range(1, 23)))

        topic_ids = []
        for mod in modules:
            self.assertGreaterEqual(len(mod.get("topics", [])), 6)
            for top in mod["topics"]:
                self.assertTrue(top.get("id"))
                self.assertTrue(top.get("title"))
                topic_ids.append(top["id"])
        self.assertEqual(len(topic_ids), len(set(topic_ids)))
        self.assertGreaterEqual(len(topic_ids), 200)
        self.assertEqual(len(modules[4]["topics"]), 22)

        self.assertEqual(len(gm.get("projects", [])), 8)
        self.assertGreaterEqual(len(gm.get("interview_questions", [])), 14)
        self.assertGreaterEqual(len(gm.get("papers", [])), 10)
        self.assertGreaterEqual(len(gm.get("books", [])), 5)


if __name__ == "__main__":
    unittest.main()
