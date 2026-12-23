"""
Where a visitor can check a finding.

The models have to name an article from the list for every finding. So they
name one for what the company itself says or leaves out, too. In 17 live reports
that happened 27 times and was wrong every time: IKEA's "big ambitions for 2030"
led to an article by Reuters. The code can look up where the words stand, so the
models no longer decide this.
"""
import re
from urllib.parse import quote as escape

from pack import load_pack
from quotes import quotes_in, stands_in, without_quotes, words

_PACK = load_pack()

ABOUT_NEWS = tuple(_PACK.get("flags_about_news", []))
TOPIC = tuple(_PACK["relevance"]["stems"])
# Words that a finding shares with its article. In those reports, a finding about
# news had at least three, and any other finding at most one with any article.
IN_COMMON = 2
# What the prompt calls all that was read of the company. The site knows the pages.
ALL_OF_IT = "Company Content"


def _telling(text: str) -> set[str]:
    """The words that show what a text is about. Short ones and those of the topic don't."""
    return {word for word in words(text).split()
            if (len(word) > 3 or word.isdigit()) and not word.startswith(TOPIC)}


def _text_of(article: dict) -> str:
    return " ".join(article.get(key) or "" for key in ("title", "org", "quote"))


def _is_named(article: dict, said: str) -> bool:
    """Whether a model's words name an article: by its number, or as in "Reuters article"."""
    return any(words(name) and stands_in(name, words(said))
               for name in (article.get(key) or "" for key in ("id", "org", "title", "url")))


def _link(url: str, text: str, quotes: list[str]) -> str:
    """
    A link that opens a page right at the quoted words and marks them:
    https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment/Text_fragments
    A browser that can't do that opens the page as usual. The words have to be
    spelled as on the page, and models like to use other hyphens.
    """
    found = (re.search(r"\W+".join(map(re.escape, words(quote).split())), text, re.IGNORECASE) for quote in quotes)
    marks = [f"text={escape(match[0], safe='').replace('-', '%2D')}" for match in found if match]
    return f"{url}#:~:{'&'.join(marks)}" if marks else url


def with_sources(findings: list[dict], company: str, pages: dict[str, str], articles: list[dict]) -> list[dict]:
    """
    The findings with their "source": numbers of articles and links to the
    company's pages, separated by "; ". `pages` has the text of each page that
    was read, by address. It is empty when someone gave us the text.

    Quoted words lead to where they stand. A finding about news also has the
    article that the model names. Another finding has it only if the two have
    words in common, as when the news is that a company lost its certificate.
    What is left is about all that was read of the company.
    """
    read = {url: words(text) for url, text in pages.items()}

    def source(finding: dict) -> str:
        text, said = finding.get("description") or "", str(finding.get("source") or "")
        about_news = finding.get("type") in ABOUT_NEWS
        named = [article for article in articles if _is_named(article, said)]
        if not about_news or len(named) > 1:        # "Reuters" can be two articles
            point = _telling(without_quotes(text)) - _telling(company)
            named = [article for article in named if len(point & _telling(_text_of(article))) >= IN_COMMON]
        quoted = {}
        for quote in quotes_in(text):
            url = next((url for url in read if stands_in(quote, read[url])), None)
            if url:
                quoted.setdefault(url, []).append(quote)
            else:
                named += [article for article in named + articles if stands_in(quote, words(_text_of(article)))][:1]
        places = [article["id"] for article in named] + [_link(url, pages[url], quoted[url]) for url in quoted]
        return "; ".join(dict.fromkeys(places or [said if about_news else ALL_OF_IT]))

    return [{**finding, "source": source(finding)} for finding in findings]
