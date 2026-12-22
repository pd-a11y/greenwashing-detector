"""
What the PDF says: labels, limits, dates and missing values.

The HTML is caught before WeasyPrint sees it, so none of these tests needs
native Pango. The web service is deployed from backend/ alone and cannot read
the pack, so its labels and limits are written out in the generator and pinned
to the pack here.
"""

import json
import os
import sys
from datetime import date
from types import SimpleNamespace

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from pdf.generator import DIMENSION_META, _bar_color, _risk_color, generate_pdf

PACK = json.load(open(os.path.join(
    os.path.dirname(__file__), "..", "..", "analysis", "packs", "greenwash", "pack.json"),
    encoding="utf-8"))


@pytest.fixture()
def html_of(monkeypatch):
    caught = []

    class FakeHTML:
        def __init__(self, string):
            caught.append(string)

        def write_pdf(self, path):
            pass

    monkeypatch.setitem(sys.modules, "weasyprint", SimpleNamespace(HTML=FakeHTML))

    def render(**over):
        job = {
            "id": "j1", "company_name": "Example Energy", "status": "completed",
            "score": 52, "risk_level": "Medium Risk", "summary": "The summary.",
            "dimension_scores": {"specificity": 12, "data_consistency": 9,
                                 "third_party_certification": 13,
                                 "negative_news": 8, "greenwashing_language": 10},
            "completed_at": "2026-06-01T00:01:00Z",
        }
        os.unlink(generate_pdf({**job, **over}))
        return caught[-1]

    return render


def test_labels_and_limits_are_the_ones_of_the_pack(html_of):
    assert DIMENSION_META == [(d["key"], d["label"]) for d in PACK["dimensions"]]
    green, amber, red = "#4F7A4D", "#B0741A", "#A64236"
    for color, bands in ((_bar_color, "part_bands"), (_risk_color, "risk_bands")):
        low, medium, high = [b["max"] for b in PACK[bands]]
        assert [color(n) for n in (0, low, low + 1, medium, medium + 1, high)] == \
            [green, green, amber, amber, red, red]
    html = html_of()
    for _, label in DIMENSION_META:
        assert html.count(label) == 2                 # the scores and the method
    assert "0–6 low · 7–12 medium · 13–20 high" in html


def test_it_is_a_risk_report_and_applies_no_standard(html_of):
    html = html_of()
    assert "RISK REPORT" in html
    for gone in ("CREDIBILITY", "STANDARD", "Standards", "TCFD", "GRI", "EU Taxonomy",
                 "GCD", "regulatory standard", "regulatory alignment"):
        assert gone not in html, gone


def test_every_finding_and_every_source_is_printed(html_of):
    html = html_of(
        flags=[{"type": "Vague Claims", "severity": "<b>high</b>", "source": "Reuters",
                "description": f"Finding {i}."} for i in range(1, 7)],
        sources=[{"title": f"Source {i}.", "weight": 0.57} for i in range(1, 7)])
    assert ">Findings</h2>" in html and "Three highest-risk" not in html
    for i in range(1, 7):
        assert f"Finding {i}." in html and f"Source {i}." in html
    assert "<b>high</b>" not in html                  # the model writes this word
    assert "width:57%" in html


def test_a_report_without_a_date_shows_none(html_of):
    assert "Analysed: 2026-06-01" in html_of()
    html = html_of(completed_at=None)
    assert "Analysed" not in html
    assert date.today().isoformat() not in html


def test_missing_score_and_parts_are_not_zero(html_of):
    html = html_of(score=None, risk_level=None, dimension_scores={"specificity": 0})
    assert "NOT SCORED" in html and "/ 100</text>" not in html
    assert html.count("0/20") == 1                    # a real 0 stays a 0
    assert html.count("Not scored") == 1 + 4          # the total and four parts


def test_a_sample_names_no_model(html_of):
    html = html_of(kind="sample", model_used="local-cache")
    assert html.count("Sample report, not a live check") == 2
    assert "AI engine" not in html and "local-cache" not in html
    assert html_of(model_used="backup-1").count("AI engine: backup-1") == 2


def test_only_a_quote_gets_quotation_marks(html_of):
    html = html_of(sources=[{"title": "News", "quote": "Quoted words."},
                            {"title": "Filing", "says": "Our own wording."},
                            {"title": "Bare"}])
    assert '>"Quoted words."<' in html
    assert ">Our own wording.<" in html
    assert '""' not in html


def test_the_verdict_stands_in_for_the_summary(html_of):
    assert "The summary." in html_of()
    html = html_of(verdict="The verdict & more.")
    assert "The verdict &amp; more." in html and "The summary." not in html
    assert "None" not in html_of(summary=None)
