// The only file that talks to the server. With live checks off it must stay
// silent, and an error must never look like an answer.
import { afterEach, describe, it, expect, vi } from "vitest";

async function clientWith(setting, serverUrl = "") {
  vi.resetModules();
  vi.stubEnv("VITE_LIVE_CHECKS", setting);
  vi.stubEnv("VITE_SERVER_URL", serverUrl);
  return import("../api/client.js");
}
const answering = (body, init) => vi.fn(async () => new Response(
  typeof body === "string" ? body : JSON.stringify(body), init));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("with live checks off", () => {
  it.each(["", "false", "off", "0"])("never calls the server (VITE_LIVE_CHECKS=%j)", async setting => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { startCheck, getReport, getHistory } = await clientWith(setting);
    for (const ask of [() => startCheck({ company: "A" }), () => getReport("1"), () => getHistory()]) {
      await expect(ask()).rejects.toMatchObject({ kind: "switched_off" });
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("with live checks on", () => {
  it("sends the company, and the text only when there is one", async () => {
    const fetch = answering({ job_id: "1", status: "processing" });
    vi.stubGlobal("fetch", fetch);
    const { startCheck } = await clientWith("true");
    await startCheck({ company: "Example Energy" });
    await startCheck({ company: "Example Energy", text: "Net zero by 2040." });
    const bodies = fetch.mock.calls.map(([, options]) => JSON.parse(options.body));
    expect(fetch.mock.calls[0][0]).toBe("/api/analyze");
    expect(bodies).toEqual([
      { company_name: "Example Energy", manual_content: null },
      { company_name: "Example Energy", manual_content: "Net zero by 2040." },
    ]);
  });

  it("escapes an id before it becomes part of an address", async () => {
    const fetch = answering({});
    vi.stubGlobal("fetch", fetch);
    const { getReport } = await clientWith("true");
    await getReport("../history?x=1");
    expect(fetch.mock.calls[0][0]).toBe("/api/report/..%2Fhistory%3Fx%3D1");
  });

  it("tells a server that is away from one that answers wrongly", async () => {
    const { getReport } = await clientWith("true");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    await expect(getReport("1")).rejects.toMatchObject({ kind: "unreachable" });
    for (const status of [502, 503, 504]) {
      vi.stubGlobal("fetch", answering("", { status }));
      await expect(getReport("1")).rejects.toMatchObject({ kind: "unreachable", status });
    }
    vi.stubGlobal("fetch", answering({ detail: "no" }, { status: 422 }));
    await expect(getReport("1")).rejects.toMatchObject({ kind: "bad_answer", status: 422 });
    vi.stubGlobal("fetch", answering("<!doctype html>"));
    await expect(getReport("1")).rejects.toMatchObject({ kind: "bad_answer" });
  });

  it("lets a request that was stopped on purpose stay an AbortError", async () => {
    const { getReport } = await clientWith("true");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new DOMException("stopped", "AbortError"); }));
    await expect(getReport("1")).rejects.toMatchObject({ name: "AbortError" });
  });

  it("returns an empty history when the answer has no list", async () => {
    const { getHistory } = await clientWith("true");
    vi.stubGlobal("fetch", answering({ results: [{ job_id: "1" }] }));
    expect(await getHistory()).toEqual([{ job_id: "1" }]);
    vi.stubGlobal("fetch", answering({}));
    expect(await getHistory()).toEqual([]);
  });
});

describe("with a server at an address of its own", () => {
  const SERVER = "https://server.example";
  const json = (body, init) => new Response(JSON.stringify(body), init);

  afterEach(() => { vi.useRealTimers(); });

  it("asks there, whether or not the address ends in a slash", async () => {
    const fetch = answering({});
    vi.stubGlobal("fetch", fetch);
    const { getReport } = await clientWith("true", ` ${SERVER}/ `);
    await getReport("1");
    expect(fetch.mock.calls[0][0]).toBe(`${SERVER}/api/report/1`);
  });

  it("sends a check once, and only when the server itself is up", async () => {
    vi.useFakeTimers();
    const answers = [
      () => { throw new TypeError("Failed to fetch"); },
      () => new Response("<html>Starting…</html>", { status: 503 }),
      () => json({ status: "ok" }),
      () => json({ job_id: "1", status: "processing" }),
    ];
    const fetch = vi.fn(async () => answers.shift()());
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("navigator", { onLine: true });
    const { startCheck } = await clientWith("true", SERVER);
    const started = startCheck({ company: "Example Energy" }, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await started).toMatchObject({ job_id: "1" });
    expect(fetch.mock.calls.map(([url]) => url.replace(SERVER, "")))
      .toEqual(["/health", "/health", "/health", "/api/analyze"]);
  });

  it("doesn't wait for the server without a connection", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    vi.stubGlobal("navigator", { onLine: false });
    const { startCheck } = await clientWith("true", SERVER);
    await expect(startCheck({ company: "Example Energy" })).rejects.toMatchObject({ kind: "unreachable" });
  });

  it("wakes it once, not at every key", async () => {
    const fetch = answering({ status: "ok" });
    vi.stubGlobal("fetch", fetch);
    const { wakeServer } = await clientWith("true", SERVER);
    wakeServer();
    wakeServer();
    expect(fetch.mock.calls).toEqual([[`${SERVER}/health`]]);
  });

  it.each([["true", ""], ["", SERVER]])("has nothing to wake with live checks %j and server %j", async (setting, url) => {
    const fetch = answering({ status: "ok" });
    vi.stubGlobal("fetch", fetch);
    const { wakeServer } = await clientWith(setting, url);
    wakeServer();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says when the server has reached its limit", async () => {
    vi.stubGlobal("fetch", answering({ error: "limit_reached" }, { status: 429 }));
    const { getReport } = await clientWith("true", SERVER);
    await expect(getReport("1")).rejects.toMatchObject({ kind: "limit_reached", status: 429 });
  });
});
