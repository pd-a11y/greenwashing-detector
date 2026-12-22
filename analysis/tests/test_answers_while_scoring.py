"""
The service has to answer while a check is running.

The web-service asks GET /result every few seconds and gives up after 3. A
language model can take longer than that, and so can a database that is down.
If either held up the service, a healthy check would look lost.
"""
import os
import sys
import threading
import time

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("USE_MOCK", "true")
os.environ.setdefault("SUPABASE_URL", "https://placeholder.supabase.co")
os.environ.setdefault("SUPABASE_ANON_KEY", "placeholder")

import main as analysis_main  # noqa: E402

TEXT = "Net zero by 2045. We cut our Scope 1 emissions by 12% and run on renewable electricity."


async def _no_news(_company):
    return [], "No data"


def _until(condition, seconds=5):
    end = time.monotonic() + seconds
    while not condition():
        assert time.monotonic() < end, "waited too long"
        time.sleep(0.01)


@pytest.mark.parametrize("slow", ["analyze", "get_db"])
def test_result_is_answered_while_a_step_is_waiting(monkeypatch, slow):
    asked, answered = threading.Event(), threading.Event()
    in_time = []

    def wait_for_the_answer(*_args, **_kwargs):
        if not asked.is_set():
            asked.set()
            in_time.append(answered.wait(timeout=2))
        raise RuntimeError("not available")

    monkeypatch.setattr(analysis_main, "enrich", _no_news)
    monkeypatch.setattr(analysis_main, "get_db", wait_for_the_answer if slow == "get_db" else lambda: 1 / 0)
    if slow == "analyze":
        monkeypatch.setattr(analysis_main, "analyze", wait_for_the_answer)

    job = f"slow-{slow}"
    # As a context manager, so every request runs in the same event loop, as in
    # the real service.
    with TestClient(analysis_main.app) as client:
        client.post("/run", json={"job_id": job, "company_name": "Example Energy", "manual_content": TEXT})
        _until(asked.is_set)
        assert client.get(f"/result/{job}").json()["status"] == "processing"
        answered.set()
        _until(lambda: client.get(f"/result/{job}").json()["status"] in ("completed", "failed"))
    assert in_time == [True]
