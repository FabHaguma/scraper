# Job Scraper

Search job listings from Job In Rwanda (`jobinrwanda`), Great Rwanda Jobs
(`greatrwandajobs`), and Opportunity (`opportunity`) together or by site.
UN Jobs (`unjobs`) and OppHub Africa (`opphubafrica`) are disabled.

## Run locally

Use Node.js 22.13 or later and npm. From the repository root, run each block in a separate terminal.

```bash
cd job-scraper-backend
npm ci
npm run dev
```

```bash
cd job-scraper-frontend
npm ci
npm run dev
```

Open [the Vite app](http://localhost:5173). It proxies API requests to port 5000.
Run `npm test` in `job-scraper-backend` to run the backend tests.

## Features

- The backend checks for due scrapes at startup and about every 10 minutes. Each site is refreshed every three hours by default.
- SQLite stores listings and when they were first seen. If a site fails, its last good results stay available and are marked stale.
- Search all sites or a single site using built-in or custom keywords. Jobs first seen in the last 24 hours after a site's first complete scrape are flagged as new.

## Project structure

| Path | Contents |
| --- | --- |
| `job-scraper-backend/src/` | Express API, SQLite storage, and refresh scheduling |
| `job-scraper-backend/src/scrapers/` | Site adapters and keyword filtering |
| `job-scraper-backend/test/` | Node test suite and fixtures |
| `job-scraper-frontend/src/` | React UI, hooks, and API client |
| `docker-compose.yml` | Backend and Nginx frontend services |

## Configuration and storage

| Variable | Default |
| --- | --- |
| `PORT` | `5000`. The Vite and Nginx proxies use this port. |
| `DB_PATH` | `job-scraper-backend/data/jobs.db` locally and `/data/jobs.db` in the backend container. |
| `SCRAPE_INTERVAL_HOURS` | `3`. Set a positive number to change the interval. |

On the server, run `docker compose up -d --build` from the deployment folder.
The services use the existing external `caddy_network`. The named volume
`jobscraper_data` persists `/data` across container rebuilds. Run one backend
container per database. See [backup, restore, and rollback](job-scraper-backend/README.md#backup-restore-and-rollback).

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/sites` | Enabled site IDs |
| `GET /api/keywords` | Default keyword categories |
| `GET /api/cache` | Saved job counts and refresh timing by site |
| `GET /api/scrape?site=<name\|all>` | Saved jobs, counts, new-job flags, and per-site freshness |

Pass `keyword` for one search term or `keywords` for a comma-separated list.
See the [backend API reference](job-scraper-backend/README.md#api) for the response format and cold-start behavior.

## License

[Apache 2.0](LICENSE)
