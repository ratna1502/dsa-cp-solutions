"""Normalized data models for platform summaries and solved submissions."""

from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass
class ProblemSubmission:
    """Represents a single accepted problem submission across any platform."""

    platform: str
    problem_id: str
    title: str
    url: str
    submission_id: str = ""
    submission_url: str = ""
    language: str = ""
    difficulty: str = ""
    tags: list[str] = field(default_factory=list)
    timestamp: int = 0
    code: str | None = None

    def key(self) -> str:
        """Return a stable unique key for deduplicating solved problems."""
        return f"{self.platform}:{self.problem_id}"

    def to_dict(self) -> dict[str, Any]:
        """Serialize submission metadata without storing raw source code in index JSON."""
        data = asdict(self)
        data.pop("code", None)
        return data

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> "ProblemSubmission":
        """Reconstruct a ProblemSubmission from stored JSON metadata."""
        return cls(
            platform=str(raw.get("platform", "")),
            problem_id=str(raw.get("problem_id", "")),
            title=str(raw.get("title", "")),
            url=str(raw.get("url", "")),
            submission_id=str(raw.get("submission_id", "")),
            submission_url=str(raw.get("submission_url", "")),
            language=str(raw.get("language", "")),
            difficulty=str(raw.get("difficulty", "")),
            tags=list(raw.get("tags", [])),
            timestamp=int(raw.get("timestamp", 0) or 0),
        )


@dataclass
class PlatformSummary:
    """Aggregated profile statistics and sync outcome for one coding platform."""

    platform: str
    handle: str
    profile_url: str
    solved_count: int | None = None
    rating: str = "-"
    extra: str = ""
    status: str = "ok"
    error: str = ""
    submissions: list[ProblemSubmission] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        """Serialize platform summary excluding the submission list."""
        return {
            "platform": self.platform,
            "handle": self.handle,
            "profile_url": self.profile_url,
            "solved_count": self.solved_count,
            "rating": self.rating,
            "extra": self.extra,
            "status": self.status,
            "error": self.error,
        }
