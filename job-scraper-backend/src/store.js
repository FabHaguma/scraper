import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const DEFAULT_DB_PATH = fileURLToPath(new URL('../data/jobs.db', import.meta.url));
const INACTIVE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

function transaction(db, write) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = write();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch (rollbackError) {
      throw new AggregateError([error, rollbackError], 'Could not roll back the SQLite transaction.');
    }
    throw error;
  }
}

function migrate(db) {
  transaction(db, () => {
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version === 1) return;
    if (version !== 0) throw new Error(`Unsupported jobs database schema version: ${version}`);

    db.exec(`
      CREATE TABLE site_state (
        site TEXT PRIMARY KEY,
        last_success_at INTEGER,
        last_attempt_at INTEGER,
        last_error TEXT,
        baseline_at INTEGER
      ) STRICT;

      CREATE TABLE jobs (
        site TEXT NOT NULL REFERENCES site_state(site),
        link TEXT NOT NULL,
        title TEXT NOT NULL,
        company TEXT NOT NULL,
        location TEXT,
        category TEXT,
        published_date TEXT NOT NULL,
        deadline_date TEXT NOT NULL,
        first_seen_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        active INTEGER NOT NULL CHECK (active IN (0, 1)),
        PRIMARY KEY (site, link)
      ) STRICT;

      CREATE INDEX jobs_by_site_and_activity ON jobs (site, active);
      CREATE INDEX inactive_jobs_by_last_seen ON jobs (last_seen_at) WHERE active = 0;
      PRAGMA user_version = 1;
    `);
  });
}

export function openStore(path = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
    migrate(db);
  } catch (error) {
    db.close();
    throw error;
  }

  const siteState = db.prepare('SELECT * FROM site_state WHERE site = ?');
  const activeJobs = db.prepare('SELECT * FROM jobs WHERE site = ? AND active = 1');
  const deactivate = db.prepare('UPDATE jobs SET active = 0 WHERE site = ? AND active = 1');
  const purge = db.prepare('DELETE FROM jobs WHERE active = 0 AND last_seen_at <= ?');
  const recordSuccess = db.prepare(`
    INSERT INTO site_state (site, last_success_at, last_attempt_at, baseline_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (site) DO UPDATE SET
      last_success_at = excluded.last_success_at,
      last_attempt_at = excluded.last_attempt_at,
      last_error = NULL,
      baseline_at = COALESCE(site_state.baseline_at, excluded.baseline_at)
  `);
  const recordFailure = db.prepare(`
    INSERT INTO site_state (site, last_attempt_at, last_error) VALUES (?, ?, ?)
    ON CONFLICT (site) DO UPDATE SET
      last_attempt_at = excluded.last_attempt_at,
      last_error = excluded.last_error
  `);
  const upsertJob = db.prepare(`
    INSERT INTO jobs (
      site, link, title, company, location, category, published_date, deadline_date,
      first_seen_at, last_seen_at, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT (site, link) DO UPDATE SET
      title = excluded.title,
      company = excluded.company,
      location = excluded.location,
      category = excluded.category,
      published_date = excluded.published_date,
      deadline_date = excluded.deadline_date,
      last_seen_at = excluded.last_seen_at,
      active = 1
  `);

  function saveScrape(site, result, attemptedAt, savedAt) {
    if (!Array.isArray(result?.allJobs)) throw new Error('Scraper returned an invalid job list.');

    const jobs = result.allJobs.filter((job) =>
      typeof job?.title === 'string' && job.title.trim() &&
      typeof job.link === 'string' && job.link.trim()
    );
    if (!jobs.length) throw new Error('Scraper returned no jobs with a title and link.');

    // A malformed row cannot tell us which saved job the listing should replace.
    const complete = result.complete !== false && jobs.length === result.allJobs.length;
    transaction(db, () => {
      recordSuccess.run(site, savedAt, attemptedAt, complete ? savedAt : null);
      if (complete) deactivate.run(site);

      for (const job of jobs) {
        upsertJob.run(
          site, job.link, job.title, job.company ?? 'N/A', job.location ?? null,
          job.category ?? null, job.published_date ?? 'N/A', job.deadline_date ?? 'N/A',
          savedAt, savedAt
        );
      }

      purge.run(savedAt - INACTIVE_RETENTION_MS);
    });
  }

  return {
    getSiteState: (site) => siteState.get(site),
    getActiveJobs: (site) => activeJobs.all(site),
    saveScrape,
    recordFailure: (site, attemptedAt, error) => recordFailure.run(site, attemptedAt, error),
    purgeInactive: (now) => purge.run(now - INACTIVE_RETENTION_MS),
    close: () => db.close(),
  };
}
