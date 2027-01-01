# GreenCheck

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](analysis)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](frontend)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)](backend)
[![Vercel](https://img.shields.io/badge/Vercel-deployed-black?logo=vercel)](https://greenwashing-detector.vercel.app)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

This is a greenwashing detector. You give it a company name, it reads what the company says about sustainability, pulls news coverage, and scores what it finds from 0 to 100. The output is a report that tells you, with evidence, how much of what a company says about the environment actually holds up. The scoring engine itself is domain-agnostic; greenwashing is just the current config, [more on that below](#swap-the-topic).

**Demo:** https://greenwashing-detector.vercel.app

[![The home page on deep green: a field for a company name, and below it five companies to try](docs/Screenshots/home.png)](https://greenwashing-detector.vercel.app)

A one-person portfolio project. The demo has five companies built in and checks any other one live, up to five an hour for each visitor. Its free server sleeps when nobody uses it, so the first check can take up to a minute longer. To run it yourself with your own API keys: [Setup](#setup).

## Features

- **Look up a company** and get one number, who the company is, and what it says next to what others found.
- **Open the source** behind every statement, right beside the report.
- **See which law or standard asks about the same thing**, such as EU consumer law or IFRS S2, with a link to the official text.
- **Compare two companies**, or two checks of the same one.
- **Check your own text or PDF** when there is nothing to find on the web. This needs the server.

| A report | Two companies compared |
|---|---|
| ![The report on BP: a dial at 50 of 100, medium risk, the points of the five parts, and the summary](docs/Screenshots/report.png) | ![BP and Patagonia compared: a dial for each, and a pair of bars for every part](docs/Screenshots/compare.png) |

## Setup

You need Node 22.13 or newer. This is enough for the five examples:

```bash
git clone https://github.com/pd-a11y/greenwashing-detector.git
cd greenwashing-detector/frontend
npm install
npm run dev
```

Then open http://localhost:5173.

New checks need the server as well, with Python 3.11. In a second terminal, in the main folder:

```bash
cp .env.example .env
python -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
```

On Windows, the third line is `venv\Scripts\activate`. On a Mac, `python` may be called `python3`.

Put your keys into the file `.env`:

| Key | What for |
|---|---|
| `SERPER_API_KEY` | finding the company's page and news, from [Serper](https://serper.dev) |
| `GEMINI_API_KEY`, `GROQ_API_KEY` or `ANTHROPIC_API_KEY` | scoring, one is enough, from [Gemini](https://aistudio.google.com), [Groq](https://console.groq.com) or [Claude](https://platform.claude.com) |

Then start the server:

```bash
python server.py
```

`python scripts/try_keys.py` says which keys work. `playwright install chromium` is optional, for pages that only a browser can read.

No keys yet? With `USE_MOCK=true` in `.env`, a pasted text or a PDF gets a made-up result. A company name still needs the Serper key. To put it online, follow [DEPLOYMENT.md](DEPLOYMENT.md).

## How it works

![Architecture: the site works alone; with live checks on it calls a server with a web service and a scoring service, which asks Serper and a language model](docs/architecture.png)

The site works without a server. Only a new check needs one: `server.py` starts both services, and the second one can be reached only from the first.

![Sequence: one of the five examples opens at once; another company is checked step by step while the site asks for news every two seconds](docs/sequence.png)

When a step fails there is no score, and the site says why. No score is better than a guess.

### The score

| Part, 0 to 20 points each | The question |
|---|---|
| Unclear goals | Do the goals have a number and a date? |
| Facts that differ | Do other sources say the same? |
| No outside check | Has someone independent checked it? |
| Bad news | What do the news, the courts and campaigners say? |
| Big words | Do the words promise more than the facts show? |

0 is best, 100 is worst. Up to 30 is low risk, up to 60 medium, and everything above is high. A language model gives the points, the code checks and adds them. It is GreenCheck's own scale and not a legal assessment. The laws and standards that the reports name don't change the score. Which ones they are and who has to follow them: [docs/laws-and-standards.md](docs/laws-and-standards.md).

### Swap the topic

Parts, limits and search terms are data in `analysis/packs/greenwash/`, and the prompt is a file in `analysis/prompts/`. A second, small pack for privacy policies runs through the same code to prove it: set `DOMAIN_PACK=privacy` and `USE_MOCK=true`, then run `pytest analysis/evals/`.

The decisions behind all this, how a source is weighed and how the five examples were made: [docs/how-it-works.md](docs/how-it-works.md).

## Testing

None of these needs a key or calls a live API. Each command starts in the main folder.

| What | Command |
|---|---|
| The site | `npm --prefix frontend test` |
| The web service | `pytest backend/tests/` |
| The scoring service | `pytest analysis/tests/` |
| 26 texts with an expected result | `pytest analysis/evals/` |

Two tests of the web service draw a PDF and need [system libraries](docs/how-it-works.md#tests) that pip doesn't install.

The user stories run in a real browser. Stop your own server first, because they start one without keys:

```bash
cd e2e
npm ci
npx playwright install chromium
npx playwright test
```

## Things that will bite you

- **Company sites that refuse robots.** Some do. Then there is no score, but a link to the page, so you can open it and paste its text yourself.
- **Same company, different score.** Two checks can differ, because a language model gives the points.
- **It doesn't read everything.** Up to three pages and five news articles, no PDF reports, no registries such as CDP. The report says what was left out.
- **Spanish and French.** The topic check knows English and German terms, so these texts can be turned away by mistake.

## Project layout

```
frontend/     the site: React and Vite
backend/      the web service: routes, limits, stored reports
analysis/     the scoring service: finds the page, collects news, asks the models
  packs/      the topic as data
  evals/      the scoring cases
e2e/          user stories in a real browser
docs/         details, and the diagrams as draw.io files
```

## Contributing

The five examples are about real companies, so a mistake matters. If you find one, or a bug, please [open an issue](https://github.com/pd-a11y/greenwashing-detector/issues).

## License

[MIT](LICENSE)
