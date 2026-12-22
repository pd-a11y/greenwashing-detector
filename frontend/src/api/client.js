// The only place that talks to the server.
//
// Three promises: with live checks off nothing is sent; an error is never
// mistaken for an answer; and every failure says what kind it was.
import { LIVE_CHECKS, SERVER_URL } from "../config.js";

export class ApiError extends Error {
  /** @param kind "switched_off" | "unreachable" | "limit_reached" | "bad_answer" */
  constructor(kind, message, status = null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

function kindOf(status) {
  if (status === 429) return "limit_reached";
  // A gateway in front of a stopped server answers 502 to 504.
  return status >= 502 && status <= 504 ? "unreachable" : "bad_answer";
}

async function call(path, options = {}) {
  if (!LIVE_CHECKS) throw new ApiError("switched_off", "Live checks are switched off on this site.");
  let response;
  try {
    response = await fetch(`${SERVER_URL}/api${path}`, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("unreachable", error.message);
  }
  if (!response.ok) {
    throw new ApiError(kindOf(response.status), `The server answered ${response.status}.`, response.status);
  }
  try {
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("bad_answer", "The server’s answer was not JSON.", response.status);
  }
}

/* A free server sleeps when nobody uses it and needs about a minute to wake up. */

const STAYS_AWAKE = 10 * 60_000;
const ASK_AGAIN = 2_000;
let wokenAt = -Infinity;

/**
 * Call it when someone is about to start a check. Then most of that minute is
 * over by the time they press the button. The answer itself doesn't matter.
 */
export function wakeServer() {
  if (!LIVE_CHECKS || !SERVER_URL || Date.now() - wokenAt < STAYS_AWAKE) return;
  wokenAt = Date.now();
  fetch(`${SERVER_URL}/health`).catch(() => { wokenAt = -Infinity; });
}

/**
 * Until the server is up, its host may answer in its place. So a check is only
 * sent once the server has answered itself. The signal ends the waiting.
 */
async function serverIsAwake(signal) {
  while (LIVE_CHECKS && SERVER_URL) {
    try {
      const answer = await fetch(`${SERVER_URL}/health`, { signal });
      if ((await answer.json()).status === "ok") return;
    } catch (error) {
      if (error.name === "AbortError" || !navigator.onLine) throw new ApiError("unreachable", error.message);
    }
    await new Promise(done => { setTimeout(done, ASK_AGAIN); });
  }
}

/** Start a check. `text` is what the person pasted or uploaded, if anything. */
export async function startCheck({ company, text = null }, signal) {
  await serverIsAwake(signal);
  return call("/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: company, manual_content: text }),
    signal,
  });
}

/** One report, finished or still running. Unknown ids come back as { error }. */
export const getReport = (id, signal) => call(`/report/${encodeURIComponent(id)}`, { signal });

/** The last ten reports on the server, whoever ran them. */
export async function getHistory(signal) {
  const data = await call("/history", { signal });
  return Array.isArray(data?.results) ? data.results : [];
}
