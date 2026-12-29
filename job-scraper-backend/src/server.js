import { createApp } from './app.js';
import { createRefresh } from './refresh.js';
import { SCRAPERS } from './scrapers/index.js';
import { openStore } from './store.js';

const PORT = process.env.PORT || 5000;
// Docker force-stops the container after 10 seconds.
const SHUTDOWN_WAIT_MS = 5 * 1000;
const store = openStore();
const refresh = createRefresh({ scrapers: SCRAPERS, store });
const app = createApp({ scrapers: SCRAPERS, store, refresh });

const server = app.listen(PORT, (error) => {
  if (error) {
    console.error('[Server] Could not start the backend', error);
    store.close();
    process.exitCode = 1;
    return;
  }

  console.log(`Job Scraper backend running on http://0.0.0.0:${server.address().port}`);
  refresh.start();
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;

  // Do not wait for a running scrape, which could take minutes. Saves are
  // atomic, and the next start picks up any site that was not finished.
  refresh.stop();
  const exit = () => {
    store.close();
    process.exit();
  };
  server.close(exit);
  setTimeout(exit, SHUTDOWN_WAIT_MS);
}

for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, shutdown);
