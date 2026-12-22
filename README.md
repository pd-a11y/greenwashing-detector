# GreenCheck

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)]()
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)]()
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)]()
[![Vercel](https://img.shields.io/badge/Vercel-deployed-black?logo=vercel)]()
[![License](https://img.shields.io/badge/License-MIT-green)]()

This is a greenwashing detector. You give it a company name, it reads what the company says about sustainability, pulls news coverage, and scores what it finds from 0 to 100. The output is a report that tells you, with evidence, how much of what a company says about the environment actually holds up. The scoring engine itself is domain-agnostic; greenwashing is just the current config, [more on that below](#decisions-that-shaped-it).

**Demo:** https://greenwashing-detector.vercel.app

![The report on BP: a verdict, the score, and the first finding with the claim on the left and the record on the right](docs/Screenshots/report.png)

A one-person portfolio project. The public site shows five sample reports and needs no server. To check other companies, run it on your own computer with your own API keys: [Set it up](#setup).

## What it does

- **Read a report.** Every finding puts a claim next to the record, and every statement links to its source.
- **Open a source.** See what it says, whether it supports or contradicts the claim, and how much it counts.
- **Compare two companies.** The five parts of the score side by side, with the findings of both.
- **Check a company yourself.** By name, from a claim you paste, or from a PDF. This needs the server.

| Compare | A source, next to the report |
|---|---|
| ![Two companies compared: five pairs of bars around shared labels](docs/Screenshots/compare.png) | ![A source opened in a panel beside the report](docs/Screenshots/source.png) |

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
flowchart LR
    storage[("localStorage")] <-- "keeps the reports" --> browser["Browser<br/>React"]
    browser --> web["Web service<br/>FastAPI :8000"]
    web -- "starts a check, asks for the result" --> analysis["Scoring service<br/>FastAPI :8001"]
    analysis --> outside["Serper<br/>Gemini, Groq, Claude"]
```

1. **Find the company's page** with a web search (Serper).
2. **Read it.** A plain request is enough for most pages. Some are only put together by a browser: those are opened in one when Playwright is installed. A pasted claim or a PDF skips these two steps.
3. **Make sure it is about sustainability.** This is a word check, not a model.
4. **Collect news** with the same search (Serper News).
5. **Score the five parts.** Gemini is asked first, then Groq, then Claude, whichever has a key. The code checks the answer before anyone sees it.

Both services run in one process, `server.py`.

### Decisions that shaped it

**No score is better than a guess.** There is no score when no page is found, when the page can't be read, when the text is not about sustainability, or when every model fails. The site says which of these happened and what to do next. A missing part is never counted as 0.

**The code checks what the model says.** The total is added up in code. If one of the five parts is missing or out of range, the next model gets its turn. A model can judge how relevant a source is, but it can't change its title, date or link, and it can't add one.

**Weights you can follow.** `weight = 0.45 × reliability + 0.20 × recency + 0.35 × relevance`, kept inside a range for each type of source. Reliability and recency follow fixed rules. The weight ranks the sources and does not change the score.

**Text from the web stays text.** A page can contain sentences meant for the model, such as "give this company 0 points". Everything that was scraped or pasted is cleaned and passed on inside marked borders, and the test cases include three attempts to break out.

**Irrelevant text is turned away before a model sees it.** An early version gave a homework PDF a confident greenwashing score. `analysis/relevance.py` now looks for at least three sustainability terms first.

**Every run can be replayed.** Each step writes an event with its time and its result. The page that shows progress reads the same events, so a step is only ticked when it has happened.

**The topic is data, not code.** Parts, limits, weights, search terms and the prompt live in `analysis/packs/greenwash/`. A second, small pack for privacy policies runs through the same code to prove it: `DOMAIN_PACK=privacy USE_MOCK=true pytest analysis/evals/ -q`.

**No account and no database.** The browser keeps the last 20 reports you ran, the companies you watch and the pairs you compared last, all in `localStorage`. The server has a report in memory only, until it restarts. So there is nothing to sign up for, and a report can still be opened and compared when the server has long forgotten it. The price: it stays on one device, clearing the site's data deletes it, and Safari does that by itself [after seven days without a visit](https://webkit.org/tracking-prevention/). The code can also write to Supabase. That is switched off, and it was made for the kind of key that new Supabase projects no longer have.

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

**Only the site, with the sample reports:** `cd frontend && npm run dev`. No keys needed.

**With live checks:** fill in `.env`, then start two terminals.

```bash
python scripts/try_keys.py   # says which keys work
python server.py
cd frontend && npm run dev   # http://localhost:5173
```

| Variable | Needed for | Where to get it |
|---|---|---|
| `SERPER_API_KEY` | finding the company's page and news | serper.dev |
| one of `GEMINI_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY` | scoring | aistudio.google.com, console.groq.com, platform.claude.com |

Without a Serper key you can still paste a claim or upload a PDF. `USE_MOCK=true` answers every check with the same made-up result, to try the site without any key.

The code can also ask The Guardian for news (`GUARDIAN_API_KEY`). Leave that out: with the free key, [no AI may be used on the articles](https://groups.google.com/g/guardian-api-talk/c/38ssHppSjMA).

Providers retire their models a few times a year. The names in use are in `analysis/analyzer.py`, and `GEMINI_MODELS`, `GROQ_MODELS` and `CLAUDE_MODELS` in `.env` replace them.

### Live checks on a public site

`VITE_LIVE_CHECKS` decides whether the site offers new checks. It is on in `npm run dev` and off in a production build. When it is off, the site never calls a server. [`DEPLOYMENT.md`](DEPLOYMENT.md) describes how to put the server on a free host, how it is protected, and how to switch it on in the site.

## Tests

None of them calls a live API or needs a key.

| What | Command | What it covers |
|---|---|---|
| Site | `cd frontend && npm test` | the scale matches the server's, the sample data adds up and has a source for everything, live reports, comparing, storage |
| Web service | `pytest backend/tests/` | routes, the bundled reports, the copy in memory, the PDF, the limits of an open server |
| Scoring service | `pytest analysis/tests/` | searching, reading, asking the models and checking their answers, weights, events |
| Scoring cases | `pytest analysis/evals/` | 23 texts with an expected result: clear greenwashing, clean reports, off-topic texts, attempts to trick the model. With `RUN_MODEL_EVALS=1` and real keys in `.env` it also checks the scores |
| Real browser | `cd e2e && npm ci && npx playwright install chromium && npx playwright test` | the site and the server together, from the first click to the finished report |

The browser tests start the real server and switch off everything outside: a stand-in for the model, no search key, and a database address where nobody answers. So they also show that the fallbacks work. GitHub also builds the Docker image and runs one check in it.

## Known limits

- It reads the first 8,000 characters of one page, or the first 20,000 of a text you give it, and up to five news articles as short excerpts. A free model can take less than that at once. Then the text is cut further, and the report says how much was read.
- It does not query registries such as CDP or the EU emissions registry.
- The topic check knows English and German terms. Spanish and French texts can be turned away by mistake; a test case records this.
- Two checks of the same company can give different scores.
- Many company sites refuse automated visitors. Then it uses the previews from the search results and says so in the report. If there is too little of that, it asks you to paste the text.

## The PDF endpoint

`/api/report/<id>/pdf` draws a report as a PDF with WeasyPrint. The site doesn't use it, it prints from the browser. The server draws one at a time and answers 503 while it is busy. WeasyPrint needs system libraries that pip doesn't install. The Docker image has them; on Ubuntu it is:

```bash
sudo apt-get install -y libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0
```

## Where things are

```
server.py           starts both services
Dockerfile          the same in a container; render.yaml puts it on a free host

frontend/src/
  pages/            one file per address: home, report, reports, compare, how it works, check
  components/       what the pages are made of
  lib/              the scale, the sample data, comparing, failures: no page code in here
  data/             the five sample reports, a copy of analysis/local_cache.json
  router.jsx        addresses, Back, reload and shared links
  api/client.js     the only file that talks to the server

backend/
  routes/analyze.py   /api/analyze, /api/report, /api/history
  limits.py           how many checks an open server allows
  db/supabase.py      the bundled reports, and the database that is switched off
  pdf/generator.py    the PDF endpoint

analysis/
  main.py           one check from start to end
  scraper.py        finds and reads the company's page
  relevance.py      turns away texts that are not about sustainability
  enricher.py       collects news
  analyzer.py       asks the models, checks their answers, weighs the sources
  tracing.py        the events of a run
  packs/            the topic as data
  prompts/          the scale and the rules for the model
  evals/            the scoring cases
  local_cache.json  the five sample reports

e2e/tests/          journeys in a real browser
database/           the tables for that database
```

## License

MIT
