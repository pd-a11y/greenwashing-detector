// The only place that talks to the server.
//
// Three promises: with live checks off nothing is sent; an error is never
// mistaken for an answer; and every failure says what kind it was.
import { LIVE_CHECKS, SERVER_URL } from "../config.js";

export class ApiError extends Error {
  /** @param kind "switched_off" | "offline" | "unreachable" | "limit_reached" | "bad_answer" */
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

const noAnswer = error => new ApiError(navigator.onLine === false ? "offline" : "unreachable", error.message);

const wait = time => new Promise(done => { setTimeout(done, time); });

/* ---------- where the server answers ---------- */

// A public server is asked at its own address first. There it sees who asks, and
// counts the checks of each visitor. But it lets in only the site's main address,
// not the ones Vercel gives to each deployment, and some networks block it. So
// there is a second way: this site passes the question on (vercel.json).
const THIS_SITE = "";
const OTHER_WAY_AFTER = 20_000;    // longer than it usually sleeps on
let server = SERVER_URL;

async function answersAt(address, signal) {
  const answer = await fetch(`${address}/health`, { signal });
  // Until the server is up, its host may answer in its place.
  if ((await answer.json()).status !== "ok") throw new Error("This was not the server.");
  return address;
}

/** Tries the way that worked last, then both. Remembers what worked, and throws when nothing did. */
async function findServer(signal) {
  const usual = answersAt(server, signal);
  const other = server === SERVER_URL ? THIS_SITE : SERVER_URL;
  const found = await Promise.race([usual, wait(OTHER_WAY_AFTER)]).catch(() => undefined);
  server = found ?? await Promise.any([usual, answersAt(other, signal)]);
}

/** Only a question is asked again the other way. A check could start twice. */
async function send(path, options) {
  const ask = () => fetch(`${server}/api${path}`, options);
  try {
    return await ask();
  } catch (error) {
    if (!SERVER_URL || error.name === "AbortError" || options.method === "POST") throw error;
    await findServer(options.signal);
    return ask();
  }
}

async function call(path, options = {}) {
  if (!LIVE_CHECKS) throw new ApiError("switched_off", "Live checks are switched off on this site.");
  let response;
  try {
    response = await send(path, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw noAnswer(error);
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

/* ---------- a free server sleeps when nobody uses it, and mostly needs less than a minute to wake up ---------- */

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
  findServer().catch(() => { wokenAt = -Infinity; });
}

/** A check is only sent once the server itself has answered. The signal ends the waiting. */
async function serverIsAwake(signal) {
  while (LIVE_CHECKS && SERVER_URL) {
    try {
      return await findServer(signal);
    } catch (error) {
      if (signal?.aborted || navigator.onLine === false) throw noAnswer(error);
    }
    await wait(ASK_AGAIN);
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
