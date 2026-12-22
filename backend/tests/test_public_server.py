"""
What changes when the server is open to everybody: a limit on new checks, no
list of other people's reports, and only our own site may ask from a browser.
None of it applies unless it is set.
"""
import importlib
import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SUPABASE_URL", "http://127.0.0.1:9")
os.environ.setdefault("SUPABASE_ANON_KEY", "test")

import main  # noqa: E402
import routes.analyze as routes  # noqa: E402
from limits import DAY, HOUR, CheckLimit, number_from_env  # noqa: E402

client = TestClient(main.app)


class Clock:
    time = 0.0

    def __call__(self):
        return self.time


def test_a_visitor_gets_so_many_checks_an_hour():
    clock = Clock()
    limit = CheckLimit(per_visitor_and_hour=2, per_day=None, now=clock)
    assert [limit.allows("a") for _ in range(3)] == [True, True, False]
    assert limit.allows("b")
    clock.time = HOUR
    assert limit.allows("a")


def test_all_visitors_together_get_so_many_checks_a_day():
    clock = Clock()
    limit = CheckLimit(per_visitor_and_hour=None, per_day=2, now=clock)
    assert [limit.allows(who) for who in "abc"] == [True, True, False]
    clock.time = DAY
    assert limit.allows("c")


def test_a_refused_check_does_not_count():
    clock = Clock()
    limit = CheckLimit(per_visitor_and_hour=1, per_day=10, now=clock)
    limit.allows("a")
    clock.time = HOUR / 2
    assert not limit.allows("a")
    clock.time = HOUR
    assert limit.allows("a")


@pytest.mark.parametrize("value, number", [(None, None), ("", None), (" 5 ", 5), ("0", 0)])
def test_a_missing_setting_means_no_limit(monkeypatch, value, number):
    monkeypatch.delenv("CHECKS_PER_DAY", raising=False)
    if value is not None:
        monkeypatch.setenv("CHECKS_PER_DAY", value)
    assert number_from_env("CHECKS_PER_DAY") == number
    assert CheckLimit(None, number).allows("a") is (number != 0)


@pytest.fixture
def quick_start(monkeypatch):
    """New checks are counted but not run, and there is no database to wait for."""
    started = []

    class Service:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *error):
            return False

        async def post(self, url, json, timeout):
            started.append(json["company_name"])

    monkeypatch.setattr(routes.httpx, "AsyncClient", Service)
    monkeypatch.setattr(routes, "create_job", lambda *args: None)
    monkeypatch.setattr(routes, "get_cached_company",
                        lambda name: {"job_id": "local:bp"} if name == "BP" else None)
    return started


def check(company, visitor):
    return client.post("/api/analyze", json={"company_name": company}, headers={"X-Forwarded-For": f"{visitor}, 10.0.0.1"})


def test_the_site_is_told_when_the_limit_is_reached(monkeypatch, quick_start):
    monkeypatch.setattr(routes, "_check_limit", CheckLimit(per_visitor_and_hour=1, per_day=None))
    assert check("Acme", "1.1.1.1").json()["status"] == "processing"
    refused = check("Acme", "1.1.1.1")
    assert (refused.status_code, refused.json()) == (429, {"error": "limit_reached"})
    assert check("BP", "1.1.1.1").json()["status"] == "completed"    # there already, so it is free
    assert check("Acme", "2.2.2.2").status_code == 200
    assert quick_start == ["Acme", "Acme"]


def test_nobody_sees_the_checks_of_others(monkeypatch):
    monkeypatch.setattr(routes, "get_history", lambda: [{"job_id": "1", "company_name": "Acme"}])
    monkeypatch.setattr(routes, "_fetch_relay_history", lambda: [])
    assert len(client.get("/api/history").json()["results"]) == 1
    monkeypatch.setenv("LIST_REPORTS", "false")
    assert client.get("/api/history").json() == {"results": []}


def test_only_the_named_sites_may_ask_from_a_browser(monkeypatch):
    def allowed(app, origin):
        return TestClient(app).get("/health", headers={"Origin": origin}).headers.get("access-control-allow-origin")

    assert allowed(main.app, "https://anywhere.example") == "*"
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://site.example, https://other.example")
    try:
        app = importlib.reload(main).app
        assert allowed(app, "https://other.example") == "https://other.example"
        assert allowed(app, "https://anywhere.example") is None
    finally:
        monkeypatch.undo()
        importlib.reload(main)


def test_a_huge_request_is_refused():
    assert client.post("/api/analyze", content=b"x" * 1_000_001).status_code == 413
