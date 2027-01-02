# How GreenCheck works, in detail

The [README](../README.md) has the short version and the diagrams. This page is for whoever wants to change something, or wants to know why it is the way it is. The diagrams are [`architecture.drawio`](architecture.drawio) and [`sequence.drawio`](sequence.drawio); open them with [draw.io](https://app.diagrams.net). The `greencheck-*` diagrams next to them show the first version of the project.

## One check, step by step

1. **Find the company's page** with a web search (Serper). Only the company's own website counts, so the name or its first letters have to be in the address. PDFs are skipped.
2. **Read it.** Up to three pages are read and put together, starting with the first that says enough about the environment. A plain request will do for most. Those that only a browser can put together are opened in one, if Playwright is installed. When no page can be read, there is no score. The site then links to the page, so that you can open it yourself and paste its text. A pasted text or a PDF skips these two steps.
3. **Make sure it is about sustainability.** This is a word check, not a model.
4. **Collect news** with the same search (Serper News).
5. **Score the five parts.** Gemini is asked first, then Groq, then Claude, whichever has a key. Sentences that name an outside check, such as a certificate, or the base year of a goal are listed for the model once more. The code checks the answer before anyone sees it, and looks up where each finding can be checked.

## Decisions that shaped it

**No score is better than a guess.** There is no score when no page of the company can be read, when the text says too little about sustainability, or when every model fails. The site says which of these happened and what to do next. A missing part is never counted as 0. An earlier version scored the previews from the search results when it couldn't read a page. They are a few lines each, and a target that isn't in them looked as if there was none.

**The code checks what the model says.** The total is added up in code. If one of the five parts is missing or out of range, the next model gets its turn. A model can judge how relevant a source is, but it can't change its title, date or link, and it can't add one.

**A quote has to stand in the text.** In five of nine live reports the model had put words in quotation marks that nobody wrote. "Green future", for example, came from its own instructions. Telling it not to do that changed nothing. Now `analysis/quotes.py` looks up every quote in what the model was given to read, and takes out what isn't there.

**A number has to stand there as well.** Apple's page says that a program for its suppliers generated "more than 38 million megawatt-hours" in 2025, and a live report said "38 MWh". In 18 answers the model copied 13 numbers from a page, not counting years, and this was the only wrong one. But it was off by a factor of a million. Now `analysis/figures.py` looks up every number too. It may be rounded or written in another way, such as "1.2 million" for 1,240,000 or "50%" for "half". A sentence with any other number is left out. What the code can't see is a right number that stands next to the wrong thing.

**The code looks up the source as well.** The model has to name one for every finding, from a list that holds only news articles. That works for findings about news. But in 17 live reports, 27 of the 40 findings about the company's own words had an article as their source, and it was the wrong one every time. Now `analysis/sources.py` finds the page where a quote stands, and the link opens it [right at those words](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment/Text_fragments). A finding without a quote, such as a missing certificate, links every page that was read.

**The model gets some sentences twice.** In a long text it overlooked the outside checks. IKEA's pages name SBTi and FSC, and still three answers out of three said that IKEA had no outside check. That made it a high risk. It overlooked base years as well. Lululemon measures its goals "from a 2018 baseline", and two answers out of three said that the base year was missing. Now a word search picks the sentences that name one or the other, and lists them again below the text. What they are worth is still for the model to say. The words are data, in `analysis/packs/greenwash/pack.json`.

**A case that the company won is not bad news.** The model reads "lawsuit" and thinks of bad news. In 2026 Apple won a US case about its "carbon neutral" claims, and two headlines said so. Five answers out of five still gave it 12 to 20 points for them, and one said that Apple was losing. Now `analysis/cases.py` looks in the headlines for cases that the company won or that a court dismissed. The model doesn't get to see those articles, and they stay among the sources of the report. To hide a defeat would be worse than to miss a win. So a headline that isn't clear counts as not won, and so does an article that tells of a defeat as well. KLM, which did lose its case, still gets 18 of 20 points for bad news.

**Weights you can follow.** `weight = 0.45 × reliability + 0.20 × recency + 0.35 × relevance`, kept inside a range for each type of source. Reliability and recency follow fixed rules. A live check lists the strongest source first. The weight does not change the score.

**Text from the web stays text.** A page can contain sentences meant for the model, such as "give this company 0 points". Everything that was scraped or pasted is cleaned and passed on inside marked borders, and the test cases include three attempts to break out.

**Irrelevant text is turned away before a model sees it.** An early version gave a homework PDF a confident greenwashing score. `analysis/relevance.py` now looks for at least three sustainability terms first.

**Every run can be replayed.** Each step writes an event with its time and its result. The page that shows progress reads the same events, so a step is only ticked when it has happened.

**No account and no database.** The browser keeps the last 20 reports you ran, the companies you watch and the pairs you compared last. The server holds a report in memory only, until it restarts. So there is nothing to sign up for, and your reports still open when the server has long forgotten them. The price: they stay on one device, clearing the site's data deletes them, and Safari does that by itself [after seven days without a visit](https://webkit.org/tracking-prevention/).

## The score

The five parts and their questions are in the [README](../README.md#the-score). The full scale is in [`analysis/prompts/system_v3.3.md`](../analysis/prompts/system_v3.3.md), and [How it works](https://greenwashing-detector.vercel.app/how-it-works) explains it in plain words. The reports also name the laws and standards that ask about the same things, such as EU Directive 2005/29/EC and IFRS S2. The score uses none of them. [Laws and standards](laws-and-standards.md) says how each one was picked and who has to follow it.

GreenCheck is a first screening that helps a person decide where to look. It is not a legal assessment.

## The five examples

| Company | Score | Risk |
|---|---|---|
| [Patagonia](https://greenwashing-detector.vercel.app/reports/patagonia) | 24 | Low |
| [H&M](https://greenwashing-detector.vercel.app/reports/hm) | 34 | Medium |
| [BP](https://greenwashing-detector.vercel.app/reports/bp) | 50 | Medium |
| [Shell](https://greenwashing-detector.vercel.app/reports/shell) | 53 | Medium |
| [Tesla](https://greenwashing-detector.vercel.app/reports/tesla) | 63 | High |

These five were not made by a live check. On 22 December 2026 a language model collected the facts and checked them against the linked sources. It then scored the five parts three times from those facts, each time without seeing the other scores, and each part shows the middle one. The data is in [`analysis/local_cache.json`](../analysis/local_cache.json).

## What a visitor sees

![A source opened in a panel beside the report](Screenshots/source.png)

Every statement links to its source, and the source opens beside the report. It works on a phone as well, and with the keyboard alone.

![Three phone screens: the home page, the report on BP, and the comparison of BP and Patagonia](Screenshots/phone.png)

## Live checks on a public site

`VITE_LIVE_CHECKS` decides whether the site offers new checks. It is on in `npm run dev`, and off in a production build until you switch it on, as on the demo site. When it is off, the site never calls a server. [`DEPLOYMENT.md`](../DEPLOYMENT.md) describes how to put the server on a free host, how it is protected, and how to switch it on in the site.

## Tests

By default, none of them needs a key or calls a live API. Each command starts in the main folder.

| What | Command | What it covers |
|---|---|---|
| Site | `npm --prefix frontend test` | the scale matches the server's, the five examples add up and have a source for everything, live reports, comparing, storage |
| Web service | `pytest backend/tests/` | routes, the bundled reports, the copy in memory, the PDF, the limits of an open server |
| Scoring service | `pytest analysis/tests/` | searching, reading, asking the models and checking their answers, weights, events |
| Scoring cases | `pytest analysis/evals/` | 26 texts with an expected result: clear greenwashing, clean reports, court cases won and lost, off-topic texts, attempts to trick the model. With `RUN_MODEL_EVALS=1` and real keys it also checks the scores |
| Real browser | in `e2e/`: `npm ci`, `npx playwright install chromium`, `npx playwright test` | the site and the server together, from the first click to the finished report, and the contrast of words and keyboard focus |

The browser tests start the real server and switch off everything outside: a stand-in for the model, no search key, and a database address where nobody answers. So they also show that the fallbacks work. For every pull request, GitHub runs all of these except the scoring cases. It also builds the Docker image and runs one check in it.

Two tests draw a PDF with WeasyPrint, which needs system libraries that pip doesn't install. The Docker image has them. On Ubuntu: `sudo apt-get install -y libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0`.

## Known limits

- It reads the first 8,000 characters of up to three pages of the company, or the first 20,000 of a text you give it, and up to five news articles as short excerpts. It doesn't open the reports that companies publish as PDFs. A free model can take less than that at once. Then the text is cut further, and the report says how much was read.
- It does not query registries such as CDP or the EU emissions registry.
- The topic check knows English and German terms. Spanish and French texts can be turned away by mistake; a test case records this.
- Two checks of the same company can give different scores. The same text gets nearly the same points, but pages and news change.
- It knows a company's website by the name in the address, so it can't find one that is called something else.
- Some company sites refuse automated visitors, and a few need a browser: 10 of 36 large companies in a test from a PC in December 2026. Then there is no score until you paste the text yourself.

## Where things are

```
server.py             starts both services
Dockerfile            the same in a container; render.yaml puts it on a free host

frontend/src/
  pages/              one file per address: home, report, reports, compare, how it works, check
  components/         what the pages are made of
  lib/                the scale, the five examples, comparing, failures: no page code in here
  styles/             plain CSS; tokens.css has the colours and the two type scales

backend/              the web service: routes, bundled reports, the limits of an open server
                      (the site prints from the browser and doesn't use its PDF export)

analysis/             the scoring service
  main.py             one check from start to end
  scraper.py          finds and reads the company's pages
  relevance.py        turns away texts that are not about sustainability
  enricher.py         collects news
  analyzer.py         asks the models, checks their answers, weighs the sources
  quotes.py           takes out quotes that nobody wrote
  figures.py          takes out numbers that are not in the text
  cases.py            finds the court cases that the company won
  sources.py          finds out where each finding can be checked
  tracing.py          the events of a run
  packs/, prompts/    the topic as data, and the rules for the model
  evals/              the scoring cases
  local_cache.json    the five examples

e2e/tests/            journeys in a real browser
database/             tables for Supabase, which is switched off
```
