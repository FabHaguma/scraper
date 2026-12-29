const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const DAY_MS = 24 * 60 * 60 * 1000;

function localDate(year, month, day) {
  year = Number(year);
  month = Number(month);
  day = Number(day);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(0);
  date.setHours(0, 0, 0, 0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

function daysAgo(days) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseDateString(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const str = dateStr.trim();

  if (/^today$/i.test(str)) return daysAgo(0);
  if (/^yesterday$/i.test(str)) return daysAgo(1);
  const relative = str.match(/^(\d+)\s+days?\s+ago$/i);
  if (relative) return daysAgo(Number(relative[1]));

  const dayFirst = str.match(/^(\d{1,2})([-/])(\d{1,2})\2(\d{4})$/);
  if (dayFirst) return localDate(dayFirst[4], dayFirst[3], dayFirst[1]);

  const yearFirst = str.match(/^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/);
  if (yearFirst) return localDate(yearFirst[1], yearFirst[3], yearFirst[4]);

  // The API encodes calendar dates as ISO timestamps, often at midnight UTC.
  const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})T/i);
  if (iso) return Number.isNaN(Date.parse(str)) ? null : localDate(iso[1], iso[2], iso[3]);

  const weekday = /^(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?),\s*/i;
  const withoutWeekday = str.replace(weekday, '');
  const dayMonthYear = withoutWeekday.match(/^(\d{1,2})(?:st|nd|rd|th)?\s*([a-z]+),?\s+(\d{4})$/i);
  const monthDayYear = withoutWeekday.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (!dayMonthYear && !monthDayYear) return null;

  const day = dayMonthYear?.[1] ?? monthDayYear[2];
  const month = dayMonthYear?.[2] ?? monthDayYear[1];
  const year = (dayMonthYear ?? monthDayYear)[3];
  const name = month.toLowerCase().replace(/^febuary$/, 'february');
  const monthNumber = MONTHS.findIndex((item) => item === name || item.slice(0, 3) === name) + 1;
  return localDate(year, monthNumber, day);
}

export function toIsoDate(dateStr) {
  const date = parseDateString(dateStr);
  if (!date) return null;

  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isDeadlineValid(dateStr) {
  const deadline = parseDateString(dateStr);
  return !deadline || deadline >= daysAgo(14);
}

export function formatPublishedDate(dateStr) {
  if (!dateStr || dateStr === 'N/A') return 'N/A';

  const dateObject = parseDateString(dateStr);
  if (!dateObject) return dateStr;

  const diffDays = Math.round((daysAgo(0) - dateObject) / DAY_MS);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1 Day Ago';
  return `${diffDays} Days Ago`;
}

export function formatDeadlineDate(dateStr) {
  if (!dateStr || dateStr === 'N/A') return 'N/A';
  const dateObject = parseDateString(dateStr);
  if (!dateObject) return dateStr;

  const formatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return formatter.format(dateObject).replace(/(\d{1,2}),\s+(\d{4})/, '$1 $2');
}
