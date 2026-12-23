// Links to sources: which addresses may become a link at all, and what a
// reader sees for a source with and without one.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { bySite, toHref } from "../utils.js";
import { liveReport } from "../lib/report.js";
import { sampleBySlug } from "../lib/samples.js";
import { Sources } from "../components/report/Sources.jsx";
import { SourcePanel } from "../components/report/SourcePanel.jsx";
import { Finding, Words } from "../components/report/Findings.jsx";
import { PrintReport } from "../components/report/PrintReport.jsx";
import { VerdictBand } from "../components/report/ReportTop.jsx";

describe("toHref", () => {
  it("keeps full http(s) addresses untouched", () => {
    expect(toHref("https://ft.com/article")).toBe("https://ft.com/article");
    expect(toHref("http://example.com")).toBe("http://example.com");
    expect(toHref("HTTPS://Example.com")).toBe("HTTPS://Example.com");
  });

  it("puts https:// in front of a bare domain", () => {
    expect(toHref("reuters.com")).toBe("https://reuters.com");
    expect(toHref("example.com/sustainability")).toBe("https://example.com/sustainability");
    expect(toHref("  reuters.com  ")).toBe("https://reuters.com");
  });

  it("returns null for the word the server uses for its own analysis, and for nothing", () => {
    ["internal", "", "   ", null, undefined, 42].forEach(value => expect(toHref(value)).toBeNull());
  });

  it("refuses dangerous schemes", () => {
    [
      "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)", "file:///etc/passwd", "blob:https://evil.example/uuid",
      "java\tscript:alert(1)", "java\nscript:alert(1)", "\u0000javascript:alert(1)",
    ].forEach(value => expect(toHref(value)).toBeNull());
  });

  it("only ever returns null or an http(s) address, whatever it is given", () => {
    [
      "javascript:alert(1)", "data:x", "vbscript:x", "file:///x", "blob:x",
      "//evil.example", "\\\\evil.example", "ftp://evil.example", "mailto:a@b.c",
      "java\tscript:x", " javascript:x", "reuters.com", "https://ft.com", "HTTP://x.y",
      "internal", "", "  ", "https://ok.com/path?q=1#f", "sub.domain.co.uk/deep/path",
    ].forEach(value => {
      const href = toHref(value);
      expect(href === null || /^https?:\/\//i.test(href)).toBe(true);
    });
  });
});

const live = evidence => liveReport({
  id: "job-1", company_name: "Example Energy", score: 40, evidence: [{
    id: "E-01", kind: "News", title: "A story", org: "Example Times", date: "2026-01-01",
    quote: "It missed the target.", url: "https://example.com/story", ...evidence,
  }],
});
const panel = (report, n = 1) => renderToStaticMarkup(
  <SourcePanel report={report} n={n} finding={null} modal={false} onStep={() => {}} onClose={() => {}} />,
);

describe("the pages a live check read", () => {
  const read = (...urls) => ({ ...live(), pages: bySite(urls) });
  const onScreen = report => renderToStaticMarkup(<VerdictBand report={report} bandRef={null} />);
  const onPaper = report => renderToStaticMarkup(<PrintReport report={report} />);
  const words = html => html.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ");
  const [first, second, elsewhere] = ["https://www.ikea.com/global/en/", "https://www.ikea.com/sg/en/", "https://about.ikea.com/"];

  it("are named at the top, on screen and on paper", () => {
    expect(words(onScreen(read(first)))).toContain("Read from ikea.com (new tab).");
    expect(words(onPaper(read(first)))).toContain("Read from ikea.com.");
    expect(words(onPaper(read(first, second)))).toContain("Read from ikea.com (page 1, page 2).");
    expect(words(onPaper(read(first, second, elsewhere)))).toContain("Read from ikea.com (page 1, page 2), about.ikea.com.");
  });

  it("are all links, and say where they lead when they are read out one by one", () => {
    const html = onScreen(read(first, second, elsewhere));
    [first, second, elsewhere].forEach(href => expect(html).toContain(`<a href="${href}" target="_blank" rel="noopener noreferrer">`));
    expect(words(html)).toContain("page 2 of ikea.com (new tab)");
    [first, second, elsewhere].forEach(href => expect(onPaper(read(first, second, elsewhere))).toContain(`<a href="${href}">`));
  });

  it("are left out when nothing says which they were", () => {
    [onScreen, onPaper].forEach(show => expect(show(read())).not.toContain("Read from"));
  });

  it("stand under the finding they belong to, next to the articles", () => {
    const quote = `${second}#:~:text=big%20ambitions`;
    const report = source => liveReport({
      id: "job-1", company_name: "IKEA", score: 40, evidence: [{ id: "E-01", title: "A story", org: "Example Times", date: "2026-01-01" }],
      flags: [{ type: "Vague Claims", severity: "low", description: "Aims like “big ambitions”.", source }],
      events: [{ name: "page_found", data: { pages: [first, second] } }],
    });
    const under = source => renderToStaticMarkup(<Finding finding={report(source).findings[0]} report={report(source)} />);
    const both = under(`E-01; ${quote}`);
    expect(words(both)).toContain("2 sources of finding 1");
    expect(both).toContain(`<a href="${quote}" target="_blank" rel="noopener noreferrer">`);
    expect(words(both)).toContain("Example Times, 1 January 2026ikea.com, page 2 (new tab)");
    expect(words(under("Company Content"))).toContain("2 sources of finding 1ikea.com, page 1 (new tab)ikea.com, page 2 (new tab)");
    expect(words(under(quote))).toContain("1 source of finding 1");
    expect(under("None")).not.toContain("<button");

    expect(words(onPaper(report(`E-01; ${quote}`)))).toContain("Aims like “big ambitions”. Source 1; ikea.com, page 2");
    expect(onPaper(report(quote))).toContain(`<a href="${quote}">`);
    expect(onPaper(report("None"))).not.toContain("pr-origin");
  });
});

describe("a source in a report", () => {
  it("is one row that leads to the source, with who says it and when", () => {
    const html = renderToStaticMarkup(<Sources report={live()} />);
    expect(html).toContain('href="/reports/job-1#source-1"');
    expect(html).toContain("A story");
    expect(html).toContain("Example Times");
    expect(html).toContain("1 January 2026");
  });

  it("opens the original in a new tab, without handing over this page", () => {
    const html = panel(live());
    expect(html).toContain('href="https://example.com/story"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("“It missed the target.”");
  });

  it("says so when there is no link, instead of showing one that goes nowhere", () => {
    ["internal", "", "javascript:alert(1)"].forEach(url => {
      const html = panel(live({ url }));
      expect(html).toContain("No link was stored for this source.");
      expect(html).not.toContain("<a ");
    });
  });

  it("shows how the weight came about, and that it doesn't change the score", () => {
    const html = panel(sampleBySlug("bp"));
    ["Reliability", "Recency", "Relevance", "It does not change the score."].forEach(words => {
      expect(html).toContain(words);
    });
    expect(panel(live())).not.toContain("Reliability");
  });

  it("never puts a summary in our own words between quotation marks", () => {
    const report = sampleBySlug("bp");
    report.sources.forEach(source => {
      expect(source.isExcerpt).toBe(false);
      expect(panel(report, source.n)).not.toContain(`“${source.says}”`);
    });
  });
});

describe("Words", () => {
  it("marks the phrase and keeps every other word", () => {
    const html = renderToStaticMarkup(<Words text="Net zero by 2050 or sooner." mark="Net zero" tone="yellow" />);
    expect(html).toBe('<mark class="stroke yellow">Net zero</mark> by 2050 or sooner.');
  });

  it("shows the plain sentence when the phrase isn't in it", () => {
    expect(renderToStaticMarkup(<Words text="Net zero." mark="gone" tone="coral" />)).toBe("Net zero.");
  });

  it("adds quotation marks only to real quotes", () => {
    expect(renderToStaticMarkup(<Words text="Our words." isQuote />)).toBe("“Our words.”");
  });
});
