"""
From a company name to the text of its sustainability page.

A plain request reads the page, because that is all a small server can afford.
Some pages are only put together by a browser. They are opened in one when
Playwright is installed, as in requirements-dev.txt. A site that refuses the
plain request is left alone.
"""
import asyncio
import ipaddress
import os
import socket
import zlib
from html.parser import HTMLParser
from urllib.parse import urlsplit

import httpx

from pack import load_pack, fill

try:
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None

_SEARCH = load_pack()["search"]
# Domain keywords for URL/result triage travel with the pack (ARCH-1).
ESG_KEYWORDS = list(_SEARCH["triage_keywords"])

# Snippet fallback threshold: combined organic snippets must reach this length
# to be considered a usable degraded content source. Below it, we keep the
# scraping_blocked path so the manual-input UI is still triggered (the snippet
# state must never mask the blocked state, see wiki 03/10).
SNIPPET_MIN_CHARS = 200

# Degraded-success marker. Returned *alongside content* (content is not None):
# the pipeline continues to a completed report, and the frontend shows an
# honest "based on search snippets" banner. Sits BESIDE scraping_blocked /
# scraping_not_found — it never replaces them.
SNIPPET_FALLBACK = "scraping_snippet_fallback"

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; GreenCheck/1.0)", "Accept": "text/html", "Accept-Encoding": "gzip"}
PAGES_TO_TRY = 3
PAGE_WITHIN = 20              # seconds, from the first request to the last byte
PAGE_MAX_BYTES = 3_000_000    # after unpacking
PAGE_MIN_CHARS = 500          # with less text than this, a browser may find more
TEXT_MAX_CHARS = 8000


# ── The search ───────────────────────────────────────────────────────────────

async def _search_esg(company_name: str) -> list[dict] | None:
    """
    What the search found for the company's sustainability page. The previews
    of the results can stand in for a page that can't be read.
    None when the search never ran: no key, or the request failed.
    """
    api_key = os.environ.get("SERPER_API_KEY")
    if not api_key:
        print("Serper: no API key configured")
        return None

    try:
        async with httpx.AsyncClient() as client:
            res = await client.post(
                "https://google.serper.dev/search",
                headers={
                    "X-API-KEY": api_key,
                    "Content-Type": "application/json",
                },
                json={
                    "q": fill(_SEARCH["scrape_query"], company_name),
                    "num": 10,
                },
                timeout=10,
            )
            res.raise_for_status()
            return res.json().get("organic", [])
    except Exception as e:
        print(f"Serper search failed: {e}")
        return None


def _pages_to_read(results: list[dict]) -> list[str]:
    """
    The first result that looks like a sustainability page, or else simply the
    first, and after it more results from the same website. Another website
    would be someone else's words. PDFs are left out: we can't read them here.
    """
    urls = [r["link"] for r in results if r.get("link")]
    best = next((u for u in urls if any(kw in u.lower() for kw in ESG_KEYWORDS)), None) or next(iter(urls), None)
    if not best:
        return []
    site = urlsplit(best).hostname
    same_site = [best] + [u for u in urls if u != best and urlsplit(u).hostname == site]
    return [u for u in same_site if not urlsplit(u).path.lower().endswith(".pdf")][:PAGES_TO_TRY]


# ── The page ─────────────────────────────────────────────────────────────────

class _PageText(HTMLParser):
    """The text of a page, line by line, without scripts, menus and footers."""

    LEFT_OUT = {"title", "script", "style", "noscript", "template", "svg", "nav", "footer", "button", "select"}
    INLINE = {"a", "abbr", "b", "cite", "code", "em", "i", "mark", "q", "small", "span", "strong", "sub", "sup", "time", "u"}

    def __init__(self):
        super().__init__()
        self.everything, self.main = [], []
        self._left_out, self._in_main = 0, 0

    def handle_starttag(self, tag, attrs):
        self._left_out += tag in self.LEFT_OUT
        self._in_main += tag == "main"
        self._break_line(tag)

    def handle_endtag(self, tag):
        self._break_line(tag)
        self._left_out = max(0, self._left_out - (tag in self.LEFT_OUT))
        self._in_main = max(0, self._in_main - (tag == "main"))

    def handle_data(self, data):
        if self._left_out:
            return
        self.everything.append(data)
        if self._in_main:
            self.main.append(data)

    def _break_line(self, tag):
        if tag not in self.INLINE:
            self.handle_data("\n")

    def text(self) -> str:
        """What stands in <main>, or everything when that is next to nothing."""
        main = _tidy("".join(self.main))
        return main if len(main) >= PAGE_MIN_CHARS else _tidy("".join(self.everything))


def _tidy(text: str) -> str:
    lines = (" ".join(line.split()) for line in text.splitlines())
    return "\n".join(line for line in lines if line)


async def _public_only(request: httpx.Request):
    """A page may send us on, but never to an address inside our own network."""
    found = await asyncio.get_running_loop().getaddrinfo(
        request.url.host, request.url.port or 443, type=socket.SOCK_STREAM)
    if not all(ipaddress.ip_address(address[4][0]).is_global for address in found):
        raise httpx.RequestError("not a public address", request=request)


async def _unpacked(response: httpx.Response) -> bytearray:
    """
    The first PAGE_MAX_BYTES of an answer. A few hundred bytes can unpack to more
    than a small server has memory, so it never unpacks more than it keeps.
    """
    packing = response.headers.get("content-encoding", "identity").lower()
    if packing not in ("gzip", "identity"):
        raise ValueError(f"packed with {packing}, which we didn't ask for")
    gzip = zlib.decompressobj(zlib.MAX_WBITS | 16) if packing == "gzip" else None
    page = bytearray()
    async for part in response.aiter_raw():
        room = PAGE_MAX_BYTES - len(page)
        page += gzip.decompress(part, room) if gzip else part[:room]
        if len(page) == PAGE_MAX_BYTES:
            break
    return page


async def _read_page(url: str) -> str | None:
    """The page's text, which may be empty. None when it didn't answer, refused or is no page."""
    try:
        async with (
            asyncio.timeout(PAGE_WITHIN),
            httpx.AsyncClient(headers=HEADERS, timeout=10, follow_redirects=True,
                              event_hooks={"request": [_public_only]}) as client,
            client.stream("GET", url) as response,
        ):
            # A page that turns us away has text as well, such as "Access Denied"
            if response.status_code >= 400 or "html" not in response.headers.get("content-type", ""):
                print(f"Scraper: {url} answered {response.status_code}")
                return None
            page = await _unpacked(response)
            reader = _PageText()
            reader.feed(page.decode(response.encoding or "utf-8", errors="replace"))
            return reader.text()
    except Exception as e:
        print(f"Scraper: couldn't read {url} — {type(e).__name__}: {e}")
        return None


async def _read_in_browser(url: str) -> str:
    """The text of a page that needs a browser. Raises when the browser doesn't start."""
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        try:
            page = await browser.new_page(user_agent=HEADERS["User-Agent"])
            response = await page.goto(url, timeout=20000, wait_until="domcontentloaded")
            if response is not None and response.status >= 400:
                return ""
            await page.wait_for_timeout(3000)
            return _tidy(await page.inner_text("body"))
        except Exception as e:
            print(f"Scraper: the browser couldn't read {url} — {e}")
            return ""
        finally:
            await browser.close()


# ── Both together ────────────────────────────────────────────────────────────

def _assemble_snippet_content(company_name: str, results: list[dict]) -> str | None:
    """
    Degraded content source: join the organic snippets Serper already returned.
    Used only when no page could be read. Returns None when the combined
    snippets are too thin to analyse honestly (< SNIPPET_MIN_CHARS).
    """
    parts = []
    for r in results:
        snippet = (r.get("snippet") or "").strip()
        title   = (r.get("title") or "").strip()
        if snippet:
            parts.append(f"{title}: {snippet}" if title else snippet)
    if not parts:
        return None
    content = (
        f"[Search-snippet digest for {company_name} — full page was inaccessible; "
        f"the following are search result excerpts]\n\n" + "\n\n".join(parts)
    )
    if len(content) < SNIPPET_MIN_CHARS:
        return None
    return content[:TEXT_MAX_CHARS]


async def scrape(company_name: str) -> tuple[str | None, str | None]:
    """
    Find the company's sustainability page and read it.

    Returns (content, reason):
      (text, None)                        — a page was read
      (text, "scraping_snippet_fallback") — no text from a page, but Serper
                                            snippets were enough to continue
                                            (degraded)
      (None, "search_failed")             — the search never ran: no key, or
                                            the request failed
      (None, "scraping_not_found")        — the search ran, but found no page
      (None, "scraping_blocked")          — page blocked, refused or empty AND
                                            snippets too thin → manual-input UI path
      (None, "scraping_failed")           — our own browser didn't start AND
                                            snippets too thin
    """
    results = await _search_esg(company_name)
    if results is None:
        return None, "search_failed"
    if not any(r.get("link") for r in results):
        print(f"Scraper: no page found for '{company_name}'")
        return None, "scraping_not_found"

    pages = _pages_to_read(results)
    answered = None
    for url in pages:
        text = await _read_page(url)
        if text and len(text) >= PAGE_MIN_CHARS:
            print(f"Scraper: read {url} ({len(text)} chars)")
            return text[:TEXT_MAX_CHARS], None
        if text is not None and answered is None:
            answered = url          # it lets us in, but has next to no text

    reason = "scraping_blocked"
    if answered and async_playwright:
        try:
            text = await _read_in_browser(answered)
            if len(text) >= 50:
                print(f"Scraper: read {answered} in a browser ({len(text)} chars)")
                return text[:TEXT_MAX_CHARS], None
        except Exception as e:
            print(f"Scraper: the browser didn't start — {e}")
            reason = "scraping_failed"
    return _snippet_or_blocked(company_name, results, reason)


def _snippet_or_blocked(company_name: str, organic_results: list[dict],
                        reason: str = "scraping_blocked") -> tuple[str | None, str]:
    """Blocked path: try the snippet digest first; fall back to the reason."""
    snippet_content = _assemble_snippet_content(company_name, organic_results)
    if snippet_content:
        print(f"Scraper: snippet fallback for '{company_name}' "
              f"({len(snippet_content)} chars from search excerpts)")
        return snippet_content, SNIPPET_FALLBACK
    return None, reason
