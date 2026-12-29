const MINUTE_MS = 60 * 1000;
const RETRY_MS = 30 * MINUTE_MS;
const CHECK_MS = 10 * MINUTE_MS;
const DEFAULT_INTERVAL_MS = 3 * 60 * MINUTE_MS;

export const REFRESH_ERROR_MESSAGE = 'Could not refresh this site. Please try again later.';

export function readIntervalMs(hours = process.env.SCRAPE_INTERVAL_HOURS) {
  const interval = Number(hours) * 60 * MINUTE_MS;
  return Number.isFinite(interval) && interval > 0 ? interval : DEFAULT_INTERVAL_MS;
}

export function nextRefreshAt(state, intervalMs) {
  const afterSuccess = (state?.last_success_at ?? -Infinity) + intervalMs;
  const afterAttempt = (state?.last_attempt_at ?? -Infinity) + RETRY_MS;
  return Math.max(afterSuccess, afterAttempt);
}

export function createRefresh({ scrapers, store, intervalMs = readIntervalMs(), now = Date.now, logger = console }) {
  const pending = new Map();
  let initialCheck;
  let timer;
  let stopped = false;

  function refreshSite(site) {
    if (pending.has(site)) return pending.get(site);
    if (stopped) return Promise.resolve();

    const scrape = Promise.resolve().then(async () => {
      const attemptedAt = now();
      try {
        logger.info(`[Scrape] ${site}: fetching from source`);
        const result = await scrapers[site].fetchAll();
        store.saveScrape(site, result, attemptedAt, now());
        logger.info(`[Scrape] ${site}: saved results`);
      } catch (error) {
        logger.error(`[Scrape] ${site}: refresh failed`, error);
        try {
          store.recordFailure(site, attemptedAt, REFRESH_ERROR_MESSAGE);
        } catch (writeError) {
          logger.error(`[Scrape] ${site}: could not record the failed refresh`, writeError);
        }
      }
    }).finally(() => pending.delete(site));

    pending.set(site, scrape);
    return scrape;
  }

  async function check() {
    try {
      store.purgeInactive(now());
    } catch (error) {
      logger.error('[Scrape] Could not purge inactive jobs', error);
    }

    for (const site of Object.keys(scrapers)) {
      if (stopped) return;
      try {
        if (now() > nextRefreshAt(store.getSiteState(site), intervalMs)) await refreshSite(site);
      } catch (error) {
        logger.error(`[Scrape] ${site}: could not check whether a refresh is due`, error);
      }
    }

    if (!stopped) {
      timer = setTimeout(check, CHECK_MS);
      timer.unref();
    }
  }

  function start() {
    if (!initialCheck && !stopped) initialCheck = check();
    return initialCheck;
  }

  function stop() {
    stopped = true;
    clearTimeout(timer);
    return Promise.allSettled(pending.values());
  }

  return { refreshSite, intervalMs, start, stop };
}
