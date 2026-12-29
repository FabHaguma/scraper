# Job Scraper Backend

From this directory, use Node.js 22.13 or later. Run `npm ci` then
`npm run dev` for development or `npm start` to run without watch mode.
The API uses port 5000 by default. Run `npm test` to run the test suite.

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/sites` | `["jobinrwanda", "greatrwandajobs", "opportunity"]` |
| `GET /api/keywords` | Default keyword categories |
| `GET /api/cache` | An object keyed by site with `{ jobs, ageMinutes, remainingMinutes }` for each site |
| `GET /api/scrape?site=<name\|all>` | Saved jobs with counts and freshness information |

UN Jobs (`unjobs`) and OppHub Africa (`opphubafrica`) are disabled. OppHub
Africa's domain returned NXDOMAIN on 2026-12-29.

Pass an enabled site ID or `all` in the required `site` parameter.
Use `keyword` for a single literal search term or `keywords` for a
comma-separated list in place of the default keywords. Use `keyword=all`
to return every job that passes the site's deadline check.

```json
{
  "total_jobs": 27,
  "unique_companies": 12,
  "new_jobs": 1,
  "jobs": [
    {
      "site": "jobinrwanda",
      "title": "Software Engineer",
      "company": "Example Employer",
      "link": "https://example.com/jobs/software-engineer",
      "location": "Kigali, Rwanda",
      "category": null,
      "matched_keywords": ["software", "engineer"],
      "published_date": "Today",
      "deadline_date": "Sunday, January 10 2027",
      "first_seen_at": "2026-12-29T16:03:49.139Z",
      "is_new": true
    }
  ],
  "cached": true,
  "stale": false,
  "last_updated": "2026-12-29T16:03:49.139Z",
  "cache_remaining_minutes": 120,
  "sites": [
    {
      "site": "jobinrwanda",
      "total_jobs": 27,
      "matches": 1,
      "stale": false,
      "last_updated": "2026-12-29T16:03:49.139Z",
      "error": null
    }
  ]
}
```

- Jobs are sorted newest published first, with `first_seen_at` breaking ties and unreadable publication dates last. `new_jobs` counts matches first seen in the last 24 hours and after the site's first complete scrape.
- `matched_keywords` lists every default keyword, and every term passed in `keywords`, found in the title. Default keywords ignore an employer named at the end of the title (`job at Company`). With `keyword=all`, a client can load every job once and filter by keyword itself.
- `sites` includes every requested site. A site without data has `total_jobs: 0` and `last_updated: null`. If a site's latest attempt failed and it has saved data, it is stale. The top-level `stale` applies if any requested site is stale, and `last_updated` is the oldest update among requested sites with data.
- `cache_remaining_minutes` is the time to the soonest scheduled refresh among requested sites. `cached` is false only when the request waited for a scrape.
- A single site without saved data waits for its first results. `site=all` returns immediately if any site has data, or waits for the initial scrapes to settle and returns whatever succeeded. The wait is capped at 50 seconds. If no results are available, the response is `502` with `{ "error": "..." }`. Scrapes can finish and save results after the wait.
- Missing required or repeated parameters return `400`. Unknown sites return `404`.

## Add a website

1. Add a scraper in `src/scrapers/` that extends `BaseScraper` and implements
   `fetchAll()`. Return unique jobs by absolute link. Throw on failure or an
   empty result. Set `complete: false` if some pages failed and you have
   usable jobs. Convert readable dates, including relative dates, with
   `toIsoDate`. Keep unreadable source text and use `N/A` for absent dates.

   ```js
   import axios from 'axios';
   import { BaseScraper } from './baseScraper.js';
   import { toIsoDate } from './dateUtils.js';

   const source = 'https://example.com';
   const loadJobs = async () => (await axios.get(`${source}/api/jobs`, { timeout: 10_000 })).data;

   export class NewSiteScraper extends BaseScraper {
     constructor(load = loadJobs) {
       super();
       this.load = load;
     }

     async fetchAll() {
       const rows = await this.load();
       if (!Array.isArray(rows)) throw new Error('Expected a job list');

       const jobsByLink = new Map();
       for (const row of rows) {
         if (!row?.url || !row.title || !row.company) continue;
         const link = new URL(row.url, source).href;
         jobsByLink.set(link, {
           title: row.title,
           company: row.company,
           link,
           location: row.location || null,
           published_date: toIsoDate(row.published) || row.published || 'N/A',
           deadline_date: toIsoDate(row.deadline) || row.deadline || 'N/A',
         });
       }
       const allJobs = [...jobsByLink.values()];
       if (!allJobs.length) throw new Error('No jobs found');
       const companyNames = [...new Set(allJobs.map((job) => job.company))];
       return { allJobs, companyNames, complete: true };
     }
   }
   ```

2. Import the class in `src/scrapers/index.js` and add
   `newsite: new NewSiteScraper()` to `SCRAPERS`.
3. Save a representative response in `test/fixtures/`. Add a case to
   `test/scrapers.test.js` using `node:test` and `node:assert/strict`.
   Pass `async () => fixture` to `new NewSiteScraper(...)` so the test runs
   offline. Assert the job shape, absolute link, deduplication, normalized
   dates, and that an empty result rejects. Run `npm test`.

## Backup, restore, and rollback

From the server's Compose project directory, make a consistent SQLite snapshot
while the backend is running, then copy it out of the container.

```sh
docker compose exec -T backend_jobscraper node -e '
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(process.env.DB_PATH, { readOnly: true });
  db.exec("PRAGMA busy_timeout = 5000");
  db.prepare("VACUUM INTO ?").run(process.argv[1]);
  db.close();
' /tmp/jobs-backup.db &&
docker compose cp backend_jobscraper:/tmp/jobs-backup.db ~/jobs-backup.db &&
docker compose exec -T backend_jobscraper rm /tmp/jobs-backup.db
```

From your workstation, download it with `scp user@server:~/jobs-backup.db .`.
To restore an off-server copy, upload it with
`scp ./jobs-backup.db user@server:~/jobs-backup.db`.

On the server, stop the backend before replacing the database in the volume.
The restore checks the snapshot and clears stale WAL and SHM files before
starting the backend again.

```sh
docker compose stop backend_jobscraper &&
docker compose run --rm --no-deps -T backend_jobscraper node -e '
  const fs = require("node:fs");
  const { DatabaseSync } = require("node:sqlite");
  const destination = process.env.DB_PATH;
  const staged = destination + ".restore";
  const backup = fs.readFileSync(0);
  if (!backup.length) throw new Error("Backup is empty");
  fs.writeFileSync(staged, backup);
  const db = new DatabaseSync(staged, { readOnly: true });
  if (db.prepare("PRAGMA quick_check").get().quick_check !== "ok") {
    throw new Error("Backup failed its SQLite check");
  }
  db.close();
  fs.renameSync(staged, destination);
  fs.rmSync(destination + "-wal", { force: true });
  fs.rmSync(destination + "-shm", { force: true });
' < ~/jobs-backup.db &&
docker compose start backend_jobscraper
```

If the database is lost, the backend will scrape the jobs again. The
first-seen history is lost. To roll back, restore the previous release in the
same Compose project and run `docker compose up -d --build`. The previous
release ignores the named volume, which stays available for a later upgrade.
