"""
From a company name to the text of its sustainability page.

A plain request reads the page, because that is all a small server can afford.
Some pages are only put together by a browser. They are opened in one when
Playwright is installed, as in requirements-dev.txt. A site that refuses the
plain request is left alone. Only the company's own website is read, so that
nobody else's words are taken for the company's.
"""
import asyncio
import ipaddress
import os
import re
import socket
import unicodedata
import zlib
from html.parser import HTMLParser
from urllib.parse import urlsplit

import httpx

from pack import load_pack, fill
from relevance import MIN_SIGNALS, check_relevance

try:
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None

_SEARCH = load_pack()["search"]

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; GreenCheck/1.0)", "Accept": "text/html", "Accept-Encoding": "gzip"}
PAGES_TO_READ = 3
PAGE_WITHIN = 20              # seconds, from the first request to the last byte
PAGE_MAX_BYTES = 3_000_000    # after unpacking
PAGE_MIN_CHARS = 500          # with less text than this, a browser may find more
TEXT_MAX_CHARS = 8000
SAYS_ENOUGH = 2 * MIN_SIGNALS # words about the topic, twice what a score needs


# ── The search ───────────────────────────────────────────────────────────────

async def _search_esg(company_name: str) -> list[dict] | None:
    """
    What the search found for the company's sustainability page. None when the
    search never ran: no key, or the request failed.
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
                    # PDFs can't be read here, and there are enough of them to
                    # fill the list. With one kind of file left out, a search
                    # for "H&M" finds other companies. "H and M" finds H&M.
                    "q": fill(_SEARCH["scrape_query"], company_name.replace("&", " and ")) + " -filetype:pdf",
                    "num": 10,
                },
                timeout=10,
            )
            res.raise_for_status()
            return res.json().get("organic", [])
    except Exception as e:
        print(f"Serper search failed: {e}")
        return None


# What companies add to their name in an address, as in hmgroup.com
ADDED = re.compile(r"(group|company|corp|inc|plc|global)$")
# Letters that become two in an address, as in mueller.de
IN_TWO = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "æ": "ae", "ø": "oe", "å": "aa"})


def _plain(name: str) -> str:
    """In small Latin letters without accents, as in an address, and without a leading "The"."""
    name = unicodedata.normalize("NFKD", name.casefold()).encode("ascii", "ignore").decode()
    return re.sub(r"^the\s+|['.]", "", name)


def _spellings(company_name: str) -> set[str]:
    """
    How an address may write the name: in one word, as marksandspencer, or with
    its first letters, as pg and jnj. Empty for a name without Latin letters.
    """
    spellings = set()
    for name in (_plain(company_name), _plain(company_name.casefold().translate(IN_TWO))):
        for joint in ("", "n", "and"):
            words = re.findall(r"[a-z0-9]+", re.sub(r"&|\band\b", f" {joint} ", name))
            spellings.add(ADDED.sub("", "".join(words)))
            if len(words) > 1:
                spellings.add("".join(word[0] for word in words))
    return spellings - {""}


def _host(url: str) -> str:
    """Empty for a broken address."""
    try:
        return urlsplit(url).hostname or ""
    except ValueError:
        return ""


def _site(url: str) -> str:
    """The name in an address: "adidas" for www.adidas-group.com."""
    registered = re.sub(r"(\.(co|com|org|net))?\.\w+$", "", _host(url)).rpartition(".")[2]
    return ADDED.sub("", registered.replace("-", ""))


def _own_site(url: str, spellings: set[str]) -> str | None:
    """The name in an address, or None when it isn't the company's."""
    ending = _host(url).rpartition(".")[2]
    if len(ending) > 2 and ending in spellings:                   # global.toyota
        return ending
    site = _site(url)
    alike = any(min(len(site), len(name)) > 3 and (site in name or name in site) for name in spellings)
    return site if alike or site in spellings else None


def _pages_to_read(results: list[dict], company_name: str) -> list[str]:
    """
    The results on the company's own website: those of the site that comes
    first in the search, then others, such as the one for another country.
    PDFs are left out: we can't read them here.
    """
    spellings = _spellings(company_name)
    urls = [url for url in dict.fromkeys(r["link"].partition("#")[0] for r in results if r.get("link"))    # each once
            if not url.partition("?")[0].lower().endswith(".pdf")]
    own = [(site, url) for url in urls if (site := _own_site(url, spellings))]
    short = re.match(r"[a-z0-9]{2,3}\b", _plain(company_name))
    if short and not own:
        # lg.com for LG Electronics. So short a name is easily somebody else's,
        # so it only counts when no other address fits
        own = [(short[0], url) for url in urls if _site(url) == short[0]]
    if not own:
        return []
    first_site, first = own[0]
    # Further down, a longer name is likely someone else: applemagazine.com isn't Apple
    own = [url for site, url in own if site in {first_site, *spellings}]
    return sorted(own, key=lambda url: _host(url) != _host(first))[:PAGES_TO_READ]


def _put_together(texts: dict[str, str | None]) -> tuple[str, list[str]]:
    """
    One text from the pages of a company, by address, and the addresses used.
    It starts with the first page that says enough about the topic, or else the
    one that says most. The others follow, if they say something about it and
    there is room. On one page alone, a label or a target is easily missed.
    """
    says = {url: check_relevance(text[:TEXT_MAX_CHARS])["signals"]
            for url, text in texts.items() if text and len(text) >= PAGE_MIN_CHARS}
    if not says:
        return "", []
    first = next((url for url in says if says[url] >= SAYS_ENOUGH), None) or max(says, key=says.get)
    content, used = texts[first], [first]
    for url in says:
        if url != first and says[url] >= MIN_SIGNALS and len(content) + PAGE_MIN_CHARS < TEXT_MAX_CHARS:
            content, used = f"{content}\n\n{texts[url]}", [*used, url]
    return content[:TEXT_MAX_CHARS], used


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

async def scrape(company_name: str) -> tuple[str | None, str | None, dict[str, str]]:
    """
    Find the company's sustainability pages and read them.

    Returns (content, reason, pages), with the text of each page by its address:
      (text, None, pages)               — at least one page was read. The text is
                                          put together from these
      (None, "search_failed", {})       — the search never ran: no key, or the
                                          request failed
      (None, "scraping_not_found", {})  — the search found no page of the company
      (None, "scraping_blocked", pages) — these refused, didn't answer or have no
                                          text
      (None, "scraping_failed", pages)  — our own browser didn't start

    Without a text there is no score. The previews in the search results don't
    make up for it: they are a few lines each, and a target that isn't in them
    looks as if there was none.
    """
    results = await _search_esg(company_name)
    if results is None:
        return None, "search_failed", {}

    pages = _pages_to_read(results, company_name)
    if not pages:
        found = dict.fromkeys(_host(r.get("link") or "") or "no address" for r in results)
        print(f"Scraper: no page of its own found for '{company_name}', only {', '.join(found) or 'nothing at all'}")
        return None, "scraping_not_found", {}

    texts = dict(zip(pages, await asyncio.gather(*(_read_page(url) for url in pages))))
    content, used = _put_together(texts)
    if content:
        print(f"Scraper: read {', '.join(used)} ({len(content)} chars)")
        return content, None, {url: texts[url] for url in used}

    reason = "scraping_blocked"
    # One that lets us in but has next to no text may need a browser
    answered = next((url for url, text in texts.items() if text is not None), None)
    if answered and async_playwright:
        try:
            text = await _read_in_browser(answered)
            if len(text) >= 50:
                print(f"Scraper: read {answered} in a browser ({len(text)} chars)")
                return text[:TEXT_MAX_CHARS], None, {answered: text}
        except Exception as e:
            print(f"Scraper: the browser didn't start — {e}")
            reason = "scraping_failed"
    return None, reason, dict.fromkeys(pages, "")
