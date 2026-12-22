// 13: The same journeys with a database that answers.
//
// All other tests run with the database down: nothing listens on port 59999.
// This one starts a small stand-in there, so the same running server suddenly
// has a database. The reports themselves are made before that and live in the
// memory of the analysis service; the stand-in only knows the list. So every
// report is in both places, and must still be listed once.
import { test, expect } from "@playwright/test";
import http from "node:http";
import { seed } from "./helpers.js";

const [FIRST, SECOND] = ["Halcyon Grid", "Terrafirm Logistics"];
let database;

const startDatabase = rows => new Promise(resolve => {
  database = http.createServer((request, response) => {
    const { pathname, search } = new URL(request.url, "http://x");
    const isList = request.method === "GET" && pathname === "/rest/v1/analysis_jobs" && !search.includes("id=eq.");
    response.writeHead(request.method === "GET" ? 200 : 201, { "Content-Type": "application/json" });
    // One report by its id is not found here, so the server falls back to the
    // copy in memory, as it does in real life.
    response.end(isList ? JSON.stringify(rows) : "[]");
  });
  database.listen(59999, "127.0.0.1", resolve);
});

test.afterAll(() => new Promise(done => { if (database) database.close(done); else done(); }));

test("reports from the database are listed once, can be picked, and compared", async ({ page }) => {
  const ids = [await seed(page, FIRST), await seed(page, SECOND)];
  // Times relative to now: fixed ones would one day be older than the reports
  // the other tests leave behind, and fall off the list of ten.
  const secondsAgo = seconds => new Date(Date.now() - seconds * 1000).toISOString();
  await startDatabase([FIRST, SECOND].map((company, index) => ({
    id: ids[index], company_name: company, score: 72, risk_level: "High Risk", completed_at: secondsAgo(index * 30),
  })));

  await page.goto("/reports");
  for (const company of [FIRST, SECOND]) {
    await expect(page.getByRole("link", { name: company })).toHaveCount(1);
    await page.getByRole("checkbox", { name: `Pick ${company} to compare` }).check();
  }
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${FIRST} and ${SECOND}`);
  await expect(page.getByText("have the same score, 72", { exact: false })).toBeVisible();
});
