import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

# Route imports load DB configuration at module scope, so dotenv must be
# populated first (CACHE_TTL_HOURS / SUPABASE_TIMEOUT_SECONDS included).
from routes.analyze import router as analyze_router

app = FastAPI(title="Greenwashing Detector API")

# Far more than the site ever sends: it cuts a text before it sends it.
_MAX_REQUEST_BYTES = 1_000_000


class RefuseHugeRequests:
    """Counts what really arrives, because a request doesn't have to say how large it is."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        arrived = 0

        async def count():
            nonlocal arrived
            message = await receive()
            arrived += len(message.get("body", b""))
            if arrived > _MAX_REQUEST_BYTES:
                raise HTTPException(413, "The request is too large")
            return message

        await self.app(scope, count, send)


app.add_middleware(RefuseHugeRequests)


# The sites whose pages may ask this server, separated by commas. Any site may
# when nothing is set, as on your own computer.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in (os.environ.get("ALLOWED_ORIGINS") or "*").split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analyze_router, prefix="/api")

@app.get("/health")
def health():
    return {"status": "ok"}
