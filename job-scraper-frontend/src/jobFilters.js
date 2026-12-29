// src/jobFilters.js — decides which jobs are shown. All filtering happens in the browser.

import { describeDeadline } from './jobDisplay';

/** Adds the categories each job belongs to, and what the filters need. */
export const prepareJobs = (jobs, categories) => {
  const keywordSets = categories.map((category) => ({
    category,
    keywords: new Set([...category.defaultKeywords, ...category.customKeywords]),
  }));

  return jobs.map((job) => ({
    ...job,
    categories: keywordSets
      .filter(({ keywords }) => job.matched_keywords.some((keyword) => keywords.has(keyword)))
      .map(({ category }) => category),
    deadline: describeDeadline(job.deadline_date),
    searchText: [job.title, job.company, job.location].filter(Boolean).join(' | '),
  }));
};

/** Every word typed must start a word in the title, company or place. */
const createSearch = (search) => {
  const patterns = search.split(/\s+/).map((word) =>
    new RegExp(`(?:^|[^\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu')
  );
  return (job) => patterns.every((pattern) => pattern.test(job.searchText));
};

const isClosingSoon = (job) => job.deadline?.status === 'urgent';

/**
 * A search looks through every job. Without one, the ticked categories decide,
 * and no ticked category means every job.
 */
export const selectJobs = ({ jobs, categories, search, site, view }) => {
  const noneActive = !categories.some((category) => category.isActive);
  const isOnSite = (job) => site === 'all' || job.site === site;

  const matches = jobs.filter(
    search
      ? createSearch(search)
      : (job) => noneActive || job.categories.some((category) => category.isActive)
  );
  const siteCounts = { all: matches.length };
  for (const job of matches) siteCounts[job.site] = (siteCounts[job.site] ?? 0) + 1;

  const categoryCounts = {};
  for (const job of jobs.filter(isOnSite)) {
    for (const { name } of job.categories) categoryCounts[name] = (categoryCounts[name] ?? 0) + 1;
  }

  const all = matches.filter(isOnSite);
  const views = { all, new: all.filter((job) => job.is_new), closing: all.filter(isClosingSoon) };

  return {
    siteCounts,
    categoryCounts,
    viewCounts: { all: all.length, new: views.new.length, closing: views.closing.length },
    visibleJobs: views[view],
  };
};
