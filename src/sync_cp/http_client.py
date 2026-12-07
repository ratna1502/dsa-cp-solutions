"""Lightweight stdlib HTTP client with consistent headers and error handling."""

import json
import urllib.error
import urllib.request
from typing import Any, Protocol


DEFAULT_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


class HttpClientProtocol(Protocol):
    """Protocol for dependency injection in platform syncers and tests."""

    def get_text(self, url: str, headers: dict[str, str] | None = None) -> str:
        ...

    def get_json(self, url: str, headers: dict[str, str] | None = None) -> Any:
        ...

    def post_json(
        self, url: str, payload: dict[str, Any], headers: dict[str, str] | None = None
    ) -> Any:
        ...


class UrllibHttpClient:
    """Standard-library HTTP client supporting JSON and HTML requests."""

    def __init__(self, timeout: float = 20.0) -> None:
        self.timeout = timeout

    def _build_headers(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        merged = {
            "User-Agent": DEFAULT_USER_AGENT,
            "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
        }
        if extra:
            merged.update(extra)
        return merged

    def get_text(self, url: str, headers: dict[str, str] | None = None) -> str:
        """Perform an HTTP GET request and decode response body as UTF-8 text."""
        req = urllib.request.Request(url, headers=self._build_headers(headers), method="GET")
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return resp.read().decode("utf-8", errors="replace")

    def get_json(self, url: str, headers: dict[str, str] | None = None) -> Any:
        """Perform an HTTP GET request and parse JSON body."""
        return json.loads(self.get_text(url, headers=headers))

    def post_json(
        self, url: str, payload: dict[str, Any], headers: dict[str, str] | None = None
    ) -> Any:
        """Perform an HTTP POST with JSON payload and parse JSON response."""
        body = json.dumps(payload).encode("utf-8")
        req_headers = self._build_headers({"Content-Type": "application/json"})
        if headers:
            req_headers.update(headers)
        req = urllib.request.Request(url, data=body, headers=req_headers, method="POST")
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8", errors="replace"))
