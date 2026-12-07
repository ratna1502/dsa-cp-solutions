"""Persistence for normalized submissions, solution files, and README dashboard."""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
from typing import Any

from sync_cp.models import PlatformSummary, ProblemSubmission
from sync_cp.platforms.base import lang_to_extension, slugify


PLATFORM_DISPLAY_NAMES: dict[str, str] = {
    "leetcode": "LeetCode",
    "codeforces": "Codeforces",
    "atcoder": "AtCoder",
    "codechef": "CodeChef",
    "geeksforgeeks": "GeeksforGeeks",
}

STATS_START = "<!-- SYNC_STATS_START -->"
STATS_END = "<!-- SYNC_STATS_END -->"
RECENT_START = "<!-- SYNC_RECENT_START -->"
RECENT_END = "<!-- SYNC_RECENT_END -->"


def load_index(index_path: Path) -> tuple[dict[str, dict[str, Any]], dict[str, ProblemSubmission]]:
    """Load existing platform summaries and submissions from `data/submissions.json`."""
    if not index_path.exists():
        return {}, {}
    try:
        raw = json.loads(index_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}, {}

    summaries = raw.get("platforms") or {}
    submissions: dict[str, ProblemSubmission] = {}
    for item in raw.get("submissions") or []:
        sub = ProblemSubmission.from_dict(item)
        if sub.platform and sub.problem_id:
            submissions[sub.key()] = sub
    return summaries, submissions


def merge_submissions(
    existing: dict[str, ProblemSubmission],
    incoming: list[ProblemSubmission],
) -> list[ProblemSubmission]:
    """Merge incoming accepted submissions into existing records without losing history."""
    merged = dict(existing)
    for sub in incoming:
        key = sub.key()
        prev = merged.get(key)
        if prev is None:
            merged[key] = sub
            continue
        if sub.timestamp >= prev.timestamp:
            if not sub.difficulty and prev.difficulty:
                sub.difficulty = prev.difficulty
            if not sub.tags and prev.tags:
                sub.tags = prev.tags
            if not sub.language and prev.language:
                sub.language = prev.language
            merged[key] = sub

    return sorted(
        merged.values(),
        key=lambda s: (s.timestamp, s.platform, s.problem_id),
        reverse=True,
    )


def save_solution_files(solutions_dir: Path, submissions: list[ProblemSubmission]) -> int:
    """Write source code files under `solutions/<platform>/<slug>.<ext>` when available."""
    written = 0
    for sub in submissions:
        if not sub.code:
            continue
        ext = lang_to_extension(sub.language)
        platform_dir = solutions_dir / sub.platform
        platform_dir.mkdir(parents=True, exist_ok=True)
        filename = f"{slugify(sub.problem_id)}-{slugify(sub.title)}.{ext}"
        if slugify(sub.problem_id) == slugify(sub.title):
            filename = f"{slugify(sub.problem_id)}.{ext}"
        target = platform_dir / filename
        target.write_text(sub.code.rstrip() + "\n", encoding="utf-8")
        written += 1
    return written


def save_index(
    index_path: Path,
    summaries: list[PlatformSummary],
    existing_summaries: dict[str, dict[str, Any]],
    submissions: list[ProblemSubmission],
) -> dict[str, dict[str, Any]]:
    """Persist merged summaries and submissions to `data/submissions.json`."""
    merged_summaries = dict(existing_summaries)
    for summary in summaries:
        if summary.status == "ok" or summary.platform not in merged_summaries:
            merged_summaries[summary.platform] = summary.to_dict()
        else:
            prev = dict(merged_summaries[summary.platform])
            prev["status"] = summary.status
            prev["error"] = summary.error
            merged_summaries[summary.platform] = prev

    index_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "updated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "platforms": merged_summaries,
        "submissions": [s.to_dict() for s in submissions],
    }
    index_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return merged_summaries


def _format_timestamp(ts: int) -> str:
    if ts <= 0:
        return "-"
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d")


def render_stats_table(
    platform_order: list[str],
    summaries: dict[str, dict[str, Any]],
) -> str:
    """Build the Markdown platform summary table."""
    lines = [
        "| Platform | Handle | Solved | Rating / Score | Details | Status |",
        "| :--- | :--- | :---: | :---: | :--- | :---: |",
    ]
    for key in platform_order:
        info = summaries.get(key)
        if not info:
            continue
        display = PLATFORM_DISPLAY_NAMES.get(key, key.title())
        handle = info.get("handle", "")
        profile_url = info.get("profile_url", "")
        handle_cell = f"[{handle}]({profile_url})" if profile_url else f"`{handle}`"
        solved = info.get("solved_count")
        solved_cell = str(solved) if solved is not None else "-"
        rating_cell = info.get("rating") or "-"
        extra_cell = info.get("extra") or "-"
        status_cell = "✅ Synced" if info.get("status") == "ok" else "⚠️ Pending"
        lines.append(
            f"| **{display}** | {handle_cell} | {solved_cell} | {rating_cell} | {extra_cell} | {status_cell} |"
        )
    lines.append("")
    lines.append(
        f"_Last synced: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}_"
    )
    return "\n".join(lines)


def render_recent_table(submissions: list[ProblemSubmission], limit: int = 30) -> str:
    """Build the Markdown table of recently synced accepted problems."""
    if not submissions:
        return "_No synced submissions yet. Run `python scripts/sync.py` or trigger the GitHub Action._"

    lines = [
        "| Date (UTC) | Platform | Problem | Language | Difficulty / Points |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ]
    for sub in submissions[:limit]:
        display = PLATFORM_DISPLAY_NAMES.get(sub.platform, sub.platform.title())
        title = sub.title.replace("|", "\\|")
        prob_cell = f"[{title}]({sub.url})" if sub.url else title
        lang_cell = sub.language or "-"
        diff_cell = sub.difficulty or "-"
        lines.append(
            f"| {_format_timestamp(sub.timestamp)} | {display} | {prob_cell} | {lang_cell} | {diff_cell} |"
        )
    return "\n".join(lines)


def _replace_marker_section(content: str, start: str, end: str, body: str) -> str:
    pattern = re.compile(rf"{re.escape(start)}.*?{re.escape(end)}", re.DOTALL)
    replacement = f"{start}\n{body}\n{end}"
    if pattern.search(content):
        return pattern.sub(replacement, content, count=1)
    return content


def update_readme(
    readme_path: Path,
    platform_order: list[str],
    summaries: dict[str, dict[str, Any]],
    submissions: list[ProblemSubmission],
) -> None:
    """Update auto-generated sections in `README.md` between marker comments."""
    if not readme_path.exists():
        return
    original = readme_path.read_text(encoding="utf-8")
    updated = _replace_marker_section(
        original, STATS_START, STATS_END, render_stats_table(platform_order, summaries)
    )
    updated = _replace_marker_section(
        updated, RECENT_START, RECENT_END, render_recent_table(submissions)
    )
    if updated != original:
        readme_path.write_text(updated, encoding="utf-8")
