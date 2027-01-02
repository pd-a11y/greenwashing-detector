"""
What is sent to each provider, and what happens to its answer.

No request leaves this machine: httpx.post is replaced. Whether a provider
still knows a model can only be seen with a real key.
"""
import json
import os
import subprocess
import sys

import httpx
import pytest

ANALYSIS = os.path.join(os.path.dirname(__file__), "..")
sys.path.insert(0, ANALYSIS)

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
    """Records every request. `refuse` maps a host to its status, body and, when
    there are any, headers, or to a function that makes them from the request."""
    monkeypatch.setenv("USE_MOCK", "false")
    for name, value in KEYS.items():
        monkeypatch.setenv(name, value)
    calls, refuse = [], {}

    def post(url, headers, json, timeout):
        request = httpx.Request("POST", url, headers=headers)
        calls.append({"host": request.url.host, "url": url, "headers": headers, "body": json})
        reply = refuse.get(request.url.host, (200, ANSWERS[request.url.host]))
        status, body, *more = reply(json) if callable(reply) else reply
        return httpx.Response(status, json=body, headers=more[0] if more else None, request=request)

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


def test_the_service_reads_env_before_it_chooses_the_models():
    script = (
        "import dotenv, os, sys\n"
        "dotenv.load_dotenv = lambda: os.environ.update(GROQ_MODELS='from-the-file')\n"
        "sys.path.insert(0, sys.argv[1])\n"
        "import main, analyzer\n"
        "print(analyzer.GROQ_MODELS)"
    )
    run = subprocess.run([sys.executable, "-c", script, ANALYSIS], capture_output=True, text=True, check=True)
    assert run.stdout.strip() == "['from-the-file']"


def test_claude_has_tokens_left_after_thinking(provider):
    calls, _ = provider
    analyzer.analyze_with_claude("Example Energy", "Net zero.", [], "No data")
    body = calls[0]["body"]
    assert body["output_config"] == {"effort": "low"}
    assert body["max_tokens"] > 2 * analyzer.ANSWER_TOKENS


# ── A small plan, such as Groq's free one ────────────────────────────────────

NEWS = [{"id": f"E-0{i}", "kind": "News", "title": "Example Energy misses its target", "org": "Reuters",
         "date": "2026-11-03", "url": f"https://example.com/news/{i}", "quote": "It said so. " * 20}
        for i in range(1, 6)]
LIMIT = 8000   # tokens a minute


@pytest.fixture
def groq(provider, monkeypatch):
    """Only Groq has a key, as on the public site. Waiting takes no time and is noted down."""
    monkeypatch.delenv("GEMINI_API_KEY")
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    waited = []
    monkeypatch.setattr(analyzer.time, "sleep", waited.append)
    calls, refuse = provider

    def reply_with(function):
        refuse["api.groq.com"] = function
        return calls, waited
    return reply_with


def _text_of(call) -> str:
    """The company's text in a request."""
    prompt = call["body"]["messages"][1]["content"]
    return prompt.split("<<<UNTRUSTED COMPANY CONTENT>>>\n")[1].split("\n<<<END UNTRUSTED")[0]


def _tokens(body, characters_per_token, counts_the_answer=True) -> int:
    """Our own words have about 4.3 characters a token, the company's text as many as its language."""
    text = _text_of({"body": body})
    ours = sum(len(message["content"]) for message in body["messages"]) - len(text)
    return round(ours / 4.3 + len(text) / characters_per_token) + counts_the_answer * body["max_completion_tokens"]


def _too_large(requested) -> tuple:
    return 413, {"error": {"type": "tokens", "code": "rate_limit_exceeded", "message": (
        "Request too large for model `openai/gpt-oss-120b` in organization `org_example` service tier `on_demand` "
        f"on tokens per minute (TPM): Limit {LIMIT}, Requested {requested}, please reduce your message size and "
        "try again.")}}


def _run(content):
    events = []
    result = analyzer.analyze("Example Energy", content, NEWS, "No data",
                              emit=lambda type_, name, **data: events.append((name, data)))
    return result, dict(events)


@pytest.mark.parametrize("characters_per_token, counts_the_answer", [
    (4.6, True), (3.2, True), (3.2, False), (2.2, True), (1.5, True), (1.5, False),
], ids=["English", "German", "German, answer not counted", "dense", "Chinese", "Chinese, answer not counted"])
def test_a_text_that_is_too_long_for_the_plan_is_cut_for_the_same_model(groq, characters_per_token, counts_the_answer):
    def plan(body):
        requested = _tokens(body, characters_per_token, counts_the_answer)
        return _too_large(requested) if requested > LIMIT else (200, ANSWERS["api.groq.com"])

    calls, waited = groq(plan)
    text = "".join(f"{i:04d} net zero by 2045. " for i in range(1000))[:20_000]
    result, events = _run(text)

    assert result["model_used"] == analyzer.GROQ_MODELS[0]
    assert len(calls) == 2 and not waited
    read = _text_of(calls[1])
    assert text.startswith(read)
    # The page says how much was read. A good part of what the plan has room for is used.
    assert events["model_used"]["shortened_to"] == len(read)
    assert _tokens(calls[1]["body"], characters_per_token, counts_the_answer) > LIMIT / 2


def test_one_cut_is_enough_when_sentences_come_twice(groq):
    """What stands below the text once more gets no shorter when the text is cut."""
    checks = "".join(f"In factory {i} an auditor {'looked at every machine and ' * 10}found it ISO 14001 certified.\n"
                     for i in range(6))
    goals = "".join(f"Goal {i} is to emit less {'in every shop and ' * 14}from a 2019 baseline.\n" for i in range(3))
    needed = []
    for characters_per_token in (3.1, 3, 2.9, 2.8, 2.7, 2.6, 2.5):
        def plan(body):
            requested = _tokens(body, characters_per_token)
            return _too_large(requested) if requested > LIMIT else (200, ANSWERS["api.groq.com"])

        calls, _ = groq(plan)
        calls.clear()
        _run((checks + goals + "Net zero by 2045. " * 500)[:8000])
        needed.append(len(calls))
    assert max(needed) == 2


def test_a_text_that_fits_is_not_called_shortened(groq):
    groq(lambda body: (200, ANSWERS["api.groq.com"]))
    _, events = _run("Net zero by 2045. " * 400)
    assert "shortened_to" not in events["model_used"]


def test_a_refusal_without_numbers_halves_the_text_twice_at_most(groq):
    calls, _ = groq(lambda body: (413, {"error": {"message": "Payload Too Large"}}))
    result, _ = _run("x" * 8000)
    assert result is None
    assert [len(_text_of(call)) for call in calls] == [8000, 4000, 2000] * len(analyzer.GROQ_MODELS)


def test_a_text_is_never_cut_to_almost_nothing(groq):
    calls, _ = groq(lambda body: _too_large(30_000))
    assert _run("x" * 8000)[0] is None
    assert len(calls) == len(analyzer.GROQ_MODELS)


def _busy(seconds) -> tuple:
    return 429, {"error": {"message": "Rate limit reached"}}, {"retry-after": str(seconds)}


def test_when_every_model_is_busy_the_first_one_free_is_asked_once_more(groq):
    waits = {analyzer.GROQ_MODELS[0]: 34, analyzer.GROQ_MODELS[1]: 12}

    def plan(body):
        # pop: the second time it isn't busy any more
        seconds = waits.pop(body["model"], None)
        return _busy(seconds) if seconds else (200, ANSWERS["api.groq.com"])

    calls, waited = groq(plan)
    result, _ = _run("Net zero by 2045.")
    assert result["model_used"] == analyzer.GROQ_MODELS[1]
    assert waited == [13] and len(calls) == 3


@pytest.mark.parametrize("seconds, waited_for", [(20, [21]), (3456, []), ("soon", [])])
def test_nobody_waits_twice_or_for_an_hour(groq, seconds, waited_for):
    calls, waited = groq(lambda body: _busy(seconds))
    assert _run("Net zero by 2045.")[0] is None
    assert waited == waited_for
    assert len(calls) == len(analyzer.GROQ_MODELS) + len(waited_for)


def test_the_points_are_not_left_to_chance(groq):
    """With a little chance, one text of IKEA got 43, 47 and 61 points. Without it, 45, 48 and 48."""
    calls, _ = groq(lambda body: (200, ANSWERS["api.groq.com"]))
    _run("Net zero by 2045.")
    assert (calls[0]["body"]["temperature"], calls[0]["body"]["seed"]) == (0, 1)


def test_groq_models_leave_room_for_the_answer(groq):
    calls, _ = groq(lambda body: (200, ANSWERS["api.groq.com"]))
    for model in ("openai/gpt-oss-120b", "qwen/qwen3.8-27b", "another/model"):
        analyzer.analyze_with_groq("Example Energy", "Net zero.", [], "No data", model)
    assert [call["body"].get("reasoning_effort") for call in calls] == ["low", "none", None]
