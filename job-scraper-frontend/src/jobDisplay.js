// src/jobDisplay.js — turns raw job fields into the text shown on the page.

const DAY_MS = 24 * 60 * 60 * 1000;
const URGENT_DAYS = 3;
const shortDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// "( RSSB )" becomes "(RSSB)"
const tidy = (text) => text?.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();

const companyKey = (name) =>
  name.toLowerCase().replace(/\b(ltd|limited)\b/g, '').replace(/[^\p{L}\p{N}]/gu, '');

export const displayValue = (value) => {
  const text = tidy(value);
  return text && text.toUpperCase() !== 'N/A' ? text : null;
};

// Some sites end every title with "job at Company", next to the company name.
export const splitTitle = (title, company) => {
  const match = title.match(/^(.+)\s(job|tender) at\s(.+)$/i);
  if (!match || !company || companyKey(match[3]) !== companyKey(company)) {
    return { title: tidy(title), isTender: false };
  }
  return { title: tidy(match[1]), isTender: match[2].toLowerCase() === 'tender' };
};

// "Kigali, Rwanda | Kigali" says the same thing twice.
export const formatLocation = (value) => {
  const parts = displayValue(value)?.split('|').map((part) => part.trim()).filter(Boolean);
  if (!parts?.length) return null;
  return parts.filter((part, i) => i === 0 || !parts[0].includes(part)).join(', ');
};

// The API sends deadlines as "Monday, January 11 2027".
export const describeDeadline = (value) => {
  const text = displayValue(value);
  if (!text) return null;

  const match = text.match(/^(?:[a-z]+,\s+)?([a-z]+) (\d{1,2}),? (\d{4})$/i);
  const date = match && new Date(`${match[1]} ${match[2]}, ${match[3]}`);
  if (!date || Number.isNaN(date.getTime())) return { text: `Deadline ${text}`, status: 'open' };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((date - today) / DAY_MS);
  const day = Math.abs(days) < 300 ? shortDate.format(date) : longDate.format(date);

  if (days < 0) return { text: `Closed ${day}`, status: 'closed' };
  if (days === 0) return { text: 'Closes today', status: 'urgent' };
  if (days === 1) return { text: 'Closes tomorrow', status: 'urgent' };
  if (days <= URGENT_DAYS) return { text: `Closes in ${days} days`, status: 'urgent' };
  return { text: `Closes ${day}`, status: 'open' };
};

const daysSincePublished = (value) => {
  if (value === 'Today') return 0;
  const match = value?.match(/^(\d+) Days? Ago$/);
  return match ? Number(match[1]) : null;
};

export const describePublished = (value) => {
  const days = daysSincePublished(value);
  if (days === null) return displayValue(value) && `Posted ${value}`;
  // The group heading already says Today or Yesterday
  if (days <= 1) return null;
  return `Posted ${days} days ago`;
};

const groupLabel = (value) => {
  const days = daysSincePublished(value);
  if (days === null) return 'Other dates';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days <= 7) return 'Past week';
  if (days <= 30) return 'Past month';
  return 'Older';
};

// Jobs arrive newest first, so each group is one run of neighbours.
export const groupByPublished = (jobs) => {
  const groups = [];
  for (const job of jobs) {
    const label = groupLabel(job.published_date);
    if (groups.at(-1)?.label !== label) groups.push({ label, jobs: [] });
    groups.at(-1).jobs.push(job);
  }
  return groups;
};
