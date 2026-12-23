"""
scrape(): which page is read, how, and why there is no text when there is none.

No request leaves this machine. The search and the pages are answered by a
stand-in, and so is the browser.
"""
import asyncio
import gzip
import json
import os
import sys
import tracemalloc
from contextlib import asynccontextmanager
from types import SimpleNamespace

import httpx
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import scraper  # noqa: E402
from scraper import scrape  # noqa: E402

PAGE = "https://acme.example/sustainability"
SENTENCE = "Our carbon emissions fell by a tenth. "
LONG = "<main><h1>Climate</h1>" + f"<p>{SENTENCE}</p>" * 30 + "</main>"
FULL = LONG.replace("Climate", "Climate, renewable energy, recycling and biodiversity")
MORE = FULL.replace("Climate", "Net zero, greenhouse gases, solar power, climate")

_AsyncClient = httpx.AsyncClient


def result(url):
    return {"title": "Climate at Acme", "snippet": SENTENCE * 4, "link": url}


def html(body, status=200, **headers):
    """An answer whose body still has to be fetched, as from a real website."""
    body = httpx.ByteStream(body.encode()) if isinstance(body, str) else body
    return httpx.Response(status, stream=body, headers={"content-type": "text/html; charset=utf-8", **headers})


@pytest.fixture
def web(monkeypatch):
    """`web.results` is what the search finds, `web.pages` what each address answers."""
    web = SimpleNamespace(results=[result(PAGE)], pages={}, asked=[], searched=[], in_browser=[])

    def answer(request):
        url = str(request.url)
        if request.url.host == "google.serper.dev":
            web.searched.append(json.loads(request.content)["q"])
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
    text, reason, pages = await scrape("Acme")
    assert (reason, pages) == (None, {PAGE: text}) and web.in_browser == []
    assert text.startswith("Climate\nOur carbon emissions fell by a tenth.\nOur carbon")


@pytest.mark.asyncio
async def test_menus_scripts_and_footers_are_left_out(web):
    web.pages[PAGE] = html(
        "<title>Tab</title><nav>Menu</nav><script>var a = '<p>code</p>'</script>"
        f"<div>We cut <b>CO<sub>2</sub></b>&nbsp;by&#32;half.</div>{LONG.replace('main', 'div')}<footer>Imprint</footer>")
    text, _, _ = await scrape("Acme")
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
    text, reason, pages = await scrape("Acme")
    assert (reason, pages) == (None, {second: text})
    assert web.asked == [PAGE, second]


@pytest.mark.asyncio
async def test_a_page_that_a_browser_puts_together(monkeypatch, web):
    with_browser(monkeypatch, web, text=SENTENCE * 4)
    web.pages[PAGE] = html("<div id=app></div>")
    text = (SENTENCE * 4).strip()
    assert await scrape("Acme") == (text, None, {PAGE: text})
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
    text, _, _ = await scrape("Acme")
    assert len(text) == scraper.TEXT_MAX_CHARS


# ── Whose page is read ───────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_the_search_leaves_out_files_we_cannot_read(web):
    await scrape("Acme")
    await scrape("H&M")          # with "&" and "-filetype" in one search, Google finds others
    assert web.searched == ["Acme sustainability -filetype:pdf", "H and M sustainability -filetype:pdf"]


@pytest.mark.asyncio
async def test_reports_as_pdf_do_not_hide_the_page_after_them(web):
    """What happened to IKEA and Toyota: PDFs came first, and no page was opened."""
    web.results = [result(f"https://acme.example/report-{year}.PDF") for year in range(2020, 2026)] + [result(PAGE)]
    web.pages[PAGE] = html(LONG)
    assert list((await scrape("Acme"))[2]) == [PAGE]


@pytest.mark.asyncio
async def test_what_others_write_is_never_taken_for_the_companys_page(web):
    others = ["https://sustainabilitymag.example/acme-sustainability", "https://www.wiki.example/Acme"]
    web.pages = {url: html(FULL) for url in others}
    web.results = [result(url) for url in others]
    assert await scrape("Acme") == (None, "scraping_not_found", {})
    assert web.asked == []


@pytest.mark.parametrize("company, url", [
    ("IKEA",               "https://www.ikea.com/global/en/our-business/sustainability/"),
    ("Toyota",             "https://global.toyota/en/sustainability/"),
    ("adidas",             "https://www.adidas-group.com/en/sustainability"),
    ("Unilever",           "https://www.unilever.co.uk/sustainability/"),
    ("Coca-Cola",          "https://www.coca-colacompany.com/about-us/environment"),
    ("Amazon",             "https://sustainability.aboutamazon.com/"),
    ("Singapore Airlines", "https://www.singaporeair.com/en_UK/sg/about-us/sustainability/"),
    ("Gap",                "https://www.gapinc.com/en-us/impact/impact-report"),
    ("Nestlé",             "https://www.nestle.com/sustainability"),
    ("L’Oréal",            "https://www.loreal.com/en/commitments-and-responsibilities/for-the-planet/"),
    ("McDonald’s",         "https://corporate.mcdonalds.com/our-planet.html"),
    ("H&M",                "https://hmgroup.com/sustainability/"),
    ("AT&T",               "https://sustainability.att.com/reports"),
    ("Marks & Spencer",    "https://corporate.marksandspencer.com/esg"),
    ("Procter and Gamble", "https://us.pg.com/environmental-sustainability/"),
    ("Johnson & Johnson",  "https://www.jnj.com/our-societal-impact/environmental-sustainability"),
    ("Apple Inc.",         "https://www.apple.com/environment/"),
    ("The Gap",            "https://www.gapinc.com/en-us/impact/impact-report"),
    ("LG Electronics",     "https://www.lg.com/global/sustainability"),
    ("E.ON SE",            "https://www.eon.com/en/about-us/sustainability.html"),
    ("Müller",             "https://www.mueller.de/unternehmen/nachhaltigkeit/"),
    ("Ørsted",             "https://orsted.com/en/sustainability"),
])
def test_the_companys_own_address(company, url):
    assert scraper._pages_to_read([result(url)], company) == [url]


@pytest.mark.parametrize("company, url", [
    ("Zara",      "https://directory.goodonyou.eco/brand/zara"),
    ("IKEA",      "https://relayto.com/showcase/ikea-sustainability-report"),
    ("H&M",       "https://hm.tumblr.com/sustainability"),
    ("H&M",       "https://www.hmrc.gov.uk/sustainability"),
    ("Johnson & Johnson",   "https://www.johnsoncontrols.com/corporate-sustainability"),
    ("Samsung Electronics", "https://www.naturvardsverket.se/klimat"),    # "se" is Sweden here
    ("Eco Wave Power",      "https://directory.goodonyou.eco/brand/wave"),
    ("資生堂",    "https://corp.shiseido.com/en/sustainability/"),          # can't be compared
])
def test_somebody_elses_address(company, url):
    assert scraper._pages_to_read([result(url)], company) == []


def test_a_longer_name_further_down_is_somebody_else():
    own = ["https://www.apple.com/environment/", "https://www.apple.com/environment/reports/"]
    results = [result(url) for url in (own[0], "https://applemagazine.com/apple-sustainability-strategy/", own[1])]
    assert scraper._pages_to_read(results, "Apple") == own


def test_a_short_name_counts_only_when_no_other_address_fits():
    """sc.com is a bank."""
    results = [result("https://www.sc.com/en/about/sustainability/"), result("https://www.scjohnson.com/en/environment")]
    assert scraper._pages_to_read(results, "SC Johnson") == ["https://www.scjohnson.com/en/environment"]


@pytest.mark.asyncio
async def test_a_broken_address_does_not_stop_the_search(web):
    web.pages[PAGE] = html(LONG)
    web.results = [result("https://[broken/climate"), result(PAGE)]
    assert list((await scrape("Acme"))[2]) == [PAGE]
    web.results.pop()
    assert await scrape("Acme") == (None, "scraping_not_found", {})


def test_a_page_that_is_found_twice_is_read_once():
    results = [result(PAGE), result(PAGE + "#climate"), result(PAGE), result("https://acme.example/climate")]
    assert scraper._pages_to_read(results, "Acme") == [PAGE, "https://acme.example/climate"]


def test_the_first_website_comes_before_those_of_other_countries():
    first, abroad, second = ("https://www.acme.com/planet", "https://www.acme.pl/planet", "https://www.acme.com/goals")
    assert scraper._pages_to_read([result(url) for url in (first, abroad, second)], "Acme") == [first, second, abroad]


# ── Which of its pages ───────────────────────────────────────────────────────

THREE = [PAGE, "https://acme.example/second", "https://acme.example/third"]
LONGER_THAN_THE_LIMIT = FULL.replace("</main>", f"<p>{SENTENCE}</p>" * 300 + "</main>")
NEARLY_THE_LIMIT = FULL.replace("</main>", f"<p>{SENTENCE}</p>" * 170 + "</main>")


@pytest.mark.asyncio
@pytest.mark.parametrize("texts, used", [
    ((FULL, MORE, FULL), [0, 1, 2]),          # starts with the first that says enough
    ((LONG, FULL, MORE), [1, 0, 2]),
    ((LONG, LONG, LONG), [0, 1, 2]),          # none says enough: with the first of those that say most
    ((LONG, "<p>Read our terms and conditions.</p>" * 30, LONG), [0, 2]),
    (("<p>We’re working on it. Please come back later.</p>" * 20, LONG, ""), [1]),
    ((LONGER_THAN_THE_LIMIT, FULL, FULL), [0]),                            # no room for more
    ((NEARLY_THE_LIMIT, FULL, FULL), [0]),                                 # a few lines wouldn't count as read
], ids=["all", "a better one first", "all alike", "one about something else", "only one", "one is long", "one is nearly as long"])
async def test_pages_that_say_something_are_put_together(web, texts, used):
    web.results = [result(url) for url in THREE]
    web.pages = {url: html(f"<h2>Page {n}</h2>{text}".replace("<main>", "").replace("</main>", ""))
                 for n, (url, text) in enumerate(zip(THREE, texts))}
    content, reason, pages = await scrape("Acme")
    assert (reason, list(pages)) == (None, [THREE[n] for n in used])
    assert content == "\n\n".join(pages.values())[:scraper.TEXT_MAX_CHARS]
    assert [line for line in content.splitlines() if line.startswith("Page ")] == [f"Page {n}" for n in used]
    assert len(content) <= scraper.TEXT_MAX_CHARS


@pytest.mark.asyncio
async def test_a_page_about_something_else_is_left_to_the_next_check(web):
    web.pages[PAGE] = html("<p>We repair bicycles in Hamburg.</p>" * 30)
    text, reason, pages = await scrape("Acme")
    assert text.startswith("We repair bicycles") and (reason, pages) == (None, {PAGE: text})


@pytest.mark.asyncio
async def test_pages_are_read_side_by_side(web):
    """One that doesn't answer must not make the others wait."""
    second_is_read = asyncio.Event()

    class First(httpx.AsyncByteStream):
        async def __aiter__(self):
            await asyncio.wait_for(second_is_read.wait(), 5)
            yield FULL.encode()

    class Second(httpx.AsyncByteStream):
        async def __aiter__(self):
            second_is_read.set()
            yield b"<p>later</p>"

    second = "https://acme.example/second"
    web.results = [result(PAGE), result(second)]
    web.pages = {PAGE: html(First()), second: html(Second())}
    assert list((await asyncio.wait_for(scrape("Acme"), 10))[2]) == [PAGE]


# ── Why there is no text ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_search_that_never_ran_is_not_a_missing_page(monkeypatch, web):
    web.results = httpx.ConnectError("refused")
    assert await scrape("Acme") == (None, "search_failed", {})
    monkeypatch.setenv("SERPER_API_KEY", "")
    assert await scrape("Acme") == (None, "search_failed", {})


@pytest.mark.asyncio
async def test_search_without_a_result_is_not_found(web):
    web.results = []
    assert await scrape("Acme") == (None, "scraping_not_found", {})


@pytest.mark.asyncio
@pytest.mark.parametrize("page", [
    html("Access Denied. " * 90, 403),
    html("<div id=app></div>"),                                   # needs a browser
    html(f"<p>{SENTENCE}</p><p>Please turn on JavaScript.</p>"),
    httpx.Response(200, content=b"%PDF", headers={"content-type": "application/pdf"}),
    httpx.ReadTimeout("too slow"),
])
async def test_the_previews_do_not_stand_in_for_a_page_without_text(web, page):
    """A target that isn't in those few lines would look as if there was none."""
    second = "https://acme.example/climate"
    web.results = [result(PAGE), result(second), result("https://news.example/acme")]
    web.pages[PAGE] = page
    assert await scrape("Acme") == (None, "scraping_blocked", {PAGE: "", second: ""})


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
    assert await scrape("Acme") == (None, reason, {PAGE: ""})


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
