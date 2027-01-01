"""
Who won a court case. Two articles said that Apple had won one about its
"carbon neutral" claims. The model counted them as bad news every time.
"""
import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from analyzer import _process_result, build_user_prompt     # noqa: E402
from cases import without_won_cases                         # noqa: E402
from pack import load_pack                                  # noqa: E402


def news(*titles, quote=""):
    return [{"id": f"E-0{n}", "kind": "News", "title": title, "org": "", "date": "", "url": "", "quote": quote}
            for n, title in enumerate(titles, 1)]


def is_won(headline, company, quote=""):
    return not without_won_cases(news(headline, quote=quote), company)


WON = [
    # from the news
    ("apple", "Apple Wins US Greenwashing Case Over “Carbon Neutral” Claims"),
    ("Apple Inc.", "Apple prevails in US greenwashing suit over ‘carbon neutral’ claims"),
    ("Santos", "Santos wins landmark greenwashing case in Australia in major test of corporate net zero claims"),
    ("Santos Ltd", "Australian Court Dismisses Case Against Oil and Gas Giant Santos"),
    ("santos", "Australian court dismisses Santos greenwashing case: key takeaways"),
    ("Santos", "Federal Court judge throws out greenwashing case against Santos"),
    ("Santos", "Landmark Greenwashing Case Against Gas Firm Santos Dismissed"),
    ("Lululemon", "Greenwashing Lawsuit Against Lululemon Dismissed By Federal Court"),
    # made up
    ("Example Group", "Oil giant Example wins appeal in climate case"),
    ("Example", "Climate case: Example wins appeal in Dutch court"),
    ("Example Air Lines", "Judge dismisses lawsuit against Example"),
    ("Example", "Judge dismisses lawsuit against Example Air Lines"),
    ("Example", "Judge tosses lawsuit over Example's “carbon neutral” watches"),
    ("Example", "Court rejects greenwashing claims against Example"),
    ("Example", "Court sides with Example in greenwashing case"),
    ("Example", "Example greenwashing lawsuit thrown out by federal judge"),
]
# To hide a defeat would be worse than to miss a win
NOT_WON = [
    # from the news
    ("Apple", "Apple loses court case over \"CO2 neutral\" watch claim"),
    ("KLM", "Dutch Airline KLM Loses Greenwashing Case"),
    ("KLM", "KLM’s greenwashing has been found illegal"),
    ("KLM", "Danish court finds KLM guilty of greenwashing; Airline hit with €401,000 fine"),
    ("TotalEnergies", "Oil firm TotalEnergies made misleading green statements, court rules"),
    ("Tillamook", "Appeals court revives class action in ‘greenwashing’ case against Tillamook Creamery"),
    ("Chevron", "Big Oil loses bid to dismiss California greenwashing lawsuits"),
    ("Amazon", "Amazon sued over alleged ‘greenwashing’ of sustainable seafood products"),
    ("Santos", "ESG round-up: ACCR appeals dismissal of Santos greenwashing case"),
    ("Lululemon", "Lululemon, others invest $12M to scale bio-recycling tech company"),
    # the other side won
    ("Example", "Greenpeace wins case against Example"),
    ("Example", "Activists who sued Example win appeal"),
    ("Example", "Group fighting Example wins court case"),
    ("Example", "Example customers win class action"),
    ("Example", "Court rules for Example's opponents"),
    ("General Motors", "Attorney General wins greenwashing case"),
    # the company's own words or claims
    ("Example", "Example rejects greenwashing claims"),
    ("Example", "Example dismisses lawsuit as baseless"),
    ("Example", "Greenwashing complaint against Example dismissed by company"),
    ("Example", "Court rejects Example's carbon neutral claims"),
    ("Example", "Court dismisses appeal by Example"),
    ("Example", "Judge dismisses Example lawsuit against activists"),
    # it goes on
    ("Example", "Judge refuses to dismiss greenwashing lawsuit against Example"),
    ("Example", "Court rejects Example's attempt to dismiss lawsuit"),
    ("Example", "Judge partly dismisses lawsuit against Example"),
    ("Example", "Judge dismisses evidence in lawsuit against Example"),
    ("Example", "Example wins right to appeal climate ruling"),
    ("Example", "Example wins court approval for settlement of lawsuit"),
    ("Example", "Example wins US greenwashing case, loses in Germany"),
    # other words
    ("Example", "Example defeated in court over climate"),
    ("Example", "Example won’t appeal court ruling"),
    ("Example", "Example wins sustainability award, case study shows"),
    ("Example", ""),
    ("", "Example wins greenwashing case"),
]


@pytest.mark.parametrize("company, headline", WON)
def test_a_case_that_the_company_won(company, headline):
    assert is_won(headline, company)


@pytest.mark.parametrize("company, headline", NOT_WON)
def test_anything_else_is_not_won(company, headline):
    assert not is_won(headline, company)


@pytest.mark.parametrize("quote, won", [
    # from the news
    ("A Californian court dismisses class action, but Germany ruling highlights stricter EU stance ...", True),
    ("Oil and gas company Santos found not to be misleading investors with its climate plans", True),
    # made up
    ("In Germany a court had called the claim misleading.", False),
    ("Last year a German court ruled that the claim was unlawful.", False),
    ("It lost a similar case in Germany.", False),
    ("In the Netherlands it was fined for the same claim.", False),
])
def test_an_article_that_tells_of_a_defeat_as_well_is_not_won(quote, won):
    assert is_won("Example wins US greenwashing case", "Example", quote) == won


def test_an_article_without_a_text_is_no_problem():
    assert without_won_cases([{"id": "E-01"}, {"title": None, "quote": None}], "Example") == [
        {"id": "E-01"}, {"title": None, "quote": None}]
    assert without_won_cases(news("Example wins greenwashing case"), None) == news("Example wins greenwashing case")


# ── What the model reads, and what the report shows ──────────────────────────

def test_the_model_does_not_see_a_case_that_was_won():
    asked = build_user_prompt("Apple", "We care about the planet.", news(
        "Apple wins greenwashing case", "Apple loses greenwashing case", "Apple opens a store"), "No data")
    assert "Apple wins" not in asked and "E-01" not in asked
    assert "[E-02]" in asked and "Apple loses greenwashing case" in asked and "[E-03]" in asked
    only = build_user_prompt("Apple", "We care about the planet.", news("Apple wins greenwashing case"), "No data")
    assert "No external news articles available." in only


def test_it_stays_among_the_sources():
    answer = {"dimension_scores": {d["key"]: 10 for d in load_pack()["dimensions"]}, "evidence": [], "summary": "",
              "flags": [{"type": "Vague Claims", "description": "The goals have no dates.", "source": "Company Content"}]}
    result = _process_result(answer, news("Apple wins greenwashing case", "Apple opens a store"), company="Apple")
    assert sorted(source["id"] for source in result["evidence"]) == ["E-01", "E-02"]
