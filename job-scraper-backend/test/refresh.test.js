import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createRefresh, readIntervalMs, REFRESH_ERROR_MESSAGE } from '../src/refresh.js';
import { openStore } from '../src/store.js';

const MINUTE = 60 * 1000;
const START = Date.parse('2026-12-29T16:00:00Z');
const INTERVAL = 180 * MINUTE;
const logger = { info() {}, error() {} };

function setup() {
  const directory = mkdtempSync(join(tmpdir(), 'job-refresh-test-'));
  const store = openStore(join(directory, 'jobs.db'));
  return {
    store,
    close() {
      store.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

function result(title = 'Engineer') {
  return { allJobs: [{ title, company: 'Acme', link: 'https://example.test/job' }] };
}

test('accepts a positive interval in hours and falls back on invalid settings', () => {
  assert.equal(readIntervalMs('1.5'), 90 * MINUTE);
  for (const setting of ['', '0', '-1', 'invalid', 'Infinity', '1e308']) {
    assert.equal(readIntervalMs(setting), INTERVAL);
  }
});

test('startup checks success age and waits more than 30 minutes after an attempt', async () => {
  const { store, close } = setup();
  let timestamp = START;
  const calls = [];
  const site = (name) => ({ fetchAll: async () => { calls.push(name); return result(); } });
  const scrapers = {
    due: site('due'), fresh: site('fresh'), boundary: site('boundary'),
    retry: site('retry'), never: site('never'),
  };

  async function checkOnce() {
    const refresh = createRefresh({ scrapers, store, now: () => timestamp, intervalMs: INTERVAL, logger });
    try {
      await refresh.start();
    } finally {
      await refresh.stop();
    }
  }

  try {
    store.saveScrape('due', result(), START - INTERVAL - 2, START - INTERVAL - 1);
    store.saveScrape('fresh', result(), START - 90 * MINUTE, START - 90 * MINUTE);
    store.saveScrape('boundary', result(), START - INTERVAL, START - INTERVAL);
    store.recordFailure('retry', START - 30 * MINUTE, REFRESH_ERROR_MESSAGE);
    await checkOnce();
    assert.deepEqual(calls, ['due', 'never']);

    timestamp += 1;
    await checkOnce();
    assert.deepEqual(calls, ['due', 'never', 'boundary', 'retry']);
    assert.equal(store.getSiteState('retry').last_error, null);
  } finally {
    close();
  }
});

test('shares pending work with startup, and schedules due sites sequentially', async () => {
  const { store, close } = setup();
  const calls = [];
  const gate = Promise.withResolvers();
  const scrapers = {
    slow: { fetchAll: () => { calls.push('slow'); return gate.promise; } },
    next: { fetchAll: async () => { calls.push('next'); return result(); } },
  };
  const refresh = createRefresh({ scrapers, store, now: () => START, logger });

  try {
    const scheduled = refresh.start();
    assert.equal(refresh.start(), scheduled);
    const shared = refresh.refreshSite('slow');
    assert.equal(shared, refresh.refreshSite('slow'));
    await Promise.resolve();
    assert.deepEqual(calls, ['slow']);
    gate.resolve(result());
    await scheduled;
    assert.deepEqual(calls, ['slow', 'next']);
    await refresh.refreshSite('slow');
    assert.deepEqual(calls, ['slow', 'next', 'slow']);
  } finally {
    gate.resolve(result());
    await refresh.stop();
    close();
  }
});

test('keeps previous jobs when a refresh fails and clears the error on recovery', async () => {
  const { store, close } = setup();
  let timestamp = START;
  let fail = false;
  const scrapers = { one: { fetchAll: async () => {
    if (fail) throw new Error('Private exception');
    return result('Latest title');
  } } };
  const refresh = createRefresh({ scrapers, store, now: () => timestamp, logger });

  try {
    await refresh.refreshSite('one');
    const oldRows = store.getActiveJobs('one');
    timestamp += MINUTE;
    fail = true;
    await refresh.refreshSite('one');
    assert.deepEqual(store.getActiveJobs('one'), oldRows);
    assert.deepEqual({ ...store.getSiteState('one') }, {
      site: 'one', last_success_at: START, last_attempt_at: timestamp,
      last_error: REFRESH_ERROR_MESSAGE, baseline_at: START,
    });

    timestamp += MINUTE;
    fail = false;
    await refresh.refreshSite('one');
    assert.equal(store.getSiteState('one').last_error, null);
    assert.equal(store.getSiteState('one').last_success_at, timestamp);
  } finally {
    await refresh.stop();
    close();
  }
});

test('shutdown drains a running scrape and skips later scheduled sites', async () => {
  const { store, close } = setup();
  const gate = Promise.withResolvers();
  const laterCalls = [];
  const scrapers = {
    first: { fetchAll: () => gate.promise },
    later: { fetchAll: async () => { laterCalls.push('later'); return result(); } },
  };
  const refresh = createRefresh({ scrapers, store, now: () => START, logger });

  try {
    const scheduled = refresh.start();
    const draining = refresh.stop();
    await refresh.refreshSite('later');
    gate.resolve(result());
    await Promise.all([scheduled, draining]);
    assert.equal(store.getActiveJobs('first').length, 1);
    assert.deepEqual(laterCalls, []);
  } finally {
    gate.resolve(result());
    await refresh.stop();
    close();
  }
});

test('scraper failures and database read, save, and error-write failures do not stop the schedule', async () => {
  const { store, close } = setup();
  const logged = [];
  const scrapers = {
    read: { fetchAll: async () => assert.fail('Read failure should skip this site') },
    scrape: { fetchAll: () => { throw new Error('scrape failed'); } },
    write: { fetchAll: async () => result() },
    healthy: { fetchAll: async () => result() },
  };
  const brokenStore = {
    ...store,
    purgeInactive: () => { throw new Error('purge failed'); },
    getSiteState(site) {
      if (site === 'read') throw new Error('read failed');
      return store.getSiteState(site);
    },
    saveScrape(site, ...args) {
      if (site === 'write') throw new Error('write failed');
      return store.saveScrape(site, ...args);
    },
    recordFailure(site, ...args) {
      if (site === 'write') throw new Error('error write failed');
      return store.recordFailure(site, ...args);
    },
  };
  const refresh = createRefresh({
    scrapers, store: brokenStore, now: () => START,
    logger: { info() {}, error: (_, error) => logged.push(error.message) },
  });

  try {
    await refresh.start();
    assert.deepEqual(logged, ['purge failed', 'read failed', 'scrape failed', 'write failed', 'error write failed']);
    assert.equal(store.getSiteState('scrape').last_error, REFRESH_ERROR_MESSAGE);
    assert.equal(store.getActiveJobs('healthy').length, 1);
  } finally {
    await refresh.stop();
    close();
  }
});
