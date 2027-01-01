// Steps that several journeys share.
//
// Everything is found the way a person finds it: by visible text, labels and
// roles. A class name is used only where a page offers nothing better.
import { expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

export const BACKEND = process.env.E2E_BACKEND || "http://127.0.0.1:8000";

// Every address of the server. The pattern **/api/** would also stop the site's
// own file src/api/client.js from loading.
export const API = url => url.pathname.startsWith("/api/");

/** What the stand-in for the language model always answers (packs/greenwash/mock_result.json). */
export const MOCK = { score: 72, risk: "high" };

const stored = JSON.parse(readFileSync(path.join(__dirname, "../../analysis/local_cache.json"), "utf8"));

/** A bundled sample report, as the site and the server both have it. */
export const sample = company => {
  const report = Object.values(stored).find(item => item.company_name === company);
  return { ...report, company, risk: report.risk_level.toLowerCase().replace(" risk", "") };
};

/** A text with enough sustainability terms to be scored. */
export const claimOf = company =>
  `${company} will reach net zero by 2045. We cut our Scope 1 emissions by 12% ` +
  "against 2019 and run on 80% renewable electricity.";

/** The page itself. A report carries its text a second time, for paper, outside of it. */
export const main = page => page.getByRole("main");

/** Collects every request to the server. */
export function watchServer(page) {
  const calls = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (API(url)) calls.push(`${request.method()} ${url.pathname}`);
  });
  return calls;
}

/** The finished report on this company is on screen. */
export async function expectReport(page, { company, score, risk }) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${company}, ${risk} risk of greenwashing`);
  await expect(page.locator(".band .score")).toHaveText(`Score ${score} of 100`);
}

/** Type a company name on Home, or on the Check page. */
export async function lookUp(page, company) {
  await page.getByLabel("Company name").fill(company);
  await page.getByRole("button", { name: "Check", exact: true }).click();
}

/** Open one of the closed lines, such as "Laws and standards". */
export async function show(page, title) {
  const line = page.getByRole("button", { name: title });
  await expect(line).toHaveAttribute("aria-expanded", "false");
  await line.click();
  await expect(line).toHaveAttribute("aria-expanded", "true");
}

/** Open the rest of a finding: its whole text and its sources. */
export const showDetails = (page, number) =>
  page.getByRole("button", { name: new RegExp(`of finding ${number}$`) }).click();

/** Paste what a company said, and start the check. */
export async function checkClaim(page, company, text) {
  await fillInClaim(page, company, text);
  await page.getByRole("button", { name: "Check this text" }).click();
}

export async function fillInClaim(page, company, text = claimOf(company)) {
  await page.goto("/");
  await page.getByRole("link", { name: "Paste a text" }).click();
  await page.getByLabel("Which company said this?").fill(company);
  await page.getByLabel("What did they say?").fill(text);
}

/** Run a check through the server's public address, without the site. Resolves to its id. */
export async function seed(page, company) {
  const started = await page.request.post(`${BACKEND}/api/analyze`, {
    data: { company_name: company, manual_content: claimOf(company) },
  });
  const { job_id: id } = await started.json();
  expect(id).toBeTruthy();
  await expect.poll(
    async () => (await (await page.request.get(`${BACKEND}/api/report/${id}`)).json()).status,
    { timeout: 15_000 },
  ).toBe("completed");
  return id;
}

/** A real, small PDF with one line of text after the other. */
export function smallPdf(lines) {
  const escape = text => text.replace(/[\\()]/g, "\\$&");
  const text = lines.map(line => `(${escape(line)}) Tj T*`).join("\n");
  const stream = `BT /F1 12 Tf 14 TL 60 760 Td\n${text}\nET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let file = "%PDF-1.4\n";
  const starts = objects.map((object, index) => {
    const start = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return start;
  });
  const table = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  starts.forEach(start => { file += `${String(start).padStart(10, "0")} 00000 n \n`; });
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`;
  return Buffer.from(file, "latin1");
}
