"""
A report shows a number only when it stands in what the model was given to read.
Apple's page says "38 million megawatt-hours", and a live report made "38 MWh"
of it.
"""
import os
import sys
import time

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import analyzer  # noqa: E402
from figures import only_true_figures  # noqa: E402

# As on Apple's page, only shorter
PAGE = ("iPhone 17 (PDF). Our aim is to reduce our emissions by 75% compared with 2015. In 2025, our suppliers generated more "
        "than 38 million megawatt-hours. They reuse water, saving 17 billion gallons, and want to reuse 50% by 2030.")


@pytest.mark.parametrize("text", [
    "It mixes figures (e.g., a 75% emissions cut by 2030, 38\u202fmillion MWh of clean energy in 2025) with slogans.",
    "The 75% emissions‑reduction target for 2030 lacks interim milestones.",
    "It saved 17 billion gallons, and it lists the iPhone 17.",
    "Two  spaces stay.\n\nSo do CO2, COP28, COVID‑19 and the 20th.",
    "",
])
def test_numbers_from_the_text_stay_as_they_are(text):
    assert only_true_figures(text, PAGE) == text


@pytest.mark.parametrize("text, left", [
    ("It names 38 MWh of clean energy. It has targets.", "It has targets."),
    ("It names 38 billion MWh. It has targets.", "It has targets."),
    ("It names 83 million MWh. It has targets.", "It has targets."),
    ("It saved 17 gallons. It has targets.", "It has targets."),        # the 17 of the iPhone doesn't help
    ("It saved 17 million gallons. It has targets.", "It has targets."),
    ("It wants a 57% cut by 2030. It has targets.", "It has targets."),
    ("It wants a 75% cut by 2035. It has targets.", "It has targets."),
    ("It wants to cut 75 tonnes. It has targets.", "It has targets."),
    ("Nobody has checked the 57% cut. It has targets.", "It has targets."),
    ("The 2040 target lacks milestones. It has targets.", "It has targets."),
    ("It names no label, but promises net zero by 2045. It has targets.", "It has targets."),
    ("It promises net zero by 2045, but the steps are not given. It has targets.", "It has targets."),
    ("It has 300 shops.", ""),
    ("It names 38 MWh. However, it has targets.", "It has targets."),
    ("It names 38 MWh in 2025. It wants a 57% cut. Still, it has targets.", "It has targets."),
    # An aside goes alone
    ("It mixes figures (e.g., 75% by 2030, 38 MWh in 2025) with slogans.", "It mixes figures with slogans."),
    ("It mixes figures—such as 38 MWh in 2025—with slogans.", "It mixes figures with slogans."),
    ("It has figures (38 MWh) and a date (2030).", "It has figures and a date (2030)."),
    ("It names 38 MWh (in 2025). It has targets.", "It has targets."),
    ("It has figures (38 MWh). However, it has no dates.", "It has figures. However, it has no dates."),
])
def test_wrong_numbers_are_taken_out(text, left):
    assert only_true_figures(text, PAGE) == left


@pytest.mark.parametrize("given, text", [
    # Rounded, or written in another way
    ("We planted 1,240,000 trees.", "It planted 1.2 million trees."),
    ("We planted 1 240 000 trees.", "It planted 1.24 million trees."),
    ("Wir pflanzten 1.240.000 Bäume bis 31.12.2030.", "It planted 1,240,000 trees by 2030."),
    ("We planted 350,000 trees.", "It planted 350\u202f000 trees."),
    ("We planted 500k trees.", "It planted 500,000 trees."),
    ("We planted half a million trees.", "It planted 500,000 trees."),
    ("We planted two million trees.", "It planted 2 million trees."),
    ("We have 612 shops.", "It has over 600 shops."),
    ("We emit 3.4 million tonnes.", "It emits more than 3 million tonnes."),
    ("We emit 1.234 million tonnes.", "It emits 1.2 million tonnes."),
    ("We emit 12.4 million tonnes.", "It emits 12.4 Mt, or 12.4 MtCO₂e."),
    ("We use 38 million MWh.", "It uses 38 TWh."),
    ("We use 38 million kWh.", "It uses 38 GWh."),
    ("We invest €1.24bn and €12m.", "It invests €1.2 billion and 12 million euros."),
    ("我们使用3800万兆瓦时清洁能源，减排50％。", "It used 38 million MWh and cut 50%."),
    ("We cut emissions by 62.4 per cent.", "It cut emissions by 62%."),
    ("Cut 30% to 40%. Plant 30 million to 40 million trees.", "It wants a cut of 30–40% and 30 to 40 million trees."),
    # Apart from its unit, in a table
    ("Emissions (million tonnes) | Scope 1 | 12.4", "It emits 12.4 million tonnes."),
    ("Recycled material | % | 75", "It uses 75% recycled material."),
    # In words
    ("We will halve our emissions by the end of the decade.", "It wants a 50% cut by 2030."),
    ("Two-thirds of our wood is certified.", "67% of its wood is certified."),
    ("All our power is renewable.", "It uses 100% renewable power."),
    ("In FY25 we cut 20%.", "It cut 20% in 2025."),
    ("In 2024/25 we cut 20%.", "It cut 20% in 2025."),
])
def test_the_same_number_can_look_different(given, text):
    assert only_true_figures(text, given) == text


@pytest.mark.parametrize("text", [
    "It gives no targets for 2035, 2040 or 2050.",
    "It doesn’t name a 2040 goal.",
    "Milestones for 2035 are not disclosed.",
    "It is not certified to ISO 14001 and is not in line with 1.5°C.",
    "Only 3 of 5 claims have data.",
    "It had no good news in the past 12 months.",
])
def test_some_numbers_cannot_stand_in_the_text(text):
    assert only_true_figures(text, "We have goals.") == text


@pytest.mark.parametrize("given, text", [
    ("We planted 5 million trees.", "It planted 5 trees."),
    ("We planted 38,000 trees.", "It planted 38 trees."),
    ("Our 38 shops used 38 million megawatt-hours.", "It used 38 MWh."),
    ("97% of our power is renewable.", "It uses 100% renewable power."),
])
def test_nearly_the_same_is_not_the_same(given, text):
    assert only_true_figures(text, given) == ""


@pytest.mark.parametrize("given, text", [
    ("We planted 5 million trees. Our yard has 5 trees.", "Its yard has 5 trees."),
    ("Our 38 shops used 38 million megawatt-hours.", "It has 38 shops."),
    ("We planted 5 million trees.", "Only 3 of 5 claims have data."),
])
def test_the_same_digits_can_mean_something_else(given, text):
    assert only_true_figures(text, given) == text


def test_a_strange_answer_does_not_keep_the_server_busy():
    start = time.process_time()
    for strange in ("1" * 20_000, "1,1" * 7_000, "1 111" * 4_000, "(" * 20_000, "— 99 " * 4_000, "99 " * 7_000):
        only_true_figures(strange, PAGE)
        only_true_figures("It cut 99%.", strange)
    assert time.process_time() - start < 5


# ── In the answer of a model ─────────────────────────────────────────────────

PARTS = {"specificity": 12, "data_consistency": 5, "third_party_certification": 18, "negative_news": 0,
         "greenwashing_language": 10}
NEWS = [{"id": "E-01", "kind": "News", "org": "Reuters", "title": "Acme sued over 3 claims", "date": "2026-05-28",
         "url": "https://news.example/1", "quote": "The court will hear 14 witnesses."}]


def result(*findings, summary=""):
    flags = [{"type": "Vague Claims", "description": text, "source": "E-01"} for text in findings]
    return analyzer._process_result({"dimension_scores": PARTS, "flags": flags, "summary": summary}, NEWS, PAGE, "Acme")


def test_a_number_may_come_from_the_text_the_news_or_the_score():
    true = ["Its 75% cut has no steps.", "A court hears 14 witnesses, Reuters said on 28 May 2026."]
    out = result(*true, "It names 38 MWh.", summary="It names 38 MWh. It scores 45 of 100, with 18 of 20 for missing labels.")
    assert [flag["description"] for flag in out["flags"]] == true
    assert out["summary"] == "It scores 45 of 100, with 18 of 20 for missing labels."


def test_a_total_that_is_not_the_one_in_the_report_is_left_out():
    assert result(summary="The total is 54. Its goals are vague.")["summary"] == "Its goals are vague."


def test_nothing_but_wrong_numbers_is_no_answer():
    with pytest.raises(ValueError, match="nobody wrote"):
        result("It names 38 MWh.", 'It is "eco".')
