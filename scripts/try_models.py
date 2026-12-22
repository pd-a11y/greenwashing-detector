"""Ask every model that has a key once, and say which of them answer.

    python scripts/try_models.py

Reads .env. Each model costs one request at its provider. Useful before the
first live check, and whenever a provider retires a model.
"""
import sys
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
sys.path.insert(0, str(ROOT / "analysis"))

import analyzer  # noqa: E402

TEXT = (
    "By 2030 we will cut the emissions from our own operations by half compared with 2019. "
    "An outside auditor checks our figures every year. We are the greenest choice for the planet."
)

for provider, key, models, ask in (
    ("Gemini", "GEMINI_API_KEY", analyzer.GEMINI_MODELS, analyzer.analyze_with_gemini),
    ("Groq", "GROQ_API_KEY", analyzer.GROQ_MODELS, analyzer.analyze_with_groq),
    ("Claude", "ANTHROPIC_API_KEY", analyzer.CLAUDE_MODELS, analyzer.analyze_with_claude),
):
    if not analyzer._has_key(key):
        print(f"{provider}: no key ({key})")
        continue
    for model in models:
        started = time.monotonic()
        try:
            result = analyzer._process_result(ask("Example Energy", TEXT, [], "No data", model), [])
            outcome = f"works, score {result['score']}"
        except httpx.HTTPStatusError as error:
            outcome = f"FAILED, {error.response.status_code}: {' '.join(error.response.text.split())[:200]}"
        except Exception as error:  # whatever goes wrong, the next model gets its turn
            outcome = f"FAILED, {type(error).__name__}: {str(error)[:200]}"
        print(f"{provider} {model}: {outcome} ({time.monotonic() - started:.1f} s)")
