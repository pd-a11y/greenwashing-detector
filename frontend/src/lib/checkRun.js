// One check at a time: starting it, asking how far it is, and picking it up
// again after a reload.
//
// Every start costs money. So the same check is never started twice at once,
// and a run the server knows is asked for again, not started again. The asking
// goes on while the visitor looks at other pages of the site. Nothing here can
// stop the server: cancelling only ends the waiting.
import { useSyncExternalStore } from "react";
import { getReport, startCheck } from "../api/client.js";
import { firstPart } from "./limits.js";

const KEY = "gc.check.run";
const START_WITHIN = 180_000;   // a server that was asleep mostly needs less than a minute to wake up
const ANSWER_WITHIN = 10_000;
const PAGE_IS_LEAVING = 1_000;
const ASK_EVERY = 2_000;

// How long something may go on before it is believed. The server may not know
// a run yet that it has only just taken on.
const PATIENCE = { lost_contact: 45_000, not_found_on_server: 15_000 };

/*
 * The run on screen, or null:
 *   id         what the server calls it; null until it has answered
 *   company    as it was typed
 *   input      { type: "company" | "claim" | "pdf", text, length, pages, pagesRead }
 *   startedAt  when the button was pressed
 *   events     what the server has reported, in the order it happened
 *   lost       the last question had no answer
 *   end        null, { report }, or { reason } when there is no score
 *   seen       the visitor has seen the page that says why there is no score
 */
let run;
let request = null;
const listeners = new Set();

/** We gave up asking, but the server may still have the run. */
const isOutOfReach = ({ end }) => end?.reason === "lost_contact";

/* ---------- kept in this tab ---------- */

function restore() {
  try {
    const { id, company, input, startedAt } = JSON.parse(sessionStorage.getItem(KEY));
    if (!company || !input.type) return null;
    // Without an id there is nothing to ask for. Say so once, not on every reload.
    if (!id) sessionStorage.removeItem(KEY);
    return {
      id, company, input, startedAt, events: [], lost: false, end: id ? null : { reason: "interrupted" }, seen: false,
    };
  } catch {
    return null;
  }
}

function keep() {
  try {
    if (run && (!run.end || isOutOfReach(run))) {
      const { id, company, input, startedAt } = run;
      sessionStorage.setItem(KEY, JSON.stringify({ id, company, input, startedAt }));
    } else {
      sessionStorage.removeItem(KEY);
    }
  } catch {
    // No storage: the check still runs, it just doesn't survive a reload.
  }
}

function change(next) {
  run = next && { ...run, ...next };
  keep();
  listeners.forEach(listener => listener());
}

function current() {
  if (run === undefined) run = restore();
  return run;
}

const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useRun = () => useSyncExternalStore(subscribe, current, current);

/** The run that hasn't ended, or null. */
export const runUnderWay = () => (current() && !run.end ? run : null);

/* ---------- requests ---------- */

/** Ends the request that is under way and makes room for the next. */
function takeOver() {
  request?.abort();
  request = new AbortController();
  return request.signal;
}

/**
 * A request that also ends when it takes too long. It counts the seconds in
 * which the page runs: a phone stops a page while its owner is in another app.
 */
async function within(limit, signal, send) {
  const own = new AbortController();
  const end = () => own.abort();
  let left = limit;
  const timer = setInterval(() => {
    left -= 1_000;
    if (left <= 0) end();
  }, 1_000);
  signal.addEventListener("abort", end);
  try {
    return await send(own.signal);
  } finally {
    clearInterval(timer);
    signal.removeEventListener("abort", end);
  }
}

const pause = (time, signal) => new Promise(done => {
  const timer = setTimeout(done, time);
  signal.addEventListener("abort", () => { clearTimeout(timer); done(); }, { once: true });
});

/** Takes in what the server said about this run. */
function hear(answer) {
  const { error, status, events } = answer;
  // The list comes from the server's memory and can be missing for a moment.
  // What was reported once stays reported.
  const heard = Array.isArray(events) && events.length > run.events.length ? events : run.events;
  if (error) {
    change({ end: { reason: error } });
  } else if (status === "completed") {
    change({ end: { report: answer } });
  } else if (status === "failed") {
    change({ events: heard, end: { reason: answer.fail_reason || "The server gave no reason." } });
  } else {
    change({ id: run.id || answer.id || answer.job_id, events: heard, lost: false });
  }
}

/** Why an answer tells us nothing about the run, or null when it does. */
function gapIn(answer) {
  if (!answer) return "lost_contact";
  return answer.error === "Job not found" ? "not_found_on_server" : null;
}

/** Asks until the run has ended, or there was nothing to learn for too long. */
async function ask() {
  const signal = takeOver();
  let lasted = {};
  while (!signal.aborted) {
    const askedAt = Date.now();
    const answer = await within(ANSWER_WITHIN, signal, own => getReport(run.id, own)).catch(() => null);
    if (signal.aborted) return;
    const gap = gapIn(answer);
    if (gap) {
      // Only the time spent trying counts, not the hour a phone was asleep.
      const tried = Math.min(Date.now() - askedAt, ANSWER_WITHIN) + ASK_EVERY;
      lasted = { ...lasted, [gap]: (lasted[gap] ?? 0) + tried };
      change({ lost: true, end: lasted[gap] >= PATIENCE[gap] ? { reason: gap } : null });
    } else {
      lasted = {};
      hear(answer);
    }
    if (run.end) return;
    await pause(ASK_EVERY, signal);
  }
}

/* ---------- what the page can do ---------- */

/** @param given { type, text, length, pages, pagesRead }; only the type for a company name */
export async function startRun(company, given) {
  const input = { ...given, text: given.text ? firstPart(given.text) : null };
  const isTheSame = runUnderWay() && run.company === company &&
    run.input.type === input.type && run.input.text === input.text;
  if (isTheSame) return;

  const signal = takeOver();
  change({ id: null, company, input, startedAt: Date.now(), events: [], lost: false, end: null, seen: false });
  const answer = await within(START_WITHIN, signal, own => startCheck({ company, text: input.text }, own))
    .catch(async error => {
      if (error.kind === "limit_reached" || error.kind === "offline") return { error: error.kind };
      // An answer that makes no sense is explained under "Technical details".
      if (error.kind === "bad_answer") return { error: error.message };
      // No answer at all: the server can't be reached. Or the page is being
      // reloaded, which ends its requests a moment before it is gone itself.
      await pause(PAGE_IS_LEAVING, signal);
      return { error: "unreachable" };
    });
  if (signal.aborted) return;
  hear(answer || {});
  if (run.end) return;
  if (!run.id) change({ end: { reason: "The server sent no id for this check." } });
  else ask();
}

/** Call it when the site opens: it goes on asking about a run from before a reload. */
export function resumeRun() {
  if (runUnderWay()?.id) ask();
}

/** Goes on asking for the same run when only the contact was lost. Otherwise it starts a new one. */
export function tryAgain() {
  if (isOutOfReach(run)) {
    change({ end: null, seen: false });
    ask();
  } else {
    startRun(run.company, run.input);
  }
}

/** Stop waiting and forget the run. */
export function forgetRun() {
  request?.abort();
  change(null);
}

/** Call it when the page says why there is no score. */
export function sawFailure() {
  if (current()?.end?.reason && !run.seen) change({ seen: true });
}

/** For someone who comes to check something else: an earlier failure is no longer of interest. */
export function forgetFailure() {
  if (current()?.end?.reason) forgetRun();
}
