"""
A report shows words in quotation marks only when somebody wrote them. In five
of nine live reports the model had made some up. "Green future" came from its
own instructions, where it is an example.
"""
import os
import sys
import time

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import analyzer  # noqa: E402
from quotes import only_true_quotes  # noqa: E402

GIVEN = ("We are committed to doing our part.\nWe have big am\u00adbitions for 2030. "
         "We’ll cut CO2 by 55.8% in 100 shops. 40 % of our shops are new. 我们承诺实现碳中和。")


@pytest.mark.parametrize("text", [
    'Slogans like "Committed to" and “big ambitions for 2030.” stand alone.',
    "It promises 'we'll cut CO₂ by 55.8%' and ‘doing our part’.",
    'It says "part. We have big ambitions", "big ambitions … 2030" and "碳中和".',
    'It claims "55.8 %", "40% of our shops" and "40 percent of our shops".',
    "The company's targets and its suppliers' data are missing.",
    'One mark is 5" wide.\n\nNothing  else changes.',
    "",
])
def test_quotes_from_the_text_stay_as_they_are(text):
    assert only_true_quotes(text, GIVEN) == text


@pytest.mark.parametrize("text, left", [
    # One of several examples
    ('Phrases such as "committed to" and "green future" have no data.', 'Phrases such as "committed to" have no data.'),
    ('Aims like "committed to", "eco" or "big ambitions" are vague.', 'Aims like "committed to" or "big ambitions" are vague.'),
    ('A term like "eco" or "big ambitions" is vague.', 'A term like "big ambitions" is vague.'),
    ('Words, such as "eco," "committed to," and "green," are used.', 'Words, such as "committed to", are used.'),
    ('Slogans ("green future", "committed to") are common.', 'Slogans ("committed to") are common.'),
    # All of the examples
    ("Slogans like 'green future' have no data.", "Slogans have no data."),
    ("Vague words, such as “eco”, are used.", "Vague words are used."),
    ("Vague words such as “eco”, but some data.", "Vague words, but some data."),
    ('It uses slogans like "green future." It has no targets.', "It uses slogans. It has no targets."),
    ('Slogans (e.g., "green future", "eco") are common.', "Slogans are common."),
    ('Language such as "green future" has no data.', "Language has no data."),
    ('Its page is vague, e.g. "green future". It has no targets.', "Its page is vague. It has no targets."),
    ('No data backs slogans such as "eco hero".', "No data backs slogans."),
    # A sentence about nothing else
    ('It calls itself "the world\'s best". No proof is given.', "No proof is given."),
    ('Targets exist. Its "green future" does not. Data is thin.', "Targets exist. Data is thin."),
    ('Words ("eco", which is vague) are common. Targets exist.', "Targets exist."),
    ('A term like "eco" is not defined. Targets exist.', "Targets exist."),
    ('It sounds like "business as usual". Targets exist.', "Targets exist."),
    ('Slogans such as "eco", etc. are common. Targets exist.', "Targets exist."),
    ('It wavers between "big ambitions" and "small steps". Targets exist.', "Targets exist."),
    ('Both "eco" and "big ambitions" lack data. Targets exist.', "Targets exist."),
    # Nothing is left that "However" answers to
    ('It sees itself as an "eco hero". However, no goal has a date.', "No goal has a date."),
    ('Targets exist. It is "eco". In addition, data is thin.', "Targets exist. Data is thin."),
    ('It is "eco". But "big ambitions" has no date.', '"big ambitions" has no date.'),
    ('It is "eco". Targets exist. However, data is thin.', "Targets exist. However, data is thin."),
    ('It is "eco". Also known as Acme, it has targets.', "Also known as Acme, it has targets."),
    # Where a sentence ends
    ('It says "eco hero". adidas has targets.', "adidas has targets."),
    ('In the U.S. Reuters reported "eco hero" ads. Targets exist.', "Targets exist."),
    ('It cut approx. 40% as an "eco hero". Targets exist.', "Targets exist."),
    ('It says "Our part. We have big ambitions" as an "eco hero". Targets exist.', "Targets exist."),
    ('Words like "eco" and "part. We have big ambitions" make an "eco hero". Targets exist.', "Targets exist."),
    ('It has "big ambitions." as an "eco hero". Targets exist.', "Targets exist."),
    ('It has "big ambitions." It is "eco". Data is thin.', 'It has "big ambitions." Data is thin.'),
    ('The page says "we are green".', ""),
    # Nearly the same is not the same
    ('It says "we are commit". No date is given.', "No date is given."),
    ('It says "hops". No date is given.', "No date is given."),
    ('It says "big ambitions … 2040". No date is given.', "No date is given."),
    ('It says "100%". No date is given.', "No date is given."),
])
def test_words_that_nobody_wrote_are_taken_out(text, left):
    assert only_true_quotes(text, GIVEN) == left


@pytest.mark.parametrize("quote", ['"eco"', "'eco'", "“eco”", "‘eco’", "„eco“", "„eco”", "«eco»"])
def test_every_kind_of_quotation_mark_counts(quote):
    assert only_true_quotes(f"It is {quote}. Data is thin.", GIVEN) == "Data is thin."


@pytest.mark.parametrize("lead", ["such as", "like", "including", "e.g.", "for example", "for instance,"])
def test_what_leads_up_to_examples_goes_with_them(lead):
    assert only_true_quotes(f"Slogans {lead} “eco” have no data.", GIVEN) == "Slogans have no data."


@pytest.mark.parametrize("text", [
    'The page gives no "Scope 3" data.',
    'It does not mention any "Scope 3" emissions.',
    "It doesn’t name a “science-based target”.",
    'It lacks "Scope 3" data, and it says so without using the term "offsets".',
    'No labels such as "EU Ecolabel" or "B Corp" are named.',
    'There are no third-party labels like "EU Ecolabel".',
])
def test_words_that_are_said_to_be_missing_stay(text):
    assert only_true_quotes(text, GIVEN) == text


def test_words_that_are_said_to_be_unexplained_go():
    assert only_true_quotes('It does not explain "eco hero".', GIVEN) == ""


def test_a_strange_answer_does_not_keep_the_server_busy():
    """A search that starts again at every space takes a quarter of a minute for this."""
    start = time.process_time()
    only_true_quotes(" " * 20_000 + '"a b" ' * 900, GIVEN)
    assert time.process_time() - start < 5


# ── In the answer of a model ─────────────────────────────────────────────────

PARTS = analyzer.MOCK_RESULT["dimension_scores"]
NEWS = [{"id": "E-01", "kind": "News", "org": "Reuters", "title": "Acme fined over “planet hero” ads",
         "date": "2026-05-01", "url": "https://news.example/1", "quote": "The regulator called them misleading."}]


def result(*findings, summary=""):
    flags = [{"type": "Greenwashing Language", "description": text, "source": "E-01"} for text in findings]
    return analyzer._process_result({"dimension_scores": PARTS, "flags": flags, "summary": summary}, NEWS, GIVEN)


def test_a_quote_may_come_from_the_text_or_from_the_news():
    true = ['Its "big ambitions" have no date.', 'Ads such as "planet hero" were called "misleading".']
    out = result(*true, 'Slogans like "green future" have no data.', summary='It is "eco". Its goals have no date.')
    assert [flag["description"] for flag in out["flags"]] == [*true, "Slogans have no data."]
    assert out["summary"] == "Its goals have no date."


def test_a_finding_about_invented_words_is_left_out():
    out = result('The page says "we are green".', "It has no targets.")
    assert [flag["description"] for flag in out["flags"]] == ["It has no targets."]
    assert out["score"] == sum(PARTS.values())


def test_only_what_the_model_got_to_read_counts(monkeypatch):
    """A free plan can cut the text. Words from the rest of it are a lucky guess."""
    flags = [{"type": "Vague Claims", "description": text} for text in
             ('"Acme" is "committed to doing" its part.', 'The database says "No data".', 'Its "big ambitions" have no date.')]
    monkeypatch.setattr(analyzer, "_answer", lambda ask, args, model: ({"dimension_scores": PARTS, "flags": flags}, 40))
    out = analyzer._try_provider("Groq", ["model"], None, ("Acme", GIVEN, [], "No data"), analyzer._noop_emit, 2)
    assert [flag["description"] for flag in out["flags"]] == [flag["description"] for flag in flags[:2]]


def test_nothing_but_invented_words_is_no_answer():
    """"We found nothing to question" would be wrong next to a high score."""
    with pytest.raises(ValueError, match="nobody wrote"):
        result('The page says "we are green".', 'It is "eco".')
    assert result()["flags"] == []
