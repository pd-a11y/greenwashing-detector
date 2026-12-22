"""
Analysis service tests — Phase 1 (current architecture only)

Tests only what currently exists and works:
- Explicit mock mode returns a deterministic fixture
- Production fallback chain fails closed when providers are exhausted
- Evidence weight clamping works correctly
- Enricher returns a list (empty is acceptable)

Does NOT test:
- Real Claude/Gemini API calls
- Real NewsAPI calls
- Real Playwright scraping
"""

import pytest
import sys
import os

# Add analysis to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))


# ── Analyzer fallback tests ────────────────────────────────────────────────────

def test_analyzer_returns_result_in_explicit_mock_mode():
    """
    USE_MOCK=true is the only mode allowed to return the generic fixture.
    """
    from analyzer import analyze
    result = analyze(
        company_name="Patagonia",
        content="Patagonia sustainability content",
        evidence_list=[],
        cdp="No CDP data"
    )
    assert result is not None
    assert "score" in result


def test_explicit_mock_mode_is_company_agnostic():
    """
    For an unknown company with USE_MOCK=true,
    analyzer returns the generic mock result.
    """
    from analyzer import analyze
    result = analyze(
        company_name="UnknownCompanyXYZ",
        content="Some content",
        evidence_list=[],
        cdp="No CDP data"
    )
    assert result is not None
    assert "score" in result


def test_analyzer_fails_closed_when_all_real_providers_fail(monkeypatch):
    """Production must never turn provider exhaustion into a demo verdict."""
    import analyzer

    monkeypatch.setenv("USE_MOCK", "false")
    for key in ("GEMINI_API_KEY", "GROQ_API_KEY", "ANTHROPIC_API_KEY"):
        monkeypatch.setenv(key, "test")
    monkeypatch.setattr(analyzer, "_try_provider", lambda *a, **kw: None)

    events = []
    result = analyzer.analyze(
        "Shell",
        "Net-zero Scope 1 emissions renewable energy sustainability content",
        [],
        "No data",
        emit=lambda type_, name, **data: events.append((type_, name, data)),
    )

    assert result is None
    assert any(name == "all_models_failed" for _, name, _ in events)
    assert not any(name == "model_used" for _, name, _ in events)


def _answer_without_critical_news():
    from analyzer import MOCK_RESULT
    parts = dict(MOCK_RESULT["dimension_scores"])
    del parts["negative_news"]
    return {**MOCK_RESULT, "dimension_scores": parts}


def test_model_that_leaves_out_a_part_gives_way_to_the_next(monkeypatch):
    """The trace says which model failed and which part was missing."""
    import analyzer

    answers = iter([_answer_without_critical_news(), analyzer.MOCK_RESULT])
    monkeypatch.setenv("USE_MOCK", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "test")
    monkeypatch.setattr(analyzer, "analyze_with_gemini", lambda *a: next(answers))

    events = []
    result = analyzer.analyze(
        "Acme", "content", [], "No data",
        emit=lambda type_, name, **data: events.append((name, data)),
    )

    assert result["model_used"] == analyzer.GEMINI_MODELS[1]
    assert result["score"] == sum(analyzer.MOCK_RESULT["dimension_scores"].values())
    failed = [data for name, data in events if name == "layer_failed"]
    assert [f["model"] for f in failed] == [analyzer.GEMINI_MODELS[0]]
    assert "negative_news" in failed[0]["message"]


def test_no_verdict_when_every_model_leaves_out_a_part(monkeypatch):
    """Same rule for all three providers: no part is ever filled in with 0."""
    import analyzer

    monkeypatch.setenv("USE_MOCK", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "test")
    monkeypatch.setenv("GROQ_API_KEY", "test")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")
    for provider in ("gemini", "groq", "claude"):
        monkeypatch.setattr(analyzer, f"analyze_with_{provider}",
                            lambda *a: _answer_without_critical_news())

    failed = []
    result = analyzer.analyze(
        "Acme", "content", [], "No data",
        emit=lambda type_, name, **data: name == "layer_failed" and failed.append(data),
    )

    assert result is None
    assert [f["layer"] for f in failed] == [2, 3, 4, 5, 6, 7]
    assert all("negative_news" in f["message"] for f in failed)


def test_analyzer_result_has_required_fields():
    """Analyzer result contains all required fields."""
    from analyzer import analyze
    result = analyze("Shell", "content", [], "no cdp")
    required = ["score", "risk_level", "flags", "summary"]
    for field in required:
        assert field in result, f"Missing field: {field}"


def test_analyzer_score_in_range():
    """Score is between 0 and 100."""
    from analyzer import analyze
    result = analyze("Patagonia", "content", [], "no cdp")
    assert 0 <= result["score"] <= 100


# ── Weight clamping tests ──────────────────────────────────────────────────────

def test_weight_clamp_filing():
    """Filing weights are clamped to 0.85–0.95."""
    from analyzer import _clamp_weight
    assert _clamp_weight("Filing", 0.99) == 0.95
    assert _clamp_weight("Filing", 0.50) == 0.85
    assert _clamp_weight("Filing", 0.90) == 0.90


def test_weight_clamp_news():
    """News weights are clamped to 0.40–0.80."""
    from analyzer import _clamp_weight
    assert _clamp_weight("News", 0.10) == 0.40
    assert _clamp_weight("News", 0.95) == 0.80
    assert _clamp_weight("News", 0.60) == 0.60


def test_weight_clamp_none_returns_midpoint():
    """None weight returns the midpoint of the band."""
    from analyzer import _clamp_weight
    result = _clamp_weight("Filing", None)
    assert 0.85 <= result <= 0.95


# ── Enricher tests ─────────────────────────────────────────────────────────────

@pytest.fixture
def no_search_keys(monkeypatch):
    """No request leaves this computer, also when .env has real keys."""
    for name in ("SERPER_API_KEY", "GUARDIAN_API_KEY"):
        monkeypatch.delenv(name, raising=False)


@pytest.mark.asyncio
async def test_enricher_returns_an_empty_list_without_api_key(no_search_keys):
    """Without SERPER_API_KEY there is no news, and no exception."""
    from enricher import fetch_news_serper
    assert await fetch_news_serper("Patagonia") == []


@pytest.mark.asyncio
async def test_enricher_quote_extraction():
    """
    Quote extraction helper (_extract_quote) now accepts a string, not a dict.
    Returns None for None/empty/too-short strings.
    """
    from enricher import _extract_quote
    # None and empty string → None
    assert _extract_quote(None) is None
    assert _extract_quote("") is None
    # String shorter than MIN_LEN (20 chars) → None
    assert _extract_quote("Hi") is None
    # String of 20+ chars → returned (truncated to 300)
    long_str = "This is long enough to pass the minimum length requirement."
    assert _extract_quote(long_str) is not None


@pytest.mark.asyncio
async def test_enrich_returns_tuple(no_search_keys):
    """enrich() always returns a (list, string) tuple."""
    from enricher import enrich
    evidence_list, cdp_summary = await enrich("Patagonia")
    assert evidence_list == []
    assert isinstance(cdp_summary, str)
