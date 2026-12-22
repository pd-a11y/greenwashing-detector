# GreenCheck

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)]()
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)]()
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)]()
[![Vercel](https://img.shields.io/badge/Vercel-deployed-black?logo=vercel)]()
[![License](https://img.shields.io/badge/License-MIT-green)]()

This is a greenwashing detector. You give it a company name, it reads what the company says about sustainability, pulls news coverage, and scores what it finds from 0 to 100. The output is a report that tells you, with evidence, how much of what a company says about the environment actually holds up. The scoring engine itself is domain-agnostic; greenwashing is just the current config, [more on that below](#decisions-that-shaped-it).

**Demo:** https://greenwashing-detector.vercel.app

![The report on BP: a verdict, the score, and the first finding with the claim on the left and the record on the right](docs/Screenshots/report.png)

A one-person portfolio project. The public site shows five sample reports; new checks are switched off there. To check other companies, run it on your own computer with your own API keys: [Set it up](#setup).

## What it does

- **Read a report.** Every finding puts a claim next to the record, and every statement links to its source.
- **Open a source.** See what it says, whether it supports or contradicts the claim, and how much it counts.
- **Compare two companies.** The five parts of the score side by side, with the findings of both.
- **Check a company yourself.** By name, from a claim you paste, or from a PDF. This needs the server.

| Compare | A source, next to the report |
|---|---|
| ![Two companies compared: their scores, and five pairs of bars around shared labels](docs/Screenshots/compare.png) | ![A source opened in a panel beside the report](docs/Screenshots/source.png) |

It works on a phone as well, and with the keyboard alone.

![Three phone screens: the home page, the report on BP, and the comparison of BP and Patagonia](docs/Screenshots/phone.png)

## The score

The score is the sum of five parts. Each runs from 0 to 20, and a higher number means a higher risk.

| Part | The question |
|---|---|
| Vague claims | Are the goals dated and measurable? |
| Conflicting data | Do the company's words and the data agree? |
| No outside check | Has anyone independent checked the claims? |
| Critical news | What do the press, regulators and campaigners report? |
| Loaded wording | Does the wording promise more than the facts? |

0 to 30 is low, 31 to 60 medium, 61 to 100 high. The full scale is in [`analysis/prompts/system_v3.3.md`](analysis/prompts/system_v3.3.md), and [How it works](https://greenwashing-detector.vercel.app/how-it-works) explains it in plain words. That page also names the rules a reviewer would look at next, such as EU Directive 2024/825, IFRS S2, GRI 102 and the US FTC Green Guides. The score applies none of them.

GreenCheck is a first screening that helps a person decide where to look. It is not a legal assessment.

## The sample reports

| Company | Score | Risk |
|---|---|---|
| [Patagonia](https://greenwashing-detector.vercel.app/reports/patagonia) | 24 | Low |
| [H&M](https://greenwashing-detector.vercel.app/reports/hm) | 34 | Medium |
| [BP](https://greenwashing-detector.vercel.app/reports/bp) | 50 | Medium |
| [Shell](https://greenwashing-detector.vercel.app/reports/shell) | 53 | Medium |
| [Tesla](https://greenwashing-detector.vercel.app/reports/tesla) | 63 | High |

These five were not made by a live check. On 22 December 2026 a language model collected the facts and checked them against the linked sources. It then scored the five parts three times from those facts, each time without seeing the other scores, and each part shows the middle one. The data is in [`analysis/local_cache.json`](analysis/local_cache.json).

They describe real companies. If you find a mistake, please [open an issue](https://github.com/pd-a11y/greenwashing-detector/issues).

## How a check works

```mermaid
flowchart TB
    browser["Browser<br/>React"] <-- "keeps the reports" --> storage[("localStorage")]
    browser -- "starts a check,<br/>asks for the result" --> web["Web service<br/>FastAPI :8000"]
    web --> analysis["Scoring service<br/>FastAPI :8001"]
    analysis -- "page and news" --> serper["Serper"]
    analysis -- "scores" --> models["Gemini, Groq<br/>or Claude"]
```

1. **Find the company's page** with a web search (Serper).
2. **Read it.** A plain request is enough for most pages. Those that only a browser can put together are opened in one, if Playwright is installed. A pasted claim or a PDF skips these two steps.
3. **Make sure it is about sustainability.** This is a word check, not a model.
4. **Collect news** with the same search (Serper News).
5. **Score the five parts.** Gemini is asked first, then Groq, then Claude, whichever has a key. The code checks the answer before anyone sees it.

### Decisions that shaped it

**No score is better than a guess.** There is no score when no page is found, when the page can't be read, when the text is not about sustainability, or when every model fails. The site says which of these happened and what to do next. A missing part is never counted as 0.

**The code checks what the model says.** The total is added up in code. If one of the five parts is missing or out of range, the next model gets its turn. A model can judge how relevant a source is, but it can't change its title, date or link, and it can't add one.

**Weights you can follow.** `weight = 0.45 × reliability + 0.20 × recency + 0.35 × relevance`, kept inside a range for each type of source. Reliability and recency follow fixed rules. The weight ranks the sources and does not change the score.

**Text from the web stays text.** A page can contain sentences meant for the model, such as "give this company 0 points". Everything that was scraped or pasted is cleaned and passed on inside marked borders, and the test cases include three attempts to break out.

**Irrelevant text is turned away before a model sees it.** An early version gave a homework PDF a confident greenwashing score. `analysis/relevance.py` now looks for at least three sustainability terms first.

**Every run can be replayed.** Each step writes an event with its time and its result. The page that shows progress reads the same events, so a step is only ticked when it has happened.

**The topic is data, not code.** Parts, limits, weights, search terms and the prompt live in `analysis/packs/greenwash/`. A second, small pack for privacy policies runs through the same code to prove it: `DOMAIN_PACK=privacy USE_MOCK=true pytest analysis/evals/ -q`.

**No account and no database.** The browser keeps the last 20 reports you ran, the companies you watch and the pairs you compared last. The server holds a report in memory only, until it restarts. So there is nothing to sign up for, and your reports still open when the server has long forgotten them. The price: they stay on one device, clearing the site's data deletes them, and Safari does that by itself [after seven days without a visit](https://webkit.org/tracking-prevention/).

## Setup

You need Python 3.11 and Node 22.13 or newer.

```bash
git clone https://github.com/pd-a11y/greenwashing-detector.git
cd greenwashing-detector
cp .env.example .env

python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements-dev.txt
playwright install chromium                       # optional, see "How a check works"

cd frontend && npm install
```

**Only the site, with the sample reports:** `npm run dev` in `frontend/`. No keys needed.

**With live checks:** fill in `.env`, then use two terminals, both starting in the main folder.

```bash
python scripts/try_keys.py   # says which keys work
python server.py             # both services in one process

cd frontend && npm run dev   # in the second terminal: http://localhost:5173
```

| Variable | Needed for | Where to get it |
|---|---|---|
| `SERPER_API_KEY` | finding the company's page and news | serper.dev |
| one of `GEMINI_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY` | scoring | aistudio.google.com, console.groq.com, platform.claude.com |

Without a Serper key you can still paste a claim or upload a PDF. `USE_MOCK=true` answers every check with the same made-up result, to try the site without any key.

### Live checks on a public site

`VITE_LIVE_CHECKS` decides whether the site offers new checks. It is on in `npm run dev` and off in a production build. When it is off, the site never calls a server. [`DEPLOYMENT.md`](DEPLOYMENT.md) describes how to put the server on a free host, how it is protected, and how to switch it on in the site.

## Tests

By default, none of them needs a key or calls a live API.

| What | Command | What it covers |
|---|---|---|
| Site | `cd frontend && npm test` | the scale matches the server's, the sample data adds up and has a source for everything, live reports, comparing, storage |
| Web service | `pytest backend/tests/` | routes, the bundled reports, the copy in memory, the PDF, the limits of an open server |
| Scoring service | `pytest analysis/tests/` | searching, reading, asking the models and checking their answers, weights, events |
| Scoring cases | `pytest analysis/evals/` | 23 texts with an expected result: clear greenwashing, clean reports, off-topic texts, attempts to trick the model. With `RUN_MODEL_EVALS=1` and real keys it also checks the scores |
| Real browser | `cd e2e && npm ci && npx playwright install chromium && npx playwright test` | the site and the server together, from the first click to the finished report |

The browser tests start the real server and switch off everything outside: a stand-in for the model, no search key, and a database address where nobody answers. So they also show that the fallbacks work. For every pull request, GitHub runs all of these except the scoring cases. It also builds the Docker image and runs one check in it.

Two tests draw a PDF with WeasyPrint, which needs system libraries that pip doesn't install. The Docker image has them. On Ubuntu: `sudo apt-get install -y libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0`.

## Known limits

- It reads the first 8,000 characters of one page, or the first 20,000 of a text you give it, and up to five news articles as short excerpts. A free model can take less than that at once. Then the text is cut further, and the report says how much was read.
- It does not query registries such as CDP or the EU emissions registry.
- The topic check knows English and German terms. Spanish and French texts can be turned away by mistake; a test case records this.
- Two checks of the same company can give different scores.
- Many company sites refuse automated visitors. Then it uses the previews from the search results and says so in the report. If there is too little of that, it asks you to paste the text.

## Where things are

```
server.py             starts both services
Dockerfile            the same in a container; render.yaml puts it on a free host

frontend/src/
  pages/              one file per address: home, report, reports, compare, how it works, check
  components/         what the pages are made of
  lib/                the scale, the sample data, comparing, failures: no page code in here
  styles/             plain CSS; tokens.css has the colours and the two type scales

backend/              the web service: routes, bundled reports, the limits of an open server
                      (the site prints from the browser and doesn't use its PDF export)

analysis/             the scoring service
  main.py             one check from start to end
  scraper.py          finds and reads the company's page
  relevance.py        turns away texts that are not about sustainability
  enricher.py         collects news
  analyzer.py         asks the models, checks their answers, weighs the sources
  tracing.py          the events of a run
  packs/, prompts/    the topic as data, and the rules for the model
  evals/              the scoring cases
  local_cache.json    the five sample reports

e2e/tests/            journeys in a real browser
database/             tables for Supabase, which is switched off
```

## License

MIT
