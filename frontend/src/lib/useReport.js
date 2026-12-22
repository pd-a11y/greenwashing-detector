// One report by its address: a bundled sample, one saved in this browser, or
// one on the server, in this order.
import { useCallback, useEffect, useMemo, useState } from "react";
import { getReport } from "../api/client.js";
import { LIVE_CHECKS } from "../config.js";
import { findLocalReport } from "../localHistory.js";
import { liveReport } from "./report.js";
import { sampleBySlug } from "./samples.js";

/** A report that needs no server, or null. */
export function reportAtHand(id) {
  const sample = sampleBySlug(id);
  if (sample) return sample;
  const saved = findLocalReport(id);
  return saved ? liveReport(saved.report, saved.input) : null;
}

function read({ data, error }) {
  if (error) return { status: "error", details: error.message };
  if (!data || data.error) return { status: "missing" };
  if (data.status === "failed") {
    const wasGivenText = data.events?.some(event => event.name === "manual_content");
    return {
      status: "failed", reason: data.fail_reason || null, company: data.company_name || null,
      inputType: wasGivenText ? "claim" : "company",
    };
  }
  if (data.status && data.status !== "completed") {
    return { status: "running", company: data.company_name || null };
  }
  return { status: "ready", report: liveReport(data) };
}

/**
 * Always { status, again }, and with it:
 *   ready    report
 *   loading  asking the server
 *   running  the check has not finished; company
 *   failed   the check ended without a score; reason, company, inputType
 *   missing  there is no such report
 *   error    the server did not answer; details, and again() asks once more
 */
export function useReport(id) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState(null);
  const again = useCallback(() => setAttempt(count => count + 1), []);
  const atHand = useMemo(() => (id ? reportAtHand(id) : null), [id]);
  const ask = Boolean(id) && !atHand && LIVE_CHECKS;

  useEffect(() => {
    if (!ask) return undefined;
    const stop = new AbortController();
    getReport(id, stop.signal).then(
      data => setAnswer({ id, attempt, data }),
      error => { if (error.name !== "AbortError") setAnswer({ id, attempt, error }); },
    );
    return () => stop.abort();
  }, [ask, id, attempt]);

  return useMemo(() => {
    if (atHand) return { status: "ready", report: atHand, again };
    if (!ask) return { status: "missing", again };
    if (!answer || answer.id !== id || answer.attempt !== attempt) return { status: "loading", again };
    return { ...read(answer), again };
  }, [atHand, ask, answer, id, attempt, again]);
}
