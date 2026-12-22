"""
scrape(): which page is read, how, and why there is no text when there is none.

No request leaves this machine. The search and the pages are answered by a
stand-in, and so is the browser.
"""
import asyncio
import gzip
import os
import sys
import tracemalloc
from contextlib import asynccontextmanager
from types import SimpleNamespace

import httpx
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import scraper  # noqa: E402
from scraper import SNIPPET_FALLBACK, scrape  # noqa: E402

PAGE = "https://acme.example/sustainability"
SENTENCE = "Our emissions fell by a tenth. "
LONG = "<main><h1>Climate</h1>" + f"<p>{SENTENCE}</p>" * 30 + "</main>"

_AsyncClient = httpx.AsyncClient


def result(url, snippet="s" * 80):
    return {"title": "Result", "snippet": snippet, "link": url}


def html(body, status=200, **headers):
    """An answer whose body still has to be fetched, as from a real website."""
    body = httpx.ByteStream(body.encode()) if isinstance(body, str) else body
    return httpx.Response(status, stream=body, headers={"content-type": "text/html; charset=utf-8", **headers})


@pytest.fixture
def web(monkeypatch):
    """`web.results` is what the search finds, `web.pages` what each address answers."""
    web = SimpleNamespace(results=[result(PAGE)], pages={}, asked=[], in_browser=[])

    def answer(request):
        url = str(request.url)
        if request.url.host == "google.serper.dev":
            if isinstance(web.results, Exception):
                raise web.results
            return httpx.Response(200, json={"organic": web.results})
        web.asked.append(url)
        page = web.pages.get(url, httpx.Response(404))
        if isinstance(page, Exception):
            raise page
        return page

    async def every_address_is_public(request):
        return None

    monkeypatch.setenv("SERPER_API_KEY", "test")
    monkeypatch.setattr(scraper.httpx, "AsyncClient",
                        lambda **options: _AsyncClient(transport=httpx.MockTransport(answer), **options))
    monkeypatch.setattr(scraper, "_public_only", every_address_is_public)
    monkeypatch.setattr(scraper, "async_playwright", None)
    return web


def with_browser(monkeypatch, web, text="", status=200, start_error=None, load_error=None):
    async def step(error=None, result=None):
        if error:
            raise error
        return result

    def goto(url, **options):
        web.in_browser.append(url)
        return step(load_error, SimpleNamespace(status=status))

    page = SimpleNamespace(goto=goto, wait_for_timeout=lambda ms: step(),
                           inner_text=lambda selector: step(result=text))
    browser = SimpleNamespace(new_page=lambda **options: step(result=page), close=lambda: step())
    chromium = SimpleNamespace(launch=lambda **options: step(start_error, browser))

    @asynccontextmanager
    async def playwright():
        yield SimpleNamespace(chromium=chromium)

    monkeypatch.setattr(scraper, "async_playwright", playwright)


# ── What is read ─────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_a_page_is_read_without_a_browser(monkeypatch, web):
    with_browser(monkeypatch, web, text="never used")
    web.pages[PAGE] = html(LONG)
    text, reason = await scrape("Acme")
    assert reason is None and web.in_browser == []
    assert text.startswith("Climate\nOur emissions fell by a tenth.\nOur emissions")


@pytest.mark.asyncio
async def test_menus_scripts_and_footers_are_left_out(web):
    web.pages[PAGE] = html(
        "<title>Tab</title><nav>Menu</nav><script>var a = '<p>code</p>'</script>"
        f"<div>We cut <b>CO<sub>2</sub></b>&nbsp;by&#32;half.</div>{LONG.replace('main', 'div')}<footer>Imprint</footer>")
    text, _ = await scrape("Acme")
    assert text.startswith("We cut CO2 by half.\nClimate\n")
    assert not any(word in text for word in ("Tab", "Menu", "code", "Imprint"))


@pytest.mark.asyncio
async def test_text_outside_main_counts_when_main_is_empty(web):
    web.pages[PAGE] = html(f"<main></main>{LONG.replace('main', 'div')}")
    assert (await scrape("Acme"))[0].startswith("Climate")


@pytest.mark.asyncio
async def test_another_page_of_the_same_website_is_tried_but_no_other_website(web):
    second, elsewhere = "https://acme.example/climate", "https://news.example/acme-sustainability"
    web.results = [result("https://acme.example/sustainability-report.pdf"), result(elsewhere), result(PAGE), result(second)]
    web.pages = {PAGE: html("Forbidden", 403), second: html(LONG), elsewhere: html(LONG)}
    assert (await scrape("Acme"))[1] is None
    assert web.asked == [PAGE, second]


@pytest.mark.asyncio
async def test_a_page_that_a_browser_puts_together(monkeypatch, web):
    with_browser(monkeypatch, web, text=SENTENCE * 4)
    web.pages[PAGE] = html("<div id=app></div>")
    assert await scrape("Acme") == ((SENTENCE * 4).strip(), None)
    assert web.in_browser == [PAGE]


@pytest.mark.asyncio
async def test_a_site_that_refuses_is_not_asked_again_with_a_browser(monkeypatch, web):
    with_browser(monkeypatch, web, text=SENTENCE * 40)
    web.pages[PAGE] = html("Access Denied", 403)
    assert (await scrape("Acme"))[1] == "scraping_blocked"
    assert web.in_browser == []


@pytest.mark.asyncio
async def test_a_very_long_page_is_cut(web):
    web.pages[PAGE] = html(f"<p>{SENTENCE}</p>" * 200_000)
    text, _ = await scrape("Acme")
    assert len(text) == scraper.TEXT_MAX_CHARS


# ── Why there is no text ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_search_that_never_ran_is_not_a_missing_page(monkeypatch, web):
    web.results = httpx.ConnectError("refused")
    assert await scrape("Acme") == (None, "search_failed")
    monkeypatch.setenv("SERPER_API_KEY", "")
    assert await scrape("Acme") == (None, "search_failed")


@pytest.mark.asyncio
async def test_search_without_a_result_is_not_found(web):
    web.results = []
    assert await scrape("Acme") == (None, "scraping_not_found")


@pytest.mark.asyncio
@pytest.mark.parametrize("page", [
    html("Access Denied. " * 90, 403),
    html("<div id=app></div>"),                                   # needs a browser
    httpx.Response(200, content=b"%PDF", headers={"content-type": "application/pdf"}),
    httpx.ReadTimeout("too slow"),
])
async def test_a_page_without_text_gives_way_to_the_previews(web, page):
    web.pages[PAGE] = page
    assert await scrape("Acme") == (None, "scraping_blocked")     # one preview is too thin

    web.results = [result(PAGE)] * 5
    content, marker = await scrape("Acme")
    assert marker == SNIPPET_FALLBACK and content.count("Result: ") == 5


@pytest.mark.asyncio
@pytest.mark.parametrize("browser, reason", [
    ({"start_error": RuntimeError("no browser")}, "scraping_failed"),
    ({"load_error": RuntimeError("timeout")},     "scraping_blocked"),
    ({"text": SENTENCE * 9, "status": 403},       "scraping_blocked"),
    ({"text": " \n "},                            "scraping_blocked"),
])
async def test_what_the_browser_can_run_into(monkeypatch, web, browser, reason):
    with_browser(monkeypatch, web, **browser)
    web.pages[PAGE] = html("<div id=app></div>")
    assert await scrape("Acme") == (None, reason)


@pytest.mark.asyncio
async def test_a_packed_page_is_read(web):
    web.pages[PAGE] = html(httpx.ByteStream(gzip.compress(LONG.encode())), **{"content-encoding": "gzip"})
    assert SENTENCE.strip() in await scraper._read_page(PAGE)


@pytest.mark.asyncio
async def test_a_small_answer_cannot_fill_the_memory():
    packed = gzip.compress(b"a" * 60_000_000)
    tracemalloc.start()
    try:
        page = await scraper._unpacked(html(httpx.ByteStream(packed), **{"content-encoding": "gzip"}))
        most = tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()
    assert len(page) == scraper.PAGE_MAX_BYTES
    assert most < 5 * scraper.PAGE_MAX_BYTES


@pytest.mark.asyncio
@pytest.mark.parametrize("packing", ["gzip, gzip", "br"])
async def test_a_page_packed_in_another_way_is_left_alone(web, packing):
    web.pages[PAGE] = html(LONG, **{"content-encoding": packing})
    assert await scraper._read_page(PAGE) is None


@pytest.mark.asyncio
async def test_a_page_that_never_ends_is_left(monkeypatch, web):
    class Drip(httpx.AsyncByteStream):
        async def __aiter__(self):
            while True:
                yield b"."
                await asyncio.sleep(0.01)

    monkeypatch.setattr(scraper, "PAGE_WITHIN", 0.1)
    web.pages[PAGE] = html(Drip())
    assert await asyncio.wait_for(scraper._read_page(PAGE), 5) is None


@pytest.mark.asyncio
async def test_a_page_cannot_send_us_into_our_own_network(monkeypatch, web):
    monkeypatch.undo()                                            # with the real check
    inside = "http://127.0.0.1:8001/relay"
    asked = []

    def answer(request):
        asked.append(str(request.url))
        return httpx.Response(302, headers={"location": inside})

    monkeypatch.setattr(scraper.httpx, "AsyncClient",
                        lambda **options: _AsyncClient(transport=httpx.MockTransport(answer), **options))
    assert await scraper._read_page("http://93.184.215.14/") is None
    assert asked == ["http://93.184.215.14/"]
