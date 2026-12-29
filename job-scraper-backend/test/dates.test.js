import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatDeadlineDate, formatPublishedDate, isDeadlineValid, parseDateString, toIsoDate,
} from '../src/scrapers/dateUtils.js';

test('numeric and written dates resolve to the source calendar day', () => {
  const cases = [
    ['05-07-2026', '2026-07-05'],
    ['05/07/2026', '2026-07-05'],
    ['2026-07-05', '2026-07-05'],
    ['2026/7/5', '2026-07-05'],
    ['Wednesday, May 28 2025', '2025-05-28'],
    ['Tue, Sep 02, 2025', '2025-09-02'],
    ['15 July 2025', '2025-07-15'],
    ['July 15, 2025', '2025-07-15'],
    ['22nd September 2025', '2025-09-22'],
    ['October 10th, 2025', '2025-10-10'],
    ['25July 2025', '2025-07-25'],
    ['02 febuary 2023', '2023-02-02'],
    ['09  febuary 2023', '2023-02-09'],
    ['29-02-2024', '2024-02-29'],
    ['2026-10-05T00:00:00Z', '2026-10-05'],
    ['2026-09-30T18:49:29.163901687Z', '2026-09-30'],
    ['2026-10-05T23:59:59-05:00', '2026-10-05'],
  ];

  for (const [input, expected] of cases) {
    assert.equal(toIsoDate(input), expected, input);
  }
  assert.deepEqual(parseDateString('2026-07-05'), new Date(2026, 6, 5));
});

test('impossible, incomplete, and missing dates cannot be parsed', () => {
  for (const input of [
    '31-02-2026', '31/04/2026', '2026-02-29', '29 Feb 2025', 'February 30, 2026',
    '2026-02-31T00:00:00Z', '2026-06-20T27:00:00Z', '25/09/202', '2026-13-01',
    'Not available today', 'N/A', '', null, undefined,
  ]) {
    assert.equal(parseDateString(input), null, String(input));
    assert.equal(toIsoDate(input), null, String(input));
  }
});

test('relative dates and display formatting use local calendar days', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 2, 9, 12).getTime() });

  assert.equal(toIsoDate('Today'), '2026-03-09');
  assert.equal(toIsoDate('yesterday'), '2026-03-08');
  assert.equal(toIsoDate('  1 Day Ago  '), '2026-03-08');
  assert.equal(toIsoDate('4 Days Ago'), '2026-03-05');
  assert.equal(formatPublishedDate('2026-03-09'), 'Today');
  assert.equal(formatPublishedDate('2026-03-10'), 'Today');
  assert.equal(formatPublishedDate('2026-03-08'), '1 Day Ago');
  assert.equal(formatPublishedDate('2026-03-05'), '4 Days Ago');
  assert.equal(formatPublishedDate('25/09/202'), '25/09/202');
  assert.equal(formatDeadlineDate('2026-10-05T00:00:00Z'), 'Monday, October 5 2026');
  assert.equal(formatDeadlineDate('25/09/202'), '25/09/202');
  assert.equal(formatDeadlineDate(null), 'N/A');
});

test('deadlines within fourteen calendar days are kept, including unknown deadlines', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 6, 17, 18).getTime() });

  for (const deadline of [
    '05-07-2026', '03/07/2026', '2026-07-03T00:00:00Z', '2026-07-18', 'Today',
    '25/09/202', '31-02-2026', 'N/A', '', undefined,
  ]) {
    assert.equal(isDeadlineValid(deadline), true, String(deadline));
  }
  assert.equal(isDeadlineValid('02-07-2026'), false);
  assert.equal(isDeadlineValid('22nd September 2025'), false);
});
