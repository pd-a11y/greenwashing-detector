# Putting GreenCheck online

The site works on its own: five examples, comparing, and How it works. Live checks need the server as well.

## 1. The site, on Vercel

1. [vercel.com](https://vercel.com) → New Project → import the repository.
2. **Root Directory:** `frontend`. Everything else comes from `frontend/vercel.json`.
3. Deploy.

New checks are switched off in this build, and the site never calls a server. `vercel.json` sends every address of the site to `index.html`, so a link such as `/reports/bp` also works after a reload.

If your address is not `greenwashing-detector.vercel.app`, change it in `frontend/index.html` (`og:url` and `og:image`). Links shared in a chat take their picture from there.

## 2. The server, on Render

The `Dockerfile` puts both services into one container, so any host that runs Docker will do. `render.yaml` describes the free plan of [Render](https://render.com/docs/free). As of December 2026, free means:

- **It sleeps** after 15 minutes without a visitor and needs up to a minute to wake up. The site wakes it as soon as someone opens Home or the Check page, and says so when they have to wait. It gives up after three minutes.
- **It forgets.** Reports are kept in memory and are gone when it sleeps. Every visitor's browser keeps its own.
- **It costs nothing.** 750 hours a month are enough for one service that never stops. Without a payment method, Render stops a service that goes over a limit and charges nothing.

### The keys

| Key | Needed for | Where |
|---|---|---|
| `SERPER_API_KEY` | finding a company's page and news. Without it, only pasted text and PDFs can be checked | [serper.dev](https://serper.dev) |
| `GROQ_API_KEY` or `GEMINI_API_KEY` | scoring. One is enough | [console.groq.com](https://console.groq.com), [aistudio.google.com](https://aistudio.google.com) |

> **Gemini on a public site:** Google allows its free plan only as long as nobody in the European Economic Area, Switzerland or the United Kingdom can use the site ([terms](https://ai.google.dev/gemini-api/terms), "Use Restrictions"). A public site is open to them, so use a paid Gemini key or leave this key out. Read the terms of the other providers before you use their free plans as well.

Groq's free plan [allows](https://console.groq.com/docs/rate-limits) 8,000 tokens a minute and 200,000 a day for each model (December 2026). One check takes about 7,000, so the two models together do about two checks a minute and fifty a day. The server lives with that: a text that is too long is cut to what fits, and the report says how much was read. When both models are busy, a check waits up to a minute.

### Setting it up

1. The files have to be on `main`, because Render builds what is there. The server will run in Singapore. To have it closer to your visitors, change `region` in `render.yaml` first, for example to `frankfurt` or `oregon`. It can't be changed later.
2. [dashboard.render.com](https://dashboard.render.com) → sign in with GitHub → **New → Blueprint** → choose this repository. Render reads `render.yaml`.
3. Render asks for the keys. Fill in the ones you have. The others can be added later under **Environment**.
4. After the first build, open `https://YOUR-SERVICE.onrender.com/health`. It answers `{"status":"ok"}`.

From then on, Render builds every change on `main` by itself once its checks are green, but only if it may read this repository on GitHub. Then **Render** is in the list of [your installed GitHub apps](https://github.com/settings/installations). If it isn't, the old version keeps running and nothing says so. Either [connect GitHub](https://render.com/docs/git-provider), or open the service after each merge and choose **Manual Deploy → Deploy latest commit**. The page **Deploys** shows which commit is running.

### Switching it on in the site

1. In Vercel, open **Settings → Environment Variables** and add both:

   | Name | Value |
   |---|---|
   | `VITE_LIVE_CHECKS` | `true` |
   | `VITE_SERVER_URL` | `https://YOUR-SERVICE.onrender.com` |

2. In `frontend/vercel.json`, put your server's address in the two lines that name `onrender.com`.
3. Deploy again. Both are read when the site is built.
4. Open the site and check a company.

If it says "We couldn’t reach the service", the server is probably not ready yet. Its first build takes a few minutes, and nobody answers until it is done: wait until `/health` says `ok`.

**Two ways to the server.** The site asks the server at its own address, and the server lets in only the site in `ALLOWED_ORIGINS`. Where that fails, the site's own address passes everything on: that is what the two lines in `vercel.json` are for. So a check also works at the addresses Vercel gives to each deployment, and in a network that blocks `onrender.com`. Visitors who come that way share one limit of checks an hour, because the server sees Vercel's address and not theirs.

To switch live checks off again, remove both settings in Vercel and deploy.

### What protects an open server

There is no login: everyone who opens the site can start checks, and every check uses up free requests at other services. `render.yaml` sets the limits, and you can change them there.

| Setting | Value | What it does |
|---|---|---|
| `CHECKS_PER_VISITOR_PER_HOUR` | 5 | after that, the site asks the visitor to come back later |
| `CHECKS_PER_DAY` | 50 | the same for all visitors together |
| `LIST_REPORTS` | false | nobody sees what other people checked |
| `ALLOWED_ORIGINS` | the site's address | other websites can't use the server from a visitor's browser. Change it when your site has another address |

Opening one of the five examples, or a report that is still stored, doesn't count as a check. The count starts again when the server restarts.

### When a model is retired

Providers switch off old models a few times a year. Checks then fail with "The check failed", and the log in Render names the model. Set `GEMINI_MODELS`, `GROQ_MODELS` or `CLAUDE_MODELS` to other names, separated by commas. No change to the code is needed.

`python scripts/try_keys.py` on your own computer tries every key in `.env` once: the search, and each model. It says which of them work. Run it before the first live check, too.

### Another host

```bash
docker build -t greencheck .
docker run -p 8000:8000 --env-file .env -e ALLOWED_ORIGINS=https://YOUR-SITE greencheck
```

The other three settings in the table under "What protects an open server" are built into the image with the same values.

Then put the new address in `VITE_SERVER_URL` and in `frontend/vercel.json`, and deploy the site again. The host has to serve the server over https, because browsers don't let an https page call an http address.

## Is it running?

1. Open the BP report and one of its sources.
2. Reload `/reports/bp`.
3. Compare BP with Patagonia.
4. With live checks on: check a company that is not one of the five, and paste a text.
