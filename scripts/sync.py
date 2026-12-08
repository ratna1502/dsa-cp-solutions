"""CLI entrypoint for syncing coding platforms to GitHub."""

import argparse
import json
from pathlib import Path
import shutil
import sys

ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from sync_cp.http_client import HttpClientProtocol, UrllibHttpClient
from sync_cp.models import PlatformSummary, ProblemSubmission
from sync_cp.platforms import SYNCER_REGISTRY
from sync_cp.storage import (
    load_index,
    merge_submissions,
    save_index,
    save_solution_files,
    update_readme,
)


def run_sync(
    root_dir: Path,
    config_path: Path,
    selected_platforms: set[str] | None = None,
    dry_run: bool = False,
    http_client: HttpClientProtocol | None = None,
) -> tuple[list[PlatformSummary], list[ProblemSubmission]]:
    """Run sync across all enabled configured platforms and persist outputs."""
    config = json.loads(config_path.read_text(encoding="utf-8"))
    platforms_cfg: dict[str, dict] = config.get("platforms") or {}
    http = http_client or UrllibHttpClient()

    index_path = root_dir / "data" / "submissions.json"
    existing_summaries, existing_subs = load_index(index_path)

    summaries: list[PlatformSummary] = []
    incoming_subs: list[ProblemSubmission] = []

    for platform_key, p_cfg in platforms_cfg.items():
        if not p_cfg.get("enabled", True):
            continue
        if selected_platforms and platform_key not in selected_platforms:
            continue
        syncer_cls = SYNCER_REGISTRY.get(platform_key)
        if not syncer_cls:
            print(f"[warn] Unknown platform '{platform_key}', skipping.", file=sys.stderr)
            continue

        handle = str(p_cfg.get("handle", "")).strip()
        if not handle:
            print(f"[warn] Missing handle for '{platform_key}', skipping.", file=sys.stderr)
            continue

        try:
            summary = syncer_cls(http, p_cfg).sync()
            print(
                f"[ok] {platform_key} ({handle}): solved={summary.solved_count}, "
                f"rating={summary.rating}, fetched={len(summary.submissions)}"
            )
            summaries.append(summary)
            incoming_subs.extend(summary.submissions)
        except Exception as exc:
            print(f"[warn] {platform_key} ({handle}) sync failed: {exc}", file=sys.stderr)
            summaries.append(
                PlatformSummary(
                    platform=platform_key,
                    handle=handle,
                    profile_url=str(p_cfg.get("profile_url", "")),
                    status="error",
                    error=str(exc),
                )
            )

    merged_subs = merge_submissions(existing_subs, incoming_subs)

    if not dry_run:
        saved_code_count = save_solution_files(root_dir / "solutions", incoming_subs)
        merged_summaries = save_index(index_path, summaries, existing_summaries, merged_subs)
        docs_index = root_dir / "docs" / "data" / "submissions.json"
        if (root_dir / "docs").exists():
            docs_index.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(index_path, docs_index)
        update_readme(
            root_dir / "README.md",
            list(platforms_cfg.keys()),
            merged_summaries,
            merged_subs,
        )
        print(f"[done] Saved {len(merged_subs)} indexed problems, {saved_code_count} source files.")

    return summaries, merged_subs


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync CP & DSA submissions to GitHub.")
    parser.add_argument(
        "--config",
        type=Path,
        default=ROOT_DIR / "config.json",
        help="Path to config.json",
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=ROOT_DIR,
        help="Repository root directory",
    )
    parser.add_argument(
        "--platform",
        action="append",
        dest="platforms",
        help="Optional platform key to sync (repeatable)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch data without modifying repository files",
    )
    args = parser.parse_args()

    selected = set(args.platforms) if args.platforms else None
    run_sync(args.root, args.config, selected_platforms=selected, dry_run=args.dry_run)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
