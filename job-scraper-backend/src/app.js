import cors from 'cors';
import express from 'express';
import { nextRefreshAt, REFRESH_ERROR_MESSAGE } from './refresh.js';
import { createKeywordMatcher } from './scrapers/baseScraper.js';
import { formatDeadlineDate, formatPublishedDate, parseDateString } from './scrapers/dateUtils.js';
import { DEFAULT_CATEGORIES, DEFAULT_KEYWORDS } from './scrapers/keywords.js';

const MINUTE_MS = 60 * 1000;
const NEW_JOB_MS = 24 * 60 * MINUTE_MS;
// Leave time to send a JSON response before Nginx's 60-second timeout.
const SCRAPE_WAIT_MS = 50 * 1000;

async function waitForScrapes(scrapes, waitMs) {
  let timer;
  try {
    const timeout = new Promise((resolve) => {
      timer = setTimeout(resolve, waitMs);
      timer.unref();
    });
    await Promise.race([Promise.allSettled(scrapes), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function minutesRemaining(state, intervalMs, now) {
  return Math.max(0, Math.round((nextRefreshAt(state, intervalMs) - now) / MINUTE_MS));
}

function formatJob(job, matchTitle, baseline, now) {
  return {
    site: job.site,
    title: job.title,
    company: job.company,
    link: job.link,
    location: job.location,
    category: job.category,
    matched_keywords: matchTitle(job.title),
    published_date: formatPublishedDate(job.published_date),
    deadline_date: formatDeadlineDate(job.deadline_date),
    first_seen_at: new Date(job.first_seen_at).toISOString(),
    is_new: baseline != null && job.first_seen_at > baseline && job.first_seen_at > now - NEW_JOB_MS,
  };
}

export function createApp({ scrapers, store, refresh, now = Date.now, scrapeWaitMs = SCRAPE_WAIT_MS, logger = console }) {
  const app = express();
  const siteNames = Object.keys(scrapers);

  app.use(cors());

  app.get('/api/sites', (req, res) => {
    res.json(siteNames);
  });

  app.get('/api/keywords', (req, res) => {
    res.json(DEFAULT_CATEGORIES);
  });

  app.get('/api/cache', (req, res) => {
    const timestamp = now();
    const entries = [];
    for (const site of siteNames) {
      const jobs = store.getActiveJobs(site).length;
      if (jobs === 0) continue;
      const state = store.getSiteState(site);
      entries.push([site, {
        jobs,
        ageMinutes: Math.round((timestamp - state.last_success_at) / MINUTE_MS),
        remainingMinutes: minutesRemaining(state, refresh.intervalMs, timestamp),
      }]);
    }
    res.json(Object.fromEntries(entries));
  });

  app.get('/api/scrape', async (req, res) => {
    const { site: siteName, keyword, keywords } = req.query;
    for (const [name, value] of Object.entries({ site: siteName, keyword, keywords })) {
      if (value !== undefined && typeof value !== 'string') {
        return res.status(400).json({ error: `The '${name}' query parameter must be a single string.` });
      }
    }

    if (!siteName) {
      return res.status(400).json({ error: "A 'site' query parameter is required." });
    }
    const allSites = siteName === 'all';
    if (!allSites && !Object.hasOwn(scrapers, siteName)) {
      return res.status(404).json({ error: `Site '${siteName}' is not supported.` });
    }

    const requestedSites = allSites ? siteNames : [siteName];
    const readJobs = () => requestedSites.map((site) => ({ site, jobs: store.getActiveJobs(site) }));
    let data = readJobs();
    const cached = data.some(({ jobs }) => jobs.length > 0);
    if (!cached) {
      await waitForScrapes(requestedSites.map((site) => refresh.refreshSite(site)), scrapeWaitMs);
      data = readJobs();
      if (!data.some(({ jobs }) => jobs.length > 0)) {
        const source = allSites ? 'the job sites' : siteName;
        return res.status(502).json({ error: `Could not reach or read ${source}. Please try again later.` });
      }
    }

    const timestamp = now();
    const customKeywords = keywords?.split(',').map((term) => term.trim()).filter(Boolean);
    const companies = new Set();
    const matches = [];
    let oldestSuccess = Infinity;
    let remainingMinutes = Infinity;

    const sites = data.map(({ site, jobs }) => {
      const state = store.getSiteState(site);
      const hasJobs = jobs.length > 0;
      const failed = Boolean(state?.last_error);
      const lastSuccess = hasJobs ? state.last_success_at : null;
      if (lastSuccess != null) oldestSuccess = Math.min(oldestSuccess, lastSuccess);
      remainingMinutes = Math.min(remainingMinutes, minutesRemaining(state, refresh.intervalMs, timestamp));

      for (const { company } of jobs) {
        if (company.trim() && company !== 'N/A' && company !== 'Unknown') companies.add(company);
      }

      const filtered = scrapers[site].filterJobs(jobs, keyword || null, customKeywords?.length ? customKeywords : null);
      for (const job of filtered) {
        matches.push({
          job,
          publishedAt: parseDateString(job.published_date)?.getTime() ?? -Infinity,
          baseline: state?.baseline_at,
        });
      }

      return {
        site,
        total_jobs: jobs.length,
        matches: filtered.length,
        stale: hasJobs && failed,
        last_updated: lastSuccess == null ? null : new Date(lastSuccess).toISOString(),
        error: failed ? REFRESH_ERROR_MESSAGE : null,
      };
    });

    matches.sort((a, b) => b.publishedAt - a.publishedAt || b.job.first_seen_at - a.job.first_seen_at);
    const matchTitle = createKeywordMatcher([...new Set([...DEFAULT_KEYWORDS, ...(customKeywords ?? [])])]);
    const jobs = matches.map(({ job, baseline }) => formatJob(job, matchTitle, baseline, timestamp));

    res.json({
      total_jobs: sites.reduce((total, site) => total + site.total_jobs, 0),
      unique_companies: companies.size,
      new_jobs: jobs.filter((job) => job.is_new).length,
      jobs,
      cached,
      stale: sites.some((site) => site.stale),
      last_updated: new Date(oldestSuccess).toISOString(),
      cache_remaining_minutes: remainingMinutes,
      sites,
    });
  });

  app.use((error, req, res, next) => {
    logger.error(`[API] ${req.method} ${req.path} failed`, error);
    if (res.headersSent) return next(error);
    res.status(500).json({ error: 'An internal error occurred during scraping.' });
  });

  return app;
}
