"""Try every key in .env once, and say what can be checked with them.

    python scripts/try_keys.py

It costs one search at Serper and one request for each model. Keys are never
printed. Useful before the first live check, and when a provider has retired a
model.
"""
import asyncio
import sys
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
sys.path.insert(0, str(ROOT / "analysis"))

import analyzer  # noqa: E402
import scraper  # noqa: E402

TEXT = (
    "By 2030 we will cut the emissions from our own operations by half compared with 2019. "
    "An outside auditor checks our figures every year. We are the greenest choice for the planet."
)


def try_search() -> bool:
    if not analyzer._has_key("SERPER_API_KEY"):
        print("Search: no key (SERPER_API_KEY)")
        return False
    found = asyncio.run(scraper._search_esg("Patagonia"))   # prints the reason when it fails
    print("Search: FAILED" if found is None else f"Search: works, {len(found)} results")
    return found is not None


def try_model(ask, model: str) -> tuple[bool, str]:
    try:
        result = analyzer._process_result(ask("Example Energy", TEXT, [], "No data", model), [])
        return True, f"works, score {result['score']}"
    except httpx.HTTPStatusError as error:
        return False, f"FAILED, {error.response.status_code}: {' '.join(error.response.text.split())[:200]}"
    except Exception as error:  # whatever goes wrong, the next model gets its turn
        return False, f"FAILED, {type(error).__name__}: {str(error)[:200]}"


def try_models() -> bool:
    any_works = False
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
            works, outcome = try_model(ask, model)
            any_works = any_works or works
            print(f"{provider} {model}: {outcome} ({time.monotonic() - started:.1f} s)")
    return any_works


def main() -> int:
    if not (ROOT / ".env").exists():
        print("There is no .env yet. Copy .env.example to .env and fill in your keys.")
    search, model = try_search(), try_models()
    print()
    if not model:
        print("NOT READY: no language model answered, so nothing can be scored.")
        return 1
    print("READY: company names, pasted text and PDFs can be checked." if search
          else "READY for pasted text and PDFs. Company names need the search as well.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
