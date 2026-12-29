import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import axios from 'axios';
import { GreatRwandaJobsScraper } from '../src/scrapers/greatrwandajobsScraper.js';
import { JobInRwandaScraper } from '../src/scrapers/jobinrwandaScraper.js';
import { OpportunityScraper } from '../src/scrapers/opportunityScraper.js';

function fixture(name) {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
}

const jobInRwandaPage = fixture('jobinrwanda.html');
const greatRwandaJobsPage = fixture('greatrwandajobs.html');
const opportunityJobs = JSON.parse(fixture('opportunity.json'));
const greatRwandaJobsIndex = 'https://www.greatrwandajobs.com/jobs/';
const jobInRwandaIndex = 'https://www.jobinrwanda.com/jobs/all';
const opportunityIndex = 'https://opportunityapi.ini.rw/api/opportunities';

function response(data, status = 200) {
  return { data, status };
}

function categories(...ids) {
  const options = ids.map((id) => `<option value="${id}">Category ${id}</option>`).join('');
  return `<select id="category" name="category[]">${options}</select>`;
}

function stubGreatRwandaJobs(t, index, categoryPage) {
  t.mock.method(axios, 'get', (url) => {
    if (url === greatRwandaJobsIndex) return index();
    assert.match(url, /^https:\/\/www\.greatrwandajobs\.com\/job-categories\/newest-jobs\/category-/);
    return categoryPage(Number(url.match(/-(\d+)$/)?.[1]));
  });
}

test('JobInRwanda parses visible dates, location, and relative links', async (t) => {
  t.mock.method(axios, 'get', async (url) => {
    assert.equal(url, jobInRwandaIndex);
    return response(jobInRwandaPage + jobInRwandaPage);
  });

  const result = await new JobInRwandaScraper().fetchAll();
  assert.equal(result.complete, true);
  assert.equal(result.allJobs.length, 7);
  assert.deepEqual(result.allJobs[0], {
    title: 'Education Officer',
    company: 'Play International',
    link: 'https://www.jobinrwanda.com/job/education-officer-3',
    location: 'kigali',
    published_date: '2026-12-21',
    deadline_date: '2027-01-10',
  });
  assert.equal(result.allJobs[1].location, 'Karongi');
  assert.equal(new Set(result.companyNames).size, result.companyNames.length);
});

test('JobInRwanda returns null for an absent location and keeps unreadable source dates', async (t) => {
  const page = jobInRwandaPage
    .replace(/<i class="fas fa-map-marker-alt"><\/i> kigali\s+\|/, '')
    .replace('Published on 21-12-2026', 'Published on 25/09/202');
  t.mock.method(axios, 'get', async () => response(page));

  const { allJobs } = await new JobInRwandaScraper().fetchAll();
  assert.equal(allJobs[0].location, null);
  assert.equal(allJobs[0].published_date, '25/09/202');
  assert.equal(allJobs[0].deadline_date, '2027-01-10');
});

test('JobInRwanda rejects failed requests and pages without jobs', async (t) => {
  const scraper = new JobInRwandaScraper();
  const get = t.mock.method(axios, 'get', async () => { throw new Error('offline'); });
  await assert.rejects(scraper.fetchAll(), /JobInRwanda request failed: offline/);

  get.mock.mockImplementation(async () => response('', 503));
  await assert.rejects(scraper.fetchAll(), /JobInRwanda returned HTTP 503/);

  get.mock.mockImplementation(async () => response('<main>No jobs</main>'));
  await assert.rejects(scraper.fetchAll(), /JobInRwanda returned no job listings/);
});

test('GreatRwandaJobs parses nested duty stations and normalizes publication dates', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 29, 10).getTime() });
  stubGreatRwandaJobs(t, () => response(greatRwandaJobsPage), (id) =>
    response(id === 13 ? greatRwandaJobsPage : '<main>No jobs</main>')
  );

  const result = await new GreatRwandaJobsScraper().fetchAll();
  assert.equal(result.complete, true);
  assert.equal(result.allJobs.length, 7);
  assert.deepEqual(result.allJobs[0], {
    title: 'Graduate Software Engineer – Open Source and Linux, Canonical Ubuntu job at Canonical',
    company: 'Canonical',
    link: 'https://www.greatrwandajobs.com/job-categories/job-detail/job-Graduate-Software-Engineer-%E2%80%93-Open-Source-and-Linux,-Canonical-Ubuntu-job-at-Canonical-50289',
    location: 'This Job is Remote',
    category: 'Computer/ IT jobs in Rwanda',
    published_date: '2026-12-29',
    deadline_date: '2027-01-11',
  });
  assert.equal(result.allJobs[1].location, 'Kigali, Rwanda | Kigali');
  assert.deepEqual(result.companyNames, ['Canonical', 'Abundio Energy Ltd', 'UNITECH LTD', 'MOYOTECH Ltd', 'Nyota']);
});

test('GreatRwandaJobs caps concurrency and deduplicates in category order', async (t) => {
  const ids = [90, 12, 23, 34, 45, 56];
  const started = [];
  const finished = [];
  let active = 0;
  let peak = 0;
  stubGreatRwandaJobs(t, () => response(categories(...ids)), async (id) => {
    started.push(id);
    active++;
    peak = Math.max(active, peak);
    await delay(id === ids[0] ? 60 : 5);
    active--;
    finished.push(id);
    const page = greatRwandaJobsPage
      .replace('Canonical-50289"', `Canonical-50289-${id}"`)
      .replace('Graduate Software Engineer –', `Page ${id} –`)
      .replace('IT and Security Administrator job at Abundio Energy Ltd', `Shared listing from ${id}`);
    return response(page);
  });

  const result = await new GreatRwandaJobsScraper().fetchAll();
  assert.equal(peak, 4);
  assert.deepEqual(started, ids);
  assert.notEqual(finished[0], ids[0]);
  const pageIds = result.allJobs
    .map(({ title }) => title.match(/^Page (\d+)/)?.[1])
    .filter(Boolean)
    .map(Number);
  assert.deepEqual(pageIds, ids);
  assert.deepEqual(
    result.allJobs.filter(({ title }) => title.startsWith('Shared listing')).map(({ title }) => title),
    ['Shared listing from 90']
  );
  assert.equal(result.allJobs.length, 12);
  assert.equal(result.complete, true);
});

test('GreatRwandaJobs keeps a useful result when exactly half the pages fail', async (t) => {
  stubGreatRwandaJobs(t, () => response(categories(1, 2, 3, 4)), (id) => {
    if (id === 1) throw new Error('offline');
    if (id === 2) return response('', 503);
    return response(greatRwandaJobsPage);
  });

  const result = await new GreatRwandaJobsScraper().fetchAll();
  assert.equal(result.complete, false);
  assert.equal(result.allJobs.length, 7);
});

test('GreatRwandaJobs rejects a majority of failures or a result without any jobs', async (t) => {
  const scraper = new GreatRwandaJobsScraper();
  let failRequests = true;
  stubGreatRwandaJobs(t, () => response(categories(1, 2, 3)), (id) => {
    if (!failRequests) return response('<main>No jobs</main>');
    if (id !== 2) return response('', 503);
    return response(greatRwandaJobsPage);
  });

  await assert.rejects(scraper.fetchAll(), /failed to load 2 of 3 category pages/);
  failRequests = false;
  await assert.rejects(scraper.fetchAll(), /returned no job listings/);
});

test('GreatRwandaJobs flags fallback category results as incomplete', async (t) => {
  const scraper = new GreatRwandaJobsScraper();
  const scrapedIds = [];
  let indexUnavailable = true;
  stubGreatRwandaJobs(t, () => {
    if (indexUnavailable) throw new Error('offline');
    return response('<main>No categories</main>');
  }, (id) => {
    scrapedIds.push(id);
    return response(greatRwandaJobsPage);
  });

  for (const unavailable of [true, false]) {
    indexUnavailable = unavailable;
    scrapedIds.length = 0;
    const result = await scraper.fetchAll();
    assert.equal(result.complete, false);
    assert.equal(result.allJobs.length, 7);
    assert.deepEqual(scrapedIds, [10, 13, 47, 52]);
  }
});

test('Opportunity parses API fields and keeps the date written in ISO timestamps', async (t) => {
  t.mock.method(axios, 'get', async (url) => {
    assert.equal(url, opportunityIndex);
    return response(opportunityJobs);
  });

  const result = await new OpportunityScraper().fetchAll();
  assert.equal(result.complete, true);
  assert.equal(result.allJobs.length, 7);
  assert.deepEqual(result.allJobs[0], {
    title: 'Database Administrator',
    company: 'I&M Bank Rwanda',
    link: 'https://opportunity.ini.rw/en/opportunities/database-administrator-im-bank-rwanda-99ea497c',
    location: 'Kigali, Rwanda',
    published_date: '2026-09-30',
    deadline_date: '2026-10-05',
  });
  assert.ok(result.companyNames.includes('Kigali Marriott Hotel'));
  assert.equal(new Set(result.companyNames).size, result.companyNames.length);
});

test('Opportunity deduplicates results and normalizes missing dates and locations', async (t) => {
  const job = {
    ...opportunityJobs[0], company_name: '', location_en: '', location_rw: '', closing_date: null,
  };
  t.mock.method(axios, 'get', async () => response({ results: [job, opportunityJobs[0]] }));

  const { allJobs, companyNames } = await new OpportunityScraper().fetchAll();
  assert.equal(allJobs.length, 1);
  assert.equal(allJobs[0].location, null);
  assert.equal(allJobs[0].deadline_date, 'N/A');
  assert.deepEqual(companyNames, ['I&M Bank Rwanda']);
});

test('Opportunity rejects failed requests and invalid or empty API payloads', async (t) => {
  const scraper = new OpportunityScraper();
  const get = t.mock.method(axios, 'get', async () => { throw new Error('offline'); });
  await assert.rejects(scraper.fetchAll(), /Opportunity API request failed: offline/);

  get.mock.mockImplementation(async () => response([], 503));
  await assert.rejects(scraper.fetchAll(), /Opportunity API returned HTTP 503/);

  get.mock.mockImplementation(async () => response({ results: 'invalid' }));
  await assert.rejects(scraper.fetchAll(), /Opportunity API returned an invalid job list/);

  get.mock.mockImplementation(async () => response([]));
  await assert.rejects(scraper.fetchAll(), /Opportunity API returned no job listings/);
});

test('all still checks deadlines on GreatRwandaJobs and Opportunity', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 6, 17, 10).getTime() });
  const jobs = [
    { title: 'Security Guard', category: 'Engineering jobs in Rwanda', deadline_date: '05-07-2026' },
    { title: 'Software Developer', category: 'Computer/ IT jobs in Rwanda', deadline_date: '02-07-2026' },
    { title: 'Office Manager', category: 'Administration', deadline_date: '25/09/202' },
  ];
  const greatRwandaJobs = new GreatRwandaJobsScraper();

  assert.deepEqual(greatRwandaJobs.filterJobs(jobs, 'all'), [jobs[0], jobs[2]]);
  assert.deepEqual(new OpportunityScraper().filterJobs(jobs, 'all'), [jobs[0], jobs[2]]);
  assert.deepEqual(greatRwandaJobs.filterJobs(jobs), []);
  assert.deepEqual(greatRwandaJobs.filterJobs(jobs, 'engineering'), [jobs[0]]);
});
