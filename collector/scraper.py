"""Polite, robots.txt-compliant HTTP client with caching, rate limiting, retries, and timeouts."""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Dict, Optional
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import requests

from collector.validator import is_safe_http_url


@dataclass
class FetchResult:
    url: str
    status_code: int
    content: str
    content_type: str
    not_modified: bool = False
    error: Optional[str] = None


class PoliteScraper:
    """Fault-tolerant HTTP scraper respecting robots.txt, rate limits, timeouts, and retries."""

    def __init__(
        self,
        user_agent: str = "PhDScholarWorkshopGuideBot/1.0 (+academic-event-aggregator)",
        timeout_seconds: int = 20,
        min_delay_seconds: float = 1.5,
        max_retries: int = 3,
        respect_robots_txt: bool = True,
    ) -> None:
        self.user_agent = user_agent
        self.timeout_seconds = timeout_seconds
        self.min_delay_seconds = min_delay_seconds
        self.max_retries = max_retries
        self.respect_robots_txt = respect_robots_txt

        self.session = requests.Session()
        self.session.headers.update(
            {
                "User-Agent": self.user_agent,
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-IN,en;q=0.9",
            }
        )
        self._robots_cache: Dict[str, Optional[RobotFileParser]] = {}
        self._host_last_request: Dict[str, float] = {}
        self._etag_cache: Dict[str, str] = {}
        self._last_modified_cache: Dict[str, str] = {}

    def _is_allowed_by_robots(self, url: str) -> bool:
        if not self.respect_robots_txt:
            return True
        parsed = urlparse(url)
        base = f"{parsed.scheme}://{parsed.netloc}"
        if base not in self._robots_cache:
            rp = RobotFileParser()
            robots_url = f"{base}/robots.txt"
            try:
                resp = self.session.get(robots_url, timeout=min(self.timeout_seconds, 10))
                if resp.status_code == 200:
                    rp.parse(resp.text.splitlines())
                    self._robots_cache[base] = rp
                else:
                    self._robots_cache[base] = None
            except requests.RequestException:
                self._robots_cache[base] = None

        cached = self._robots_cache.get(base)
        if cached is None:
            return True
        return cached.can_fetch(self.user_agent, url)

    def _throttle_host(self, url: str) -> None:
        host = urlparse(url).netloc.lower()
        last = self._host_last_request.get(host)
        if last is not None:
            elapsed = time.monotonic() - last
            if elapsed < self.min_delay_seconds:
                time.sleep(self.min_delay_seconds - elapsed)
        self._host_last_request[host] = time.monotonic()

    def fetch(self, url: str) -> FetchResult:
        """Fetch a URL safely with robots.txt checks, conditional GET caching, and exponential backoff."""
        if not is_safe_http_url(url):
            return FetchResult(url=url, status_code=0, content="", content_type="", error="Blocked unsafe URL.")

        if not self._is_allowed_by_robots(url):
            return FetchResult(
                url=url,
                status_code=403,
                content="",
                content_type="",
                error="Disallowed by robots.txt policy.",
            )

        headers: Dict[str, str] = {}
        if url in self._etag_cache:
            headers["If-None-Match"] = self._etag_cache[url]
        if url in self._last_modified_cache:
            headers["If-Modified-Since"] = self._last_modified_cache[url]

        last_err: Optional[str] = None
        for attempt in range(1, self.max_retries + 1):
            self._throttle_host(url)
            try:
                resp = self.session.get(url, headers=headers, timeout=self.timeout_seconds, allow_redirects=True)
                if resp.status_code == 304:
                    return FetchResult(url=url, status_code=304, content="", content_type="", not_modified=True)
                if resp.status_code in {401, 403, 404, 410}:
                    return FetchResult(
                        url=url,
                        status_code=resp.status_code,
                        content="",
                        content_type=resp.headers.get("Content-Type", ""),
                        error=f"HTTP {resp.status_code} (access restricted or not found; not bypassing).",
                    )
                if resp.status_code >= 500 or resp.status_code == 429:
                    last_err = f"HTTP {resp.status_code}"
                    time.sleep(min(2**attempt, 8))
                    continue

                if "ETag" in resp.headers:
                    self._etag_cache[url] = resp.headers["ETag"]
                if "Last-Modified" in resp.headers:
                    self._last_modified_cache[url] = resp.headers["Last-Modified"]

                return FetchResult(
                    url=resp.url,
                    status_code=resp.status_code,
                    content=resp.text,
                    content_type=resp.headers.get("Content-Type", ""),
                )
            except requests.RequestException as exc:
                last_err = f"{type(exc).__name__}: {exc}"
                if attempt < self.max_retries:
                    time.sleep(min(2**attempt, 8))

        return FetchResult(url=url, status_code=0, content="", content_type="", error=last_err or "Unknown network error")
