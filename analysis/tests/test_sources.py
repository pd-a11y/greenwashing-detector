"""
A visitor who opens the source of a finding has to see there what it is about.
The models can't be asked for it: in 17 live reports, every article that they
named for a company's own words was the wrong one, 27 out of 27.
"""
import os
import sys
import time

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from sources import ALL_OF_IT, with_sources  # noqa: E402

GOALS, NEXT = "https://www.acme.example/goals", "https://www.acme.example/next?a=1&b=2"
PAGES = {
    GOALS: "Our goals\nWe have big ambitions for 2030.\nWe are committed to time-bound targets, R&D and more.",
    NEXT: "What comes next\nWe are committed to planting trees.\nWe’ll be climate positive by 2040.",
}
ARTICLES = [
    {"id": "E-01", "org": "Reuters", "title": "Inside Acme’s quest for sustainable wood", "url": "https://news.example/1",
     "quote": "Losing forests is like having holes in the walls of your house."},
    {"id": "E-02", "org": "ESG Today", "title": "Acme loses its B Corp certification", "url": "https://news.example/2",
     "quote": "The auditors called its “planet hero” campaign misleading."},
]


def source(description, named="E-01", type="Greenwashing Language", pages=PAGES, articles=ARTICLES, company="Acme"):
    [finding] = with_sources([{"type": type, "description": description, "source": named, "severity": "low"}],
                             company, pages, articles)
    assert (finding["description"], finding["severity"]) == (description, "low")
    return finding["source"]


# ── Quoted words ─────────────────────────────────────────────────────────────

@pytest.mark.parametrize("description, leads_to", [
    ('Vague aims like "big ambitions for 2030".', f"{GOALS}#:~:text=big%20ambitions%20for%202030"),
    # On both pages: the first one will do
    ('It is "committed to" much.', f"{GOALS}#:~:text=committed%20to"),
    ('It wants to be "Climate Positive."', f"{NEXT}#:~:text=climate%20positive"),
    # Two quotes from one page, and from two
    ('It has "big ambitions" and is "committed to" much.', f"{GOALS}#:~:text=big%20ambitions&text=committed%20to"),
    ('It has "big ambitions" and is "planting trees".',
     f"{GOALS}#:~:text=big%20ambitions; {NEXT}#:~:text=planting%20trees"),
])
def test_quoted_words_lead_to_the_page_where_they_stand(description, leads_to):
    assert source(description) == leads_to


@pytest.mark.parametrize("quote, spelled", [
    ("time‑bound targets", "time%2Dbound%20targets"),       # with the hyphen that the models like
    ("We'll be climate positive", "We%E2%80%99ll%20be%20climate%20positive"),
    ("targets, R&D and more", "targets%2C%20R%26D%20and%20more"),
])
def test_the_link_has_the_words_as_they_are_spelled_on_the_page(quote, spelled):
    """Otherwise a browser doesn't find them. "-", "&" and "," have a meaning of their own in such a link."""
    assert source(f'It says "{quote}".').partition("#:~:text=")[2] == spelled


def test_the_page_still_opens_when_the_words_are_spelled_too_differently():
    assert source('It cut "40%" of it.', pages={GOALS: "We cut 40 percent."}) == GOALS


def test_words_from_an_article_lead_to_that_article():
    assert source('It ran ads such as "planet hero".') == "E-02"
    assert source('It is "committed to" being a "planet hero".') == f"E-02; {GOALS}#:~:text=committed%20to"
    # The article that the model names comes first, and stays when the news are what the finding is about
    both = [{**ARTICLES[1], "id": "E-03"}, *ARTICLES]
    assert source('Auditors looked at "planet hero".', "E-02", "Negative News", articles=both) == "E-02"
    assert source('Auditors looked at "planet hero".', "E-01", "Negative News") == "E-01; E-02"


def test_words_that_are_said_to_be_missing_lead_nowhere():
    assert source('It gives no "Scope 3" data.') == ALL_OF_IT


# ── Findings without a quote ─────────────────────────────────────────────────

@pytest.mark.parametrize("named", ["E-01", "E-02", "Reuters article", "Acme Sustainability Page", "None", "", None])
def test_what_the_company_leaves_out_is_about_all_that_was_read(named):
    """Even if one of the words is in the article: E-02 is about auditors."""
    assert source("Acme names no independent auditors.", named, "Lack of Certification") == ALL_OF_IT


def test_an_article_stays_when_it_is_what_the_finding_is_about():
    lost = "Acme lost its B Corp certification."
    assert source(lost, "E-02", "Lack of Certification") == "E-02"
    # The company's name, the topic and what is in quotation marks prove nothing
    article = [{"id": "E-01", "org": "Reuters", "title": "Harbour Lines on climate and sustainability", "url": "", "quote": "Planting trees"}]
    assert source("Harbour Lines gives no dates.", articles=article, company="Harbour Lines") == ALL_OF_IT
    assert source("It says little on climate and sustainability.", articles=article) == ALL_OF_IT
    assert source('It only says "planting trees".', articles=article) == f"{NEXT}#:~:text=planting%20trees"


@pytest.mark.parametrize("named, leads_to", [
    ("E-02", "E-02"),
    ("ESG Today article", "E-02"),
    ("https://news.example/2", "E-02"),
    ("E-01; E-02", "E-01; E-02"),
    (["E-02"], "E-02"),
    # None of the articles: the site shows this as the model's own words
    ("EU registry", "EU registry"),
    ("", ""),
])
def test_a_finding_about_news_has_the_article_that_the_model_names(named, leads_to):
    assert source("Watchdogs are looking into it.", named, "Negative News") == leads_to


def test_the_name_of_a_publisher_with_two_articles_is_not_enough():
    two = [{**ARTICLES[0], "id": "E-03"}, *ARTICLES[1:], {**ARTICLES[0], "id": "E-04", "title": "Court stops Acme’s advert", "quote": ""}]
    assert source("A court stopped an advert.", "Reuters", "Negative News", articles=two) == "E-04"
    assert source("Watchdogs are looking into it.", "Reuters", "Negative News", articles=two) == "Reuters"


def test_a_claim_that_the_news_contradict_has_both_sources():
    assert source('It says it is "climate positive", but auditors disagree.', "E-02", "Data Contradiction") \
        == f"E-02; {NEXT}#:~:text=climate%20positive"


# ── What models get wrong ────────────────────────────────────────────────────

def test_an_unusual_answer_still_has_a_source():
    assert with_sources([{}], "Acme", PAGES, ARTICLES) == [{"source": ALL_OF_IT}]
    odd = 'Such as "…", "!" and "net zero".'
    assert with_sources([{"description": odd, "source": "—"}], "", {}, [{"id": "E-01", "org": None}]) \
        == [{"description": odd, "source": ALL_OF_IT}]
    assert with_sources([{"type": ["Negative News"], "source": 7}], "Acme", {}, []) == [{"type": ["Negative News"], "source": ALL_OF_IT}]
    assert with_sources([], "Acme", PAGES, ARTICLES) == []


def test_a_strange_answer_does_not_keep_the_server_busy():
    start = time.process_time()
    source(" " * 20_000 + '"a b" ' * 900, pages={url: text * 60 for url, text in PAGES.items()})
    assert time.process_time() - start < 5
