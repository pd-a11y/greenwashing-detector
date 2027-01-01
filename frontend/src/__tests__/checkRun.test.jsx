// Following a check: every start costs money, so a run is never started twice
// by accident, and one that goes on is never given up too early.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const server = vi.hoisted(() => ({ startCheck: vi.fn(), getReport: vi.fn() }));
vi.mock("../api/client.js", () => server);

const COMPANY = "Example Energy";
const CLAIM = { type: "claim", text: "Net zero by 2045.", length: 17 };
const RUNNING = { status: "processing", events: [{ name: "manual_content", data: { chars: 17 } }] };

let page;

/** Loads the page's code anew. What the tab has stored stays, as in a reload. */
async function reload() {
  vi.resetModules();
  page = await import("../lib/checkRun.js");
}

/** The run as a page would draw it. */
function shown() {
  let run;
  renderToStaticMarkup(createElement(() => { run = page.useRun(); return null; }));
  return run;
}

const seconds = count => vi.advanceTimersByTimeAsync(count * 1000);

beforeEach(async () => {
  vi.useFakeTimers();
  const kept = new Map();
  vi.stubGlobal("sessionStorage", {
    getItem: key => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, value),
    removeItem: key => kept.delete(key),
  });
  server.startCheck.mockReset().mockResolvedValue({ job_id: "j1", status: "processing" });
  server.getReport.mockReset().mockResolvedValue(RUNNING);
  await reload();
});

afterEach(() => {
  page.forgetRun();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Someone presses the button. */
async function start() {
  page.startRun(COMPANY, CLAIM);
  await seconds(1);
}

describe("starting", () => {
  it("does not start the same check twice while it runs", async () => {
    page.startRun(COMPANY, CLAIM);
    page.startRun(COMPANY, CLAIM);
    await seconds(3);
    page.startRun(COMPANY, CLAIM);
    expect(server.startCheck).toHaveBeenCalledTimes(1);

    page.startRun(COMPANY, { ...CLAIM, text: "Another claim." });
    expect(server.startCheck).toHaveBeenCalledTimes(2);
  });

  it.each(["unreachable", "offline", "limit_reached"])("says why it didn't work: %s", async kind => {
    server.startCheck.mockRejectedValue(Object.assign(new Error("No."), { kind }));
    await start();
    expect(shown().end).toEqual({ reason: kind });
  });

  it("gives a server that is waking up three minutes", async () => {
    server.startCheck.mockImplementation((given, signal) => new Promise((done, fail) => {
      signal.addEventListener("abort", () => fail(new DOMException("Too long.", "AbortError")));
    }));
    await start();
    await seconds(170);
    expect(shown().end).toBeNull();
    await seconds(15);
    expect(shown().end).toEqual({ reason: "unreachable" });
  });
});

describe("a reload", () => {
  it("goes on with the same run", async () => {
    await start();
    await reload();
    expect(shown()).toMatchObject({ id: "j1", company: COMPANY, end: null });

    server.getReport.mockClear();
    page.resumeRun();
    await seconds(0);
    expect(server.getReport.mock.calls[0][0]).toBe("j1");
    expect(server.startCheck).toHaveBeenCalledTimes(1);
  });

  it("says once that a check without an answer yet was interrupted", async () => {
    server.startCheck.mockReturnValue(new Promise(() => {}));
    page.startRun(COMPANY, CLAIM);
    await reload();
    expect(shown().end).toEqual({ reason: "interrupted" });
    await reload();
    expect(shown()).toBeNull();
  });
});

describe("asking how far it is", () => {
  it("keeps what was reported when an answer comes without it", async () => {
    await start();
    expect(shown().events).toHaveLength(1);
    server.getReport.mockResolvedValue({ status: "processing" });
    await seconds(4);
    expect(shown().events).toHaveLength(1);
  });

  it("ends with the report, or with the reason why there is none", async () => {
    const report = { status: "completed", score: 52 };
    server.getReport.mockResolvedValue(report);
    await start();
    expect(shown().end).toEqual({ report });

    // What the server reported last can say more about the reason.
    const events = [{ name: "scraping_blocked", data: { pages: ["https://example.com/planet"] } }];
    server.getReport.mockResolvedValue({ status: "failed", fail_reason: "scraping_blocked", events });
    await start();
    expect(shown()).toMatchObject({ events, end: { reason: "scraping_blocked" } });
  });

  it("gives up after 45 seconds of silence, and then asks for the same run again", async () => {
    await start();
    server.getReport.mockRejectedValue(new Error("offline"));
    await seconds(10);
    expect(shown()).toMatchObject({ lost: true, end: null });
    await seconds(45);
    expect(shown().end).toEqual({ reason: "lost_contact" });

    server.getReport.mockResolvedValue(RUNNING);
    page.tryAgain();
    await seconds(0);
    expect(shown()).toMatchObject({ id: "j1", lost: false, end: null });
    expect(server.startCheck).toHaveBeenCalledTimes(1);
  });

  // The server may not know a run yet that it has only just taken on.
  it("does not take one “not found” for an answer", async () => {
    await start();
    server.getReport.mockResolvedValue({ error: "Job not found" });
    await seconds(6);
    expect(shown()).toMatchObject({ lost: true, end: null });
    server.getReport.mockResolvedValue(RUNNING);
    await seconds(3);
    expect(shown()).toMatchObject({ lost: false, end: null });

    server.getReport.mockResolvedValue({ error: "Job not found" });
    await seconds(20);
    expect(shown().end).toEqual({ reason: "not_found_on_server" });
  });

  it("stops when the check is cancelled", async () => {
    await start();
    expect(server.getReport).toHaveBeenCalled();
    page.forgetRun();
    server.getReport.mockClear();
    await seconds(10);
    expect(server.getReport).not.toHaveBeenCalled();
    expect(shown()).toBeNull();
    await reload();
    expect(shown()).toBeNull();
  });
});

// The visitor may be on another page when a check ends without a score.
describe("a failure", () => {
  it("is no longer news once the visitor has seen why, and goes when they check something else", async () => {
    server.getReport.mockResolvedValue({ status: "failed", fail_reason: "analysis_failed" });
    await start();
    expect(shown()).toMatchObject({ end: { reason: "analysis_failed" }, seen: false });
    page.sawFailure();
    expect(shown()).toMatchObject({ end: { reason: "analysis_failed" }, seen: true });
    page.forgetFailure();
    expect(shown()).toBeNull();
  });

  it("is news again when trying once more fails as well", async () => {
    await start();
    server.getReport.mockRejectedValue(new Error("offline"));
    await seconds(60);
    page.sawFailure();
    page.tryAgain();
    expect(shown()).toMatchObject({ end: null, seen: false });
  });

  it("is not what a run that goes on has", async () => {
    await start();
    page.sawFailure();
    page.forgetFailure();
    expect(shown()).toMatchObject({ id: "j1", end: null, seen: false });
  });
});
