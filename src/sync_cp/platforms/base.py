"""Shared base class and formatting helpers for platform syncers."""

import html
import re
from abc import ABC, abstractmethod
from typing import Any

from sync_cp.http_client import HttpClientProtocol
from sync_cp.models import PlatformSummary


LANGUAGE_EXTENSIONS: tuple[tuple[str, str], ...] = (
    ("c++", "cpp"),
    ("cpp", "cpp"),
    ("g++", "cpp"),
    ("clang++", "cpp"),
    ("python3", "py"),
    ("python", "py"),
    ("pypy", "py"),
    ("typescript", "ts"),
    ("javascript", "js"),
    ("node", "js"),
    ("java", "java"),
    ("kotlin", "kt"),
    ("rust", "rs"),
    ("golang", "go"),
    ("go ", "go"),
    ("c#", "cs"),
    ("csharp", "cs"),
    ("swift", "swift"),
    ("ruby", "rb"),
    ("scala", "scala"),
    ("php", "php"),
    ("gnu c", "c"),
    ("gcc", "c"),
    ("clang", "c"),
)


def lang_to_extension(language: str) -> str:
    """Map a platform language label to a source file extension."""
    normalized = language.strip().lower()
    if normalized in {"c", "go", "r"}:
        return normalized
    for token, ext in LANGUAGE_EXTENSIONS:
        if token in normalized:
            return ext
    return "txt"


def slugify(text: str) -> str:
    """Convert a problem title or identifier into a filesystem-safe slug."""
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "-", text.strip().lower())
    cleaned = re.sub(r"-{2,}", "-", cleaned).strip("-.")
    return cleaned or "problem"


def extract_pre_tag_code(page_html: str, element_id: str) -> str | None:
    """Extract and unescape code inside a `<pre id="...">` HTML block."""
    pattern = re.compile(
        rf'<pre[^>]*\bid=["\']{re.escape(element_id)}["\'][^>]*>(.*?)</pre>',
        re.IGNORECASE | re.DOTALL,
    )
    match = pattern.search(page_html)
    if not match:
        return None
    raw = re.sub(r"<[^>]+>", "", match.group(1))
    text = html.unescape(raw).replace("\r\n", "\n").strip("\n")
    return text if text.strip() else None


class BasePlatformSyncer(ABC):
    """Abstract base class implemented by every coding platform syncer."""

    platform_key: str = ""

    def __init__(self, http: HttpClientProtocol, config: dict[str, Any]) -> None:
        self.http = http
        self.config = config
        self.handle = str(config.get("handle", "")).strip()
        self.profile_url = str(config.get("profile_url", "")).strip()

    @abstractmethod
    def sync(self) -> PlatformSummary:
        """Fetch profile summary and accepted submissions for the configured handle."""
        raise NotImplementedError
