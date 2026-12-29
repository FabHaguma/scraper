import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { BaseScraper, createKeywordMatcher } from '../src/scrapers/baseScraper.js';
import { DEFAULT_KEYWORDS } from '../src/scrapers/keywords.js';

const scraper = new BaseScraper();
const jobs = (...titles) => titles.map((title, index) => ({ title, site: 'example', id: index }));

test('default and selected keywords match whole words and simple plurals', () => {
  const listings = jobs('IT Officer', 'Its Head Chef', 'Software Programmer',
    'Senior Systems Analyst', 'Web Developers', 'Ecosystem Coordinator');

  assert.deepEqual(scraper.filterJobs(listings), [listings[0], ...listings.slice(2, 5)]);
  assert.deepEqual(scraper.filterJobs(listings, null, ['system', 'developer']), listings.slice(3, 5));
  assert.deepEqual(scraper.filterJobs(listings, 'it'), [listings[0]]);
  assert.deepEqual(scraper.filterJobs(listings, 'developer'), [listings[4]]);
});

test('keyword lists remove exclusion phrases without hiding other title matches', () => {
  const listings = jobs('SECURITY GUARDS', 'Senior Civil Engineers', 'Mine Planning Engineer',
    'Security Guard and IT Officer', 'Security Guard and Software Developer', 'Security Analyst');

  assert.deepEqual(scraper.filterJobs(listings), listings.slice(3));
  assert.deepEqual(scraper.filterJobs(listings, null, ['SECURITY']), [listings[5]]);
  assert.deepEqual(
    scraper.filterJobs(listings, null, ['security', 'security guard', 'civil engineer']),
    [listings[0], listings[1], ...listings.slice(3)]
  );
  assert.deepEqual(
    scraper.filterJobs(listings, 'security'),
    [listings[0], ...listings.slice(3)]
  );
});

test('the matcher lists each keyword found and applies exclusions to defaults only', () => {
  const matchTitle = createKeywordMatcher(['software', 'security', 'guard', 'c++']);

  assert.deepEqual(matchTitle('Software Security Lead (C++)'), ['software', 'security', 'c++']);
  assert.deepEqual(matchTitle('Security Guards'), ['guard']);
  assert.deepEqual(matchTitle('Driver'), []);
});

test('phrases excluded from tech keywords still count for other categories', () => {
  const matchTitle = createKeywordMatcher(DEFAULT_KEYWORDS);

  assert.deepEqual(matchTitle('Senior Financial Analyst'), ['financial']);
  assert.deepEqual(matchTitle('Health Specialist (Global Health Security)'), ['health']);
  assert.deepEqual(matchTitle('Data Analyst'), ['data', 'analyst']);
});

test('default keywords ignore the employer at the end of a title', () => {
  const matchTitle = createKeywordMatcher(['development', 'health', 'driver', 'ministry']);

  assert.deepEqual(matchTitle('Driver job at Rwanda Development Board'), ['driver']);
  assert.deepEqual(matchTitle('Cleaning Services tender at Ministry of Health'), ['ministry']);
  assert.deepEqual(matchTitle('Health Officer job at Ministry of Health'), ['health', 'ministry']);
});

test('punctuation in search terms is matched literally', () => {
  const listings = jobs('C++ Developer', 'C# Engineer', '.NET Developer', 'Internet',
    'C Developer', 'asp.net engineer', 'XC++ Developer');

  assert.deepEqual(scraper.filterJobs(listings, null, ['c++', 'c#', '.net']), listings.slice(0, 3));
  assert.deepEqual(scraper.filterJobs(listings, 'c++'), [listings[0]]);
});

test('a crafted search term remains literal and finishes quickly', () => {
  const moduleUrl = new URL('../src/scrapers/baseScraper.js', import.meta.url).href;
  const source = `
    import { BaseScraper } from ${JSON.stringify(moduleUrl)};
    const jobs = [{ title: 'a'.repeat(30000) + '!' }, { title: '(a+)+%' }];
    const matches = new BaseScraper().filterJobs(jobs, '(a+)+%');
    process.stdout.write(JSON.stringify(matches));
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', source], {
    encoding: 'utf8',
    timeout: 3000,
  });

  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [{ title: '(a+)+%' }]);
});

test('all returns every job in a new array and preserves extra fields', () => {
  const listings = jobs('Security Guard', 'Its Office Manager');
  const matches = scraper.filterJobs(listings, 'ALL', ['it']);

  assert.deepEqual(matches, listings);
  assert.notStrictEqual(matches, listings);
});
