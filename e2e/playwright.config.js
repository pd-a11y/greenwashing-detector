// e2e/playwright.config.js
//
// Browser-level end-to-end tests for the whole project.
//
// `webServer` starts what also runs in production — no mocked fetch, no
// TestClient shortcuts:
//
//   Chromium → Vite (:5173) → server.py: web service (:8000) → scoring service (:8001)
//
// Determinism strategy (why these tests don't depend on luck and never spend a cent):
//   USE_MOCK=true        → analyzer layer 1 short-circuits before any AI call
//   SERPER_API_KEY=""    → scraper returns search_failed with ZERO network
//                          (exercises the FR-04 manual-input journey for real)
//   SUPABASE_URL=:59999  → nothing listens there; the explicit 0.5s DB timeout
//                          forces the NFR-09 in-memory relay to carry results
//                          even when the OS drops rather than rejects the call
//   bundled samples      → the five sample reports exercise the zero-API path
//
// The site runs three times: on 5173 with live checks, as `npm run dev` shows
// it; on 5174 without them, as it is built when nobody switches them on; and on
// 5175 with a server at an address of its own, as on the public site.
//
// In other words: the same degradation ladder the app ships for resilience is
// what makes its E2E suite hermetic. Every fallback layer asserted here is a
// production feature, not test scaffolding.

import { defineConfig, devices } from "@playwright/test";

// setup-python exposes `python` on Windows and `python3` on Linux/macOS.
// PYTHON_EXECUTABLE lets Windows developers bypass .bat/shim launchers whose
// child process Playwright cannot reliably stop after the suite completes.
const PYTHON = process.env.PYTHON_EXECUTABLE ||
  (process.platform === "win32" ? "python" : "python3");
const NODE = process.execPath;
const BROWSER_CHANNEL = process.env.PLAYWRIGHT_CHANNEL;
const quote = (value) => `"${String(value).replaceAll('"', '\\"')}"`;

// JWT-shaped but cryptographically meaningless — supabase-py validates the
// *shape* of the anon key at client init, so a bare "placeholder" string
// would crash create_client before our connection-refused trick kicks in.
const FAKE_SUPABASE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
  "eyJyb2xlIjoiYW5vbiIsImlzcyI6ImUyZS1wbGFjZWhvbGRlciJ9." +
  "e2e-signature-placeholder";

// Read by both services. Merged over process.env by Playwright,
// and load_dotenv() never overrides existing env vars — so a developer's
// real .env with live keys can sit in the repo without leaking into E2E.
const PY_ENV = {
  USE_MOCK: "true",
  SUPABASE_URL: "http://127.0.0.1:59999", // a closed port: refused at once, on Windows after the time limit
  SUPABASE_ANON_KEY: FAKE_SUPABASE_JWT,
  SERPER_API_KEY: "",   // empty → scraper skips search entirely (zero network)
  GUARDIAN_API_KEY: "", // empty → enricher skips Guardian     (zero network)
  GEMINI_API_KEY: "",
  GROQ_API_KEY: "",
  ANTHROPIC_API_KEY: "",
  ANALYSIS_SERVICE_URL: "http://127.0.0.1:8001",
  ALLOWED_ORIGINS: "http://127.0.0.1:5175", // the only page that asks from another address
  CACHE_TTL_HOURS: "24",
  SUPABASE_TIMEOUT_SECONDS: "0.5",
};

// --host 127.0.0.1: Vite's default `localhost` bind can resolve to IPv6 (::1)
// on CI runners while the health check probes IPv4, and then never passes.
// The variables set here win over frontend/.env.development.
const site = (port, liveChecks, serverUrl = "") => ({
  command: `${quote(NODE)} node_modules/vite/bin/vite.js --port ${port} --strictPort --host 127.0.0.1`,
  cwd: "../frontend",
  url: `http://127.0.0.1:${port}`,
  env: { VITE_LIVE_CHECKS: liveChecks, VITE_SERVER_URL: serverUrl },
  reuseExistingServer: !process.env.CI,
  timeout: 60_000,
});

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false, // the shared servers hold cross-test state (relay FIFO)
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",

  // The site asks for progress every few seconds, so an assertion about a
  // finished check needs more than Playwright's 5s default.
  timeout: 60_000,
  expect: { timeout: 20_000 },

  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [{
    name: BROWSER_CHANNEL || "chromium",
    use: {
      ...devices["Desktop Chrome"],
      ...(BROWSER_CHANNEL ? { channel: BROWSER_CHANNEL } : {}),
    },
  }],

  // Local Windows runners can own the processes externally to avoid shell/
  // shim shutdown issues. CI and the default command still use this topology.
  webServer: process.env.PLAYWRIGHT_EXTERNAL_SERVERS ? [] : [
    {
      command: `${quote(PYTHON)} server.py`,
      cwd: "..",
      url: "http://127.0.0.1:8000/health",
      env: PY_ENV,
      // Never the one from `python server.py`: it may have real keys.
      reuseExistingServer: false,
      timeout: 30_000,
    },
    site(5173, "true"),
    site(5174, "false"),
    site(5175, "true", "http://127.0.0.1:8000"),
  ],
});
