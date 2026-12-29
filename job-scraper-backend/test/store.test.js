import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openStore } from '../src/store.js';

const START = Date.parse('2026-12-29T16:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function databasePath(t) {
  const directory = mkdtempSync(join(tmpdir(), 'job-store-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'data', 'jobs.db');
}

function job(title) {
  return { title, company: 'Acme', link: `https://example.test/${title}` };
}

function save(store, allJobs, at = START, complete) {
  store.saveScrape('test', { allJobs, complete }, at - 1, at);
}

test('migrates a new database, uses WAL, and reopens saved data without remigrating', (t) => {
  const path = databasePath(t);
  const pair = {
    ...job('Original'),
    location: 'Kigali',
    category: 'Tech',
    published_date: '  source text  ',
    deadline_date: '2027-01-10',
  };
  const first = openStore(path);
  try {
    save(first, [pair]);
    const reader = new DatabaseSync(path);
    try {
      assert.equal(reader.prepare('PRAGMA user_version').get().user_version, 1);
      assert.equal(reader.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
    } finally {
      reader.close();
    }
  } finally {
    first.close();
  }

  const reopened = openStore(path);
  try {
    assert.deepEqual({ ...reopened.getSiteState('test') }, {
      site: 'test', baseline_at: START, last_success_at: START, last_attempt_at: START - 1, last_error: null,
    });
    assert.deepEqual(reopened.getActiveJobs('test').map((row) => ({ ...row })), [{
      ...pair, site: 'test', first_seen_at: START, last_seen_at: START, active: 1,
    }]);
  } finally {
    reopened.close();
  }
});

test('partial imports preserve active jobs and the first complete import sets the baseline', (t) => {
  const store = openStore(databasePath(t));
  try {
    save(store, [job('First')], START, false);
    save(store, [job('Second')], START + 1, false);
    assert.equal(store.getSiteState('test').baseline_at, null);
    assert.equal(store.getActiveJobs('test').length, 2);

    save(store, [job('Second'), job('Third')], START + 2);
    assert.equal(store.getSiteState('test').baseline_at, START + 2);
    assert.deepEqual(store.getActiveJobs('test').map(({ title }) => title).sort(), ['Second', 'Third']);

    save(store, [job('Third')], START + 3, true);
    assert.equal(store.getSiteState('test').baseline_at, START + 2);
  } finally {
    store.close();
  }
});

test('keeps first_seen_at through updates, disappearance, and reactivation', (t) => {
  const store = openStore(databasePath(t));
  try {
    const original = job('Original');
    const newer = job('Other');
    save(store, [original, newer]);
    const updated = { ...original, title: 'Updated' };

    // Equal timestamps still allow a complete scrape to deactivate missing jobs.
    save(store, [original, updated], START);
    assert.equal(store.getActiveJobs('test').length, 1);
    assert.equal(store.getActiveJobs('test')[0].title, 'Updated');

    save(store, [newer], START + 1);
    assert.deepEqual(store.getActiveJobs('test').map(({ link }) => link), [newer.link]);
    save(store, [updated], START + 2, false);
    const returned = store.getActiveJobs('test').find(({ link }) => link === original.link);
    assert.equal(returned.first_seen_at, START);
    assert.equal(returned.last_seen_at, START + 2);
  } finally {
    store.close();
  }
});

test('empty and malformed listings cannot drop previously saved jobs', (t) => {
  const store = openStore(databasePath(t));
  try {
    save(store, [job('Keep')], START, false);
    const malformed = [{ title: 'No link' }, { ...job('Empty title'), title: '  ' }, null];
    for (const jobs of [[], malformed]) {
      assert.throws(() => save(store, jobs, START + 1), /no jobs with a title and link/);
    }
    save(store, [job('Usable'), ...malformed], START + 1);
    assert.deepEqual(store.getActiveJobs('test').map(({ title }) => title).sort(), ['Keep', 'Usable']);
    assert.equal(store.getSiteState('test').baseline_at, null);
  } finally {
    store.close();
  }
});

test('purges inactive jobs after 90 days unseen without purging active jobs', (t) => {
  const path = databasePath(t);
  const store = openStore(path);
  const reader = new DatabaseSync(path);
  try {
    save(store, [job('Missing'), job('Still active')]);
    save(store, [job('Still active')], START + DAY);
    store.purgeInactive(START + 90 * DAY - 1);
    const rows = reader.prepare('SELECT title FROM jobs ORDER BY title');
    assert.deepEqual(rows.all().map(({ title }) => title), ['Missing', 'Still active']);
    store.purgeInactive(START + 90 * DAY);
    assert.deepEqual(rows.all().map(({ title }) => title), ['Still active']);
  } finally {
    reader.close();
    store.close();
  }
});

test('rolls back earlier writes and the new baseline when a later job cannot be saved', (t) => {
  const store = openStore(databasePath(t));
  try {
    save(store, [job('Keep')], START, false);
    const previousState = store.getSiteState('test');
    const previousJobs = store.getActiveJobs('test');

    const invalidJob = { ...job('Bad write'), location: Buffer.from('not SQLite text') };
    assert.throws(() => save(store, [job('Valid write'), invalidJob], START + 1), /cannot store BLOB value/i);
    assert.deepEqual(store.getSiteState('test'), previousState);
    assert.deepEqual(store.getActiveJobs('test'), previousJobs);

    save(store, [job('Recovery')], START + 2);
    assert.equal(store.getSiteState('test').baseline_at, START + 2);
  } finally {
    store.close();
  }
});
