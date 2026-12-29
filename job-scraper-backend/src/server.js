// src/server.js

import express from 'express';
import cors from 'cors';
import { SCRAPERS } from './scrapers/index.js';
import { DEFAULT_KEYWORDS, DEFAULT_CATEGORIES } from './scrapers/keywords.js';
import { formatPublishedDate, formatDeadlineDate, parseDateString } from './scrapers/dateUtils.js';
import { scrapeCache } from './cache.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Answer before Nginx's default 60s proxy timeout, so a hanging source still
// gives the user saved results or a clear error.
const SCRAPE_WAIT_MS = 50 * 1000;
const pendingScrapes = new Map();

/**
 * Scrape a site and cache the result. Requests for the same site share one
 * scrape, which keeps running (and is cached) even if we stop waiting for it.
 */
function scrapeAndCache(siteName) {
  let pending = pendingScrapes.get(siteName);
  if (!pending) {
    console.log(`[Scrape] ${siteName}: fetching from source…`);
    pending = SCRAPERS[siteName].fetchAll()
      .then((rawData) => {
        if (!Array.isArray(rawData?.allJobs) || rawData.allJobs.length === 0) {
          throw new Error('Scraper returned no jobs.');
        }
        return scrapeCache.set(siteName, rawData);
      })
      .finally(() => pendingScrapes.delete(siteName));
    pendingScrapes.set(siteName, pending);
  }

  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`No result after ${SCRAPE_WAIT_MS / 1000}s`)),
      SCRAPE_WAIT_MS
    );
  });
  return Promise.race([pending, timeout]).finally(() => clearTimeout(timer));
}

// Enable CORS to allow the React app to make requests to this backend
app.use(cors());

// --- API Endpoints ---

app.get('/api/sites', (req, res) => {
  /**
   * Returns a list of supported site names that the backend can scrape.
   */
  res.json(Object.keys(SCRAPERS));
});

app.get('/api/keywords', (req, res) => {
  /**
   * Returns the default keyword categories used for job filtering.
   * Shape: { SWE: [...], DATA: [...], IT: [...], CYBER: [...] }
   */
  res.json(DEFAULT_CATEGORIES);
});

app.get('/api/cache', (req, res) => {
  /**
   * Returns the current cache status for all sites.
   */
  res.json(scrapeCache.status());
});

app.get('/api/scrape', async (req, res) => {
  /**
   * The main scraping endpoint.
   * Requires a 'site' query parameter.
   * Optionally accepts a 'keyword' query parameter (single override).
   * Optionally accepts a 'keywords' query parameter (comma-separated list
   * to replace the default keyword list for filtering).
   *
   * Uses an in-memory cache (3-hour TTL) to avoid re-fetching the same
   * site. Only the keyword filtering is re-applied on cached data.
   */
  const { site: siteName, keyword, keywords } = req.query;

  for (const [name, value] of Object.entries({ site: siteName, keyword, keywords })) {
    if (value !== undefined && typeof value !== 'string') {
      return res.status(400).json({ error: `The '${name}' query parameter must be a single string.` });
    }
  }

  if (!siteName) {
    return res.status(400).json({ error: "A 'site' query parameter is required." });
  }

  if (!Object.hasOwn(SCRAPERS, siteName)) {
    return res.status(404).json({ error: `Site '${siteName}' is not supported.` });
  }

  const scraper = SCRAPERS[siteName];
  const customKeywords = keywords?.split(',').map((k) => k.trim()).filter(Boolean);

  try {
    const freshData = scrapeCache.get(siteName);
    let entry = freshData ? scrapeCache.getLastGood(siteName) : null;
    let stale = false;

    if (!entry) {
      try {
        entry = await scrapeAndCache(siteName);
      } catch (err) {
        console.error(`[Scrape] ${siteName}: source fetch failed:`, err);
        entry = scrapeCache.getLastGood(siteName);
        if (!entry) {
          return res.status(502).json({ error: `Could not reach or read ${siteName}. Please try again later.` });
        }
        stale = true;
      }
    }

    // Apply keyword filtering on the (possibly cached) raw data
    const { allJobs, companyNames } = entry.data;
    let filteredJobs = scraper.filterJobs(allJobs, keyword || null, customKeywords?.length ? customKeywords : null);

    // Sort by most recent published_date first
    filteredJobs.sort((a, b) => {
      const dateA = parseDateString(a.published_date);
      const dateB = parseDateString(b.published_date);
      if (!dateA && !dateB) return 0;
      if (!dateA) return 1; // Put missing/unparseable dates at the bottom
      if (!dateB) return -1;
      return dateB.getTime() - dateA.getTime();
    });

    // Format dates before sending
    filteredJobs = filteredJobs.map(job => ({
      ...job,
      published_date: formatPublishedDate(job.published_date),
      deadline_date: formatDeadlineDate(job.deadline_date)
    }));

    const cacheInfo = scrapeCache.status()[siteName];

    res.json({
      total_jobs: allJobs.length,
      unique_companies: companyNames.length,
      jobs: filteredJobs,
      cached: Boolean(freshData) || stale,
      stale,
      last_updated: new Date(entry.timestamp).toISOString(),
      cache_remaining_minutes: stale ? 0 : cacheInfo.remainingMinutes,
    });
  } catch (err) {
    console.error(`An error occurred while scraping ${siteName}:`, err);
    res.status(500).json({ error: 'An internal error occurred during scraping.' });
  }
});

app.listen(PORT, () => {
  console.log(`Job Scraper backend running on http://0.0.0.0:${PORT}`);
});
