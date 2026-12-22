"""
What is sent to each provider, and what happens to its answer.

No request leaves this machine: httpx.post is replaced. Whether a provider
still knows a model can only be seen with a real key.
"""
import json
import os
import sys

import httpx
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import analyzer  # noqa: E402

KEYS = {"GEMINI_API_KEY": "key-g", "GROQ_API_KEY": "key-q", "ANTHROPIC_API_KEY": "key-c"}
TEXT = json.dumps(analyzer.MOCK_RESULT)
ANSWERS = {
    "generativelanguage.googleapis.com": {"candidates": [{"content": {"parts": [
        {"text": "Let me think.", "thought": True}, {"text": TEXT}]}}]},
    "api.groq.com": {"choices": [{"message": {"content": TEXT}}]},
    "api.anthropic.com": {"content": [{"type": "thinking", "thinking": "…"}, {"type": "text", "text": TEXT}]},
}


@pytest.fixture
def provider(monkeypatch):
    """Records every request. `refuse` maps a host to the status it answers with."""
    monkeypatch.setenv("USE_MOCK", "false")
    for name, value in KEYS.items():
        monkeypatch.setenv(name, value)
    calls, refuse = [], {}

    def post(url, headers, json, timeout):
        request = httpx.Request("POST", url, headers=headers)
        calls.append({"host": request.url.host, "url": url, "headers": headers, "body": json})
        status, body = refuse.get(request.url.host, (200, ANSWERS[request.url.host]))
        return httpx.Response(status, json=body, request=request)

    monkeypatch.setattr(analyzer.httpx, "post", post)
    return calls, refuse


def _analyze():
    return analyzer.analyze("Example Energy", "Net zero by 2045.", [], "No data")


@pytest.mark.parametrize("ask, key, model", [
    (analyzer.analyze_with_gemini, "key-g", analyzer.GEMINI_MODELS[0]),
    (analyzer.analyze_with_groq, "key-q", analyzer.GROQ_MODELS[0]),
    (analyzer.analyze_with_claude, "key-c", analyzer.CLAUDE_MODELS[0]),
])
def test_every_provider_gets_the_prompt_and_only_the_answer_is_read(provider, ask, key, model):
    calls, _ = provider
    assert ask("Example Energy", "Net zero by 2045.", [], "No data") == analyzer.MOCK_RESULT
    [call] = calls
    sent = json.dumps(call["body"])
    assert "Net zero by 2045." in sent and json.dumps(analyzer.SYSTEM_PROMPT)[1:60] in sent
    assert model in call["url"] + sent
    # The key goes into a header, so it can't end up in an error or a log.
    assert key in "".join(call["headers"].values()) and key not in call["url"] + sent


def test_the_first_model_that_answers_is_named_in_the_report(provider):
    result = _analyze()
    assert (result["model_used"], result["model_layer"]) == (analyzer.GEMINI_MODELS[0], 2)


def test_a_busy_provider_is_asked_with_each_model_and_then_left(provider):
    calls, refuse = provider
    refuse["generativelanguage.googleapis.com"] = (429, {"error": {"message": "Quota exceeded"}})
    result = _analyze()
    assert result["model_used"] == analyzer.GROQ_MODELS[0]
    assert result["model_layer"] == 2 + len(analyzer.GEMINI_MODELS)
    assert len(calls) == len(analyzer.GEMINI_MODELS) + 1


@pytest.mark.parametrize("status, message", [(400, "API key not valid."), (403, "Forbidden")])
def test_a_refused_key_is_not_tried_with_the_next_model(provider, status, message):
    calls, refuse = provider
    refuse["generativelanguage.googleapis.com"] = (status, {"error": {"message": message}})
    assert _analyze()["model_used"] == analyzer.GROQ_MODELS[0]
    assert len(calls) == 2


def test_a_provider_without_a_key_is_not_asked(provider, monkeypatch):
    calls, _ = provider
    monkeypatch.delenv("GEMINI_API_KEY")
    monkeypatch.setenv("GROQ_API_KEY", "your_groq_api_key")   # as in .env.example
    assert _analyze()["model_used"] == analyzer.CLAUDE_MODELS[0]
    assert [call["host"] for call in calls] == ["api.anthropic.com"]


def test_a_setting_replaces_the_list_of_models(monkeypatch):
    monkeypatch.setenv("GEMINI_MODELS", "gemini-x, gemini-y ,")
    assert analyzer._models("GEMINI_MODELS", "old") == ["gemini-x", "gemini-y"]
    monkeypatch.setenv("GEMINI_MODELS", "")
    assert analyzer._models("GEMINI_MODELS", "old") == ["old"]
