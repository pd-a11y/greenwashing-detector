import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

load_dotenv()

# Route imports load DB configuration at module scope, so dotenv must be
# populated first (CACHE_TTL_HOURS / SUPABASE_TIMEOUT_SECONDS included).
from routes.analyze import router as analyze_router

app = FastAPI(title="Greenwashing Detector API")

# Far more than the site ever sends: it cuts a text before it sends it.
_MAX_REQUEST_BYTES = 1_000_000


@app.middleware("http")
async def refuse_huge_requests(request: Request, call_next):
    if int(request.headers.get("content-length") or 0) > _MAX_REQUEST_BYTES:
        return JSONResponse({"error": "The request is too large"}, status_code=413)
    return await call_next(request)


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
