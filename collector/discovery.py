"""Pluggable search-provider adapters, sitemap inspection, and new source discovery."""

from __future__ import annotations

import os
import xml.etree.ElementTree as ET
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import List, Optional
from urllib.parse import urlparse

import requests

from collector.models import SourceConfig
from collector.scraper import PoliteScraper
from collector.validator import is_safe_http_url

CREDIBLE_INDIAN_DOMAINS = (".ac.in", ".edu.in", ".res.in", ".gov.in", ".ernet.in", ".org.in", "ieee.org", "acm.org")


@dataclass
class SearchHit:
    title: str
    url: str
    snippet: str
    provider: str


class SearchProvider(ABC):
    """Abstract base class for pluggable search API adapters."""

    name: str = "base"

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True if required environment credentials are set."""

    @abstractmethod
    def search(self, query: str, max_results: int = 10) -> List[SearchHit]:
        """Execute a search API query and return structured hits."""


class GoogleCustomSearchAdapter(SearchProvider):
    """Google Programmable Search JSON API adapter (GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX)."""

    name = "google_cse"

    def __init__(self, timeout: int = 15) -> None:
        self.api_key = os.getenv("GOOGLE_CSE_API_KEY", "").strip()
        self.cx = os.getenv("GOOGLE_CSE_CX", "").strip()
        self.timeout = timeout

    def is_configured(self) -> bool:
        return bool(self.api_key and self.cx)

    def search(self, query: str, max_results: int = 10) -> List[SearchHit]:
        if not self.is_configured():
            return []
        url = "https://www.googleapis.com/customsearch/v1"
        params = {"key": self.api_key, "cx": self.cx, "q": query, "num": min(max_results, 10), "gl": "in"}
        try:
            resp = requests.get(url, params=params, timeout=self.timeout)
            resp.raise_for_status()
            data = resp.json()
        except requests.RequestException:
            return []

        hits: List[SearchHit] = []
        for item in data.get("items", []):
            link = item.get("link", "")
            if is_safe_http_url(link):
                hits.append(
                    SearchHit(
                        title=item.get("title", ""),
                        url=link,
                        snippet=item.get("snippet", ""),
                        provider=self.name,
                    )
                )
        return hits


class SerpApiAdapter(SearchProvider):
    """SerpAPI adapter (SERPAPI_API_KEY)."""

    name = "serpapi"

    def __init__(self, timeout: int = 15) -> None:
        self.api_key = os.getenv("SERPAPI_API_KEY", "").strip()
        self.timeout = timeout

    def is_configured(self) -> bool:
        return bool(self.api_key)

    def search(self, query: str, max_results: int = 10) -> List[SearchHit]:
        if not self.is_configured():
            return []
        url = "https://serpapi.com/search.json"
        params = {"q": query, "api_key": self.api_key, "gl": "in", "hl": "en", "num": min(max_results, 10)}
        try:
            resp = requests.get(url, params=params, timeout=self.timeout)
            resp.raise_for_status()
            data = resp.json()
        except requests.RequestException:
            return []

        hits: List[SearchHit] = []
        for item in data.get("organic_results", []):
            link = item.get("link", "")
            if is_safe_http_url(link):
                hits.append(
                    SearchHit(
                        title=item.get("title", ""),
                        url=link,
                        snippet=item.get("snippet", ""),
                        provider=self.name,
                    )
                )
        return hits


class BraveSearchAdapter(SearchProvider):
    """Brave Web Search API adapter (BRAVE_SEARCH_API_KEY)."""

    name = "brave_search"

    def __init__(self, timeout: int = 15) -> None:
        self.api_key = os.getenv("BRAVE_SEARCH_API_KEY", "").strip()
        self.timeout = timeout

    def is_configured(self) -> bool:
        return bool(self.api_key)

    def search(self, query: str, max_results: int = 10) -> List[SearchHit]:
        if not self.is_configured():
            return []
        url = "https://api.search.brave.com/res/v1/web/search"
        headers = {"X-Subscription-Token": self.api_key, "Accept": "application/json"}
        params = {"q": query, "count": min(max_results, 10), "country": "IN"}
        try:
            resp = requests.get(url, headers=headers, params=params, timeout=self.timeout)
            resp.raise_for_status()
            data = resp.json()
        except requests.RequestException:
            return []

        hits: List[SearchHit] = []
        for item in data.get("web", {}).get("results", []):
            link = item.get("url", "")
            if is_safe_http_url(link):
                hits.append(
                    SearchHit(
                        title=item.get("title", ""),
                        url=link,
                        snippet=item.get("description", ""),
                        provider=self.name,
                    )
                )
        return hits


class BingSearchAdapter(SearchProvider):
    """Bing Web Search API adapter (BING_SEARCH_API_KEY)."""

    name = "bing_search"

    def __init__(self, timeout: int = 15) -> None:
        self.api_key = os.getenv("BING_SEARCH_API_KEY", "").strip()
        self.timeout = timeout

    def is_configured(self) -> bool:
        return bool(self.api_key)

    def search(self, query: str, max_results: int = 10) -> List[SearchHit]:
        if not self.is_configured():
            return []
        url = "https://api.bing.microsoft.com/v7.0/search"
        headers = {"Ocp-Apim-Subscription-Key": self.api_key}
        params = {"q": query, "count": min(max_results, 10), "mkt": "en-IN"}
        try:
            resp = requests.get(url, headers=headers, params=params, timeout=self.timeout)
            resp.raise_for_status()
            data = resp.json()
        except requests.RequestException:
            return []

        hits: List[SearchHit] = []
        for item in data.get("webPages", {}).get("value", []):
            link = item.get("url", "")
            if is_safe_http_url(link):
                hits.append(
                    SearchHit(
                        title=item.get("name", ""),
                        url=link,
                        snippet=item.get("snippet", ""),
                        provider=self.name,
                    )
                )
        return hits


def get_configured_providers() -> List[SearchProvider]:
    """Return all search providers whose API credentials are present in environment variables."""
    candidates: List[SearchProvider] = [
        GoogleCustomSearchAdapter(),
        SerpApiAdapter(),
        BraveSearchAdapter(),
        BingSearchAdapter(),
    ]
    return [p for p in candidates if p.is_configured()]


def inspect_sitemap_for_events(sitemap_url: str, scraper: PoliteScraper, max_urls: int = 15) -> List[str]:
    """Parse an XML sitemap and return URLs likely pointing to academic events/workshops/conferences."""
    res = scraper.fetch(sitemap_url)
    if res.error or not res.content:
        return []
    try:
        root = ET.fromstring(res.content)
    except ET.ParseError:
        return []

    event_cues = ("event", "conference", "workshop", "fdp", "sttp", "seminar", "symposium", "training", "cfp")
    urls: List[str] = []
    for loc in root.iter():
        if loc.tag.endswith("loc") and loc.text:
            candidate = loc.text.strip()
            if is_safe_http_url(candidate) and any(cue in candidate.lower() for cue in event_cues):
                urls.append(candidate)
                if len(urls) >= max_urls:
                    break
    return urls


def build_discovered_sources(
    hits: List[SearchHit],
    existing_urls: set[str],
) -> List[SourceConfig]:
    """Convert credible Indian academic search hits into temporary SourceConfig items for extraction."""
    discovered: List[SourceConfig] = []
    seen: set[str] = set(existing_urls)

    for hit in hits:
        if hit.url in seen:
            continue
        host = (urlparse(hit.url).hostname or "").lower()
        is_indian_acad = any(host.endswith(suffix) for suffix in CREDIBLE_INDIAN_DOMAINS)
        priority = 8 if is_indian_acad else 4
        inst_type = "Research Institute" if ".res.in" in host else ("Government" if ".gov.in" in host else "Other")
        source_id = f"discovered-{abs(hash(hit.url)) % 10_000_000}"
        discovered.append(
            SourceConfig(
                id=source_id,
                name=hit.title[:90] or host,
                url=hit.url,
                category="Auto-Discovered",
                institution_type=inst_type,
                discovery_method="html",
                state="All India",
                enabled=True,
                official_priority=priority,
            )
        )
        seen.add(hit.url)
    return discovered
