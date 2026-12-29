import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { createRefresh, REFRESH_ERROR_MESSAGE } from '../src/refresh.js';
import { DEFAULT_CATEGORIES } from '../src/scrapers/keywords.js';
import { openStore } from '../src/store.js';

const START = Date.parse('2026-12-29T16:00:00Z');
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const INTERVAL = 180 * MINUTE;
const logger = { info() {}, error() {} };

function job(title, fields = {}) {
  return {
    title, company: 'Acme', link: `https://example.test/${title.replaceAll(' ', '-')}`,
    location: 'Kigali', category: null, published_date: 'Date pending',
    deadline_date: '2027-01-10', ...fields,
  };
}

function scraper(fetchAll = () => assert.fail('Reading saved jobs should need no scraper')) {
  return {
    fetchAll,
    filterJobs(jobs, keyword, keywords) {
      const terms = keyword ? [keyword] : keywords ?? ['engineering'];
      return jobs.filter(({ title }) => keyword === 'all' || terms.some((term) => title.includes(term)));
    },
  };
}

async function serve(t, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'job-api-test-'));
  const store = openStore(join(directory, 'jobs.db'));
  const scrapers = options.scrapers ?? { alpha: scraper(), beta: scraper() };
  let timestamp = START;
  const now = () => timestamp;
  const refresh = createRefresh({ scrapers, store, now, intervalMs: INTERVAL, logger });
  const app = createApp({
    scrapers, store: options.wrapStore?.(store) ?? store, refresh, now,
    scrapeWaitMs: options.scrapeWaitMs ?? 2 * 1000, logger,
  });
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, '127.0.0.1', (error) => error ? reject(error) : resolve(listener));
  });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await refresh.stop();
    store.close();
    rmSync(directory, { recursive: true, force: true });
  });

  return {
    async get(path) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
      return { status: response.status, headers: response.headers, body: await response.json() };
    },
    save(site, allJobs, at = timestamp, complete) {
      store.saveScrape(site, { allJobs, complete }, at, at);
    },
    setTime(time) { timestamp = time; },
    store,
    refresh,
  };
}

test('single-site and all-site endpoints expose the complete response contract', async (t) => {
  const api = await serve(t);
  const first = job('engineering manager');
  const second = job('operations manager', { location: null, category: 'Operations', company: 'Unknown' });
  const third = job('engineering analyst', { category: 'Data' });
  api.save('alpha', [first, second]);
  api.save('beta', [third], START + 60 * MINUTE);
  api.setTime(START + 75 * MINUTE);
  const alphaDate = new Date(START).toISOString();
  const betaDate = new Date(START + 60 * MINUTE).toISOString();
  const alphaJob = { ...first, site: 'alpha', matched_keywords: ['engineering'], deadline_date: 'Sunday, January 10 2027', first_seen_at: alphaDate, is_new: false };
  const betaJob = { ...third, site: 'beta', matched_keywords: ['engineering', 'analyst'], deadline_date: 'Sunday, January 10 2027', first_seen_at: betaDate, is_new: false };
  const alpha = { site: 'alpha', total_jobs: 2, matches: 1, stale: false, last_updated: alphaDate, error: null };
  const beta = { site: 'beta', total_jobs: 1, matches: 1, stale: false, last_updated: betaDate, error: null };

  const single = await api.get('/api/scrape?site=alpha&keyword=engineering');
  assert.equal(single.status, 200);
  assert.deepEqual(single.body, {
    total_jobs: 2, unique_companies: 1, new_jobs: 0, jobs: [alphaJob], cached: true, stale: false,
    last_updated: alphaDate, cache_remaining_minutes: 105, sites: [alpha],
  });

  const all = await api.get('/api/scrape?site=all&keywords=%20engineering%20,');
  assert.equal(all.status, 200);
  assert.deepEqual(all.body, {
    total_jobs: 3, unique_companies: 1, new_jobs: 0, jobs: [betaJob, alphaJob], cached: true, stale: false,
    last_updated: alphaDate, cache_remaining_minutes: 105, sites: [alpha, beta],
  });

  const sites = await api.get('/api/sites');
  assert.deepEqual(sites.body, ['alpha', 'beta']);
  assert.equal(sites.headers.get('access-control-allow-origin'), '*');
  assert.deepEqual((await api.get('/api/keywords')).body, DEFAULT_CATEGORIES);
  assert.deepEqual((await api.get('/api/cache')).body, {
    alpha: { jobs: 2, ageMinutes: 75, remainingMinutes: 105 },
    beta: { jobs: 1, ageMinutes: 15, remainingMinutes: 165 },
  });
});

test('jobs list the default and requested keywords found in their titles', async (t) => {
  const api = await serve(t);
  api.save('alpha', [job('Software Engineer'), job('Senior Driver'), job('Security Guard')]);
  const matched = async (query) => {
    const { body } = await api.get(`/api/scrape?site=alpha&keyword=all${query}`);
    return Object.fromEntries(body.jobs.map((item) => [item.title, item.matched_keywords]));
  };

  assert.deepEqual(await matched(''), {
    'Software Engineer': ['software', 'engineer'], 'Senior Driver': [], 'Security Guard': [],
  });
  assert.deepEqual(await matched('&keywords=driver,software,guard'), {
    'Software Engineer': ['software', 'engineer'], 'Senior Driver': ['driver'], 'Security Guard': ['guard'],
  });
});

test('saved jobs answer mixed-site requests immediately and exclude retired sites', async (t) => {
  const api = await serve(t);
  api.save('alpha', [job('engineering first')]);
  api.save('retired', [job('engineering extra')]);
  const response = await api.get('/api/scrape?site=all');
  assert.equal(response.status, 200);
  assert.equal(response.body.cached, true);
  assert.equal(response.body.total_jobs, 1);
  assert.equal(response.body.cache_remaining_minutes, 0);
  assert.deepEqual(response.body.jobs.map(({ site }) => site), ['alpha']);
  assert.deepEqual(response.body.sites[1], {
    site: 'beta', total_jobs: 0, matches: 0, stale: false, last_updated: null, error: null,
  });
  assert.deepEqual(Object.keys((await api.get('/api/cache')).body), ['alpha']);
  assert.equal(api.store.getSiteState('beta'), undefined);
});

test('flags only jobs seen within 24 hours and after the first complete scrape', async (t) => {
  const api = await serve(t);
  const partial = job('partial');
  const baseline = job('baseline');
  const newer = job('newer');
  api.save('alpha', [partial], START, false);
  api.save('alpha', [partial, baseline], START + MINUTE);
  const beforeNew = await api.get('/api/scrape?site=alpha&keyword=all');
  assert.equal(beforeNew.body.new_jobs, 0);
  assert.ok(beforeNew.body.jobs.every(({ is_new }) => !is_new));

  const newAt = START + 2 * MINUTE;
  api.save('alpha', [partial, baseline, newer], newAt, false);
  api.setTime(newAt + DAY - 1);
  const justInside = await api.get('/api/scrape?site=alpha&keyword=all');
  assert.equal(justInside.body.new_jobs, 1);
  assert.deepEqual(justInside.body.jobs.filter(({ is_new }) => is_new).map(({ title }) => title), [newer.title]);
  assert.equal((await api.get('/api/scrape?site=alpha&keyword=partial')).body.new_jobs, 0);

  api.setTime(newAt + DAY);
  const expired = await api.get('/api/scrape?site=alpha&keyword=all');
  assert.equal(expired.body.new_jobs, 0);
  assert.ok(expired.body.jobs.every(({ is_new }) => !is_new));
});

test('reports stale data with a safe error and clears stale after a successful refresh', async (t) => {
  const first = job('engineering first');
  let fail = true;
  const alpha = scraper(async () => {
    if (fail) throw new Error('Network details at C:/private/path');
    return { allJobs: [first] };
  });
  const api = await serve(t, { scrapers: { alpha, beta: scraper() } });
  api.save('alpha', [first]);
  api.setTime(START + 4 * 60 * MINUTE);
  await api.refresh.refreshSite('alpha');

  const stale = await api.get('/api/scrape?site=all');
  assert.equal(stale.body.cached, true);
  assert.equal(stale.body.stale, true);
  assert.equal(stale.body.total_jobs, 1);
  assert.equal(stale.body.sites[0].stale, true);
  assert.equal(stale.body.sites[0].error, REFRESH_ERROR_MESSAGE);
  assert.equal(stale.body.sites[1].stale, false);
  assert.equal((await api.get('/api/scrape?site=alpha')).body.cache_remaining_minutes, 30);

  fail = false;
  api.setTime(START + 5 * 60 * MINUTE);
  await api.refresh.refreshSite('alpha');
  const recovered = await api.get('/api/scrape?site=alpha');
  assert.equal(recovered.body.stale, false);
  assert.equal(recovered.body.sites[0].error, null);
});

test('an empty site waits, returns a JSON 502 on timeout, and saves the late result', async (t) => {
  const gate = Promise.withResolvers();
  let calls = 0;
  const alpha = scraper(() => { calls++; return gate.promise; });
  const api = await serve(t, { scrapers: { alpha }, scrapeWaitMs: 30 });

  try {
    const timedOut = await api.get('/api/scrape?site=alpha');
    assert.equal(timedOut.status, 502);
    assert.deepEqual(timedOut.body, { error: 'Could not reach or read alpha. Please try again later.' });
    assert.equal(calls, 1);
    const pending = api.refresh.refreshSite('alpha');
    gate.resolve({ allJobs: [job('engineering late')] });
    await pending;
    const saved = await api.get('/api/scrape?site=alpha');
    assert.equal(saved.status, 200);
    assert.equal(saved.body.cached, true);
    assert.equal(saved.body.jobs[0].title, 'engineering late');
    assert.equal(calls, 1);
  } finally {
    gate.resolve({ allJobs: [job('engineering late')] });
  }
});

test('waits successfully for a single site with no data and serves it as uncached', async (t) => {
  const alpha = scraper(async () => ({ allJobs: [job('engineering first')] }));
  const api = await serve(t, { scrapers: { alpha } });
  const response = await api.get('/api/scrape?site=alpha');
  assert.equal(response.status, 200);
  assert.equal(response.body.cached, false);
  assert.equal(response.body.new_jobs, 0);
});

test('with no saved data, all-site waits for all results and serves the successful ones', async (t) => {
  const failed = Promise.withResolvers();
  const started = Promise.withResolvers();
  const api = await serve(t, {
    scrapers: {
      alpha: scraper(async () => ({ allJobs: [job('engineering first')] })),
      beta: scraper(() => { started.resolve(); return failed.promise; }),
    },
  });
  const pending = api.get('/api/scrape?site=all');
  await started.promise;
  failed.reject(new Error('Private failure'));

  const response = await pending;
  assert.equal(response.status, 200);
  assert.equal(response.body.cached, false);
  assert.equal(response.body.total_jobs, 1);
  assert.equal(response.body.stale, false);
  assert.deepEqual(response.body.sites[1], {
    site: 'beta', total_jobs: 0, matches: 0, stale: false, last_updated: null, error: REFRESH_ERROR_MESSAGE,
  });
});

test('all-site returns a safe 502 when no first scrape succeeds', async (t) => {
  const failure = scraper(async () => { throw new Error('Private failure'); });
  const api = await serve(t, { scrapers: { alpha: failure, beta: failure } });
  const response = await api.get('/api/scrape?site=all');
  assert.equal(response.status, 502);
  assert.deepEqual(response.body, { error: 'Could not reach or read the job sites. Please try again later.' });
});

test('all-site returns the completed results at the deadline and still saves the slower site', async (t) => {
  const slow = Promise.withResolvers();
  const lateJob = job('engineering slow');
  const api = await serve(t, {
    scrapers: {
      alpha: scraper(async () => ({ allJobs: [job('engineering quick')] })),
      beta: scraper(() => slow.promise),
    },
    scrapeWaitMs: 30,
  });

  try {
    const response = await api.get('/api/scrape?site=all');
    assert.equal(response.status, 200);
    assert.equal(response.body.cached, false);
    assert.deepEqual(response.body.jobs.map(({ site }) => site), ['alpha']);
    assert.equal(response.body.sites[1].last_updated, null);

    const pending = api.refresh.refreshSite('beta');
    slow.resolve({ allJobs: [lateJob] });
    await pending;
    const saved = await api.get('/api/scrape?site=all');
    assert.equal(saved.body.cached, true);
    assert.equal(saved.body.total_jobs, 2);
  } finally {
    slow.resolve({ allJobs: [lateJob] });
  }
});

test('validates query parameters and handles unexpected endpoint errors as JSON', async (t) => {
  const api = await serve(t, {
    wrapStore: (store) => ({
      ...store, getActiveJobs() { throw new Error('Database details at C:/private/jobs.db'); },
    }),
  });
  for (const path of ['', '?site=', '?site=alpha&site=beta', '?site=alpha&keyword=a&keyword=b', '?site=alpha&keywords=a&keywords=b']) {
    assert.equal((await api.get(`/api/scrape${path}`)).status, 400, path);
  }
  for (const site of ['toString', 'retired']) {
    assert.equal((await api.get(`/api/scrape?site=${site}`)).status, 404, site);
  }
  for (const path of ['/api/scrape?site=alpha', '/api/cache']) {
    const response = await api.get(path);
    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'An internal error occurred during scraping.' });
  }
});

test('sorts by readable publication date, then by first_seen_at, with unreadable dates last', async (t) => {
  const api = await serve(t);
  api.save('alpha', [
    job('older seen', { published_date: '2026-12-22' }),
    job('older publication', { published_date: '2026-12-20' }),
    job('unreadable earlier'),
  ]);
  api.save('beta', [
    job('newer seen', { published_date: '2026-12-22' }),
    job('newest publication', { published_date: '2026-12-23' }),
    job('unreadable later'),
  ], START + 2 * MINUTE);
  api.setTime(START + 3 * MINUTE);
  const response = await api.get('/api/scrape?site=all&keyword=all');
  assert.deepEqual(response.body.jobs.map(({ title }) => title), [
    'newest publication', 'newer seen', 'older seen', 'older publication', 'unreadable later', 'unreadable earlier',
  ]);
});
