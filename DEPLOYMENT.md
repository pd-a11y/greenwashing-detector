# Putting GreenCheck online

The site works on its own: five sample reports, comparing, and How it works. That is all the public site needs. Live checks need the server as well.

## 1. The site, on Vercel

1. [vercel.com](https://vercel.com) → New Project → import the repository.
2. **Root Directory:** `frontend`. Everything else comes from `frontend/vercel.json`.
3. Deploy.

New checks are switched off in this build, and the site never calls a server. `vercel.json` sends every address of the site to `index.html`, so a link such as `/reports/bp` also works after a reload.

If your address is not `greenwashing-detector.vercel.app`, change it in `frontend/index.html` (`og:url` and `og:image`). Links shared in a chat take their picture from there.

## 2. The server, on Render

The `Dockerfile` puts both services into one container, so any host that runs Docker will do. `render.yaml` describes the free plan of [Render](https://render.com/docs/free). As of December 2026, free means:

- **It sleeps** after 15 minutes without a visitor and needs about a minute to wake up. The site wakes it as soon as someone opens the Check page, and says so when they have to wait.
- **It forgets.** Reports are kept in memory and are gone when it sleeps. Every visitor's browser keeps its own. A [database](#a-database-optional) keeps them all.
- **It costs nothing.** 750 hours a month are enough for one service that never stops. Without a payment method, Render stops a service that goes over a limit and charges nothing.

### The keys

| Key | Needed for | Where |
|---|---|---|
| `SERPER_API_KEY` | finding a company's page and news. Without it, only pasted text and PDFs can be checked | [serper.dev](https://serper.dev) |
| `GROQ_API_KEY` or `GEMINI_API_KEY` | scoring. One is enough | [console.groq.com](https://console.groq.com), [aistudio.google.com](https://aistudio.google.com) |
| `GUARDIAN_API_KEY` | more news, optional | [open-platform.theguardian.com](https://open-platform.theguardian.com) |

> **Gemini on a public site:** Google allows its free plan only as long as nobody in the European Economic Area, Switzerland or the United Kingdom can use the site ([terms](https://ai.google.dev/gemini-api/terms), "Use Restrictions"). A public site is open to them, so use a paid Gemini key or leave this key out. Read the terms of the other providers before you use their free plans as well.

### Setting it up

1. The files have to be on `main`, because Render builds what is there. The server will run in Oregon, USA. To have it closer to your visitors, add `region: frankfurt` or `region: singapore` to `render.yaml` first. It can't be changed later.
2. [dashboard.render.com](https://dashboard.render.com) → sign in with GitHub → **New → Blueprint** → choose this repository. Render reads `render.yaml`.
3. Render asks for the keys. Fill in the ones you have. The others can be added later under **Environment**.
4. After the first build, open `https://YOUR-SERVICE.onrender.com/health`. It answers `{"status":"ok"}`.

From then on Render builds every change on `main` once its checks are green.

### Switching it on in the site

1. In Vercel, open **Settings → Environment Variables** and add both:

   | Name | Value |
   |---|---|
   | `VITE_LIVE_CHECKS` | `true` |
   | `VITE_SERVER_URL` | `https://YOUR-SERVICE.onrender.com` |

2. Deploy again. The settings are read when the site is built.

To switch live checks off again, remove both and deploy.

### What protects an open server

There is no login: everyone who opens the site can start checks, and every check uses up free requests at other services. `render.yaml` sets the limits, and you can change them there.

| Setting | Value | What it does |
|---|---|---|
| `CHECKS_PER_VISITOR_PER_HOUR` | 5 | after that, the site asks the visitor to come back later |
| `CHECKS_PER_DAY` | 50 | the same for all visitors together |
| `LIST_REPORTS` | false | nobody sees what other people checked |
| `ALLOWED_ORIGINS` | the site's address | other websites can't use the server from a visitor's browser. Change it when your site has another address |

A sample report or a report that is still stored doesn't count as a check. The count starts again when the server restarts.

### A database, optional

1. Create a project at [supabase.com](https://supabase.com) and run `database/schema.sql` in its SQL editor. For a database from an older version, run `database/migration.sql`.
2. In Render, under **Environment**, add `SUPABASE_URL` and `SUPABASE_ANON_KEY`. `CACHE_TTL_HOURS` says for how many hours a finished report is reused.

### When a model is retired

Providers switch off old models a few times a year. Checks then fail with "The check failed", and the log in Render names the model. Set `GEMINI_MODELS`, `GROQ_MODELS` or `CLAUDE_MODELS` to other names, separated by commas. No change to the code is needed.

`python scripts/try_models.py` on your own computer asks every model that has a key in `.env` once and says which of them answer. Run it before the first live check, too.

### Another host

```bash
docker build -t greencheck .
docker run -p 8000:8000 --env-file .env greencheck
```

Then set `VITE_SERVER_URL` to the new address and deploy the site again. The host has to serve the server over https, because browsers don't let an https page call an http address.

## Is it running?

1. Open the BP report and one of its sources.
2. Reload `/reports/bp`.
3. Compare BP with Patagonia.
4. With live checks on: check a company that is not a sample, and paste a claim.
