"""
Both services in one process: the web service, and the scoring service that
only the web service talks to. Start it with:  python server.py

Settings, next to the ones in .env.example:
  HOST, PORT             where the web service listens (127.0.0.1, 8000)
  ANALYSIS_SERVICE_URL   where it finds the scoring service (http://127.0.0.1:8001)
"""
import asyncio
import importlib.util
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

import uvicorn

ROOT = Path(__file__).resolve().parent


def load_app(folder: str):
    """The app in <folder>/main.py. Both files have the same name, so each is loaded under its own."""
    sys.path.insert(0, str(ROOT / folder))
    spec = importlib.util.spec_from_file_location(f"{folder}_main", ROOT / folder / "main.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module.app


async def main():
    scoring = urlsplit(os.environ.setdefault("ANALYSIS_SERVICE_URL", "http://127.0.0.1:8001"))
    services = [
        uvicorn.Config(load_app("analysis"), host="127.0.0.1", port=scoring.port),
        uvicorn.Config(load_app("backend"), host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", "8000"))),
    ]
    await asyncio.gather(*(uvicorn.Server(config).serve() for config in services))


if __name__ == "__main__":
    asyncio.run(main())
