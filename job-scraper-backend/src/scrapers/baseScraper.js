// src/scrapers/baseScraper.js

import { DEFAULT_EXCLUSIONS, DEFAULT_KEYWORDS } from './keywords.js';

const defaultKeywords = new Set(DEFAULT_KEYWORDS);

export function buildKeywordPattern(terms, flags = 'i') {
  if (!terms.length) return null;

  const escaped = terms.map((term) => {
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return term.length >= 3 && /[a-z]$/i.test(term) ? `${literal}s?` : literal;
  });
  return new RegExp(`(?<!\\w)(?:${escaped.join('|')})(?!\\w)`, flags);
}

const exclusions = buildKeywordPattern(DEFAULT_EXCLUSIONS, 'gi');

/**
 * Abstract base class for a web scraper.
 * All concrete scrapers must extend this class and implement fetchAll().
 * filterJobs() is provided with a sensible default but can be overridden.
 */
export class BaseScraper {
  /**
   * Fetch and normalize jobs without keyword filtering. Jobs have unique
   * absolute links, nullable locations, and dates in YYYY-MM-DD when readable.
   * A successful result contains at least one job. Set complete to false for
   * a partial result.
   *
   * @returns {Promise<{ allJobs: Array, companyNames: string[], complete?: boolean }>}
   */
  async fetchAll() {
    throw new Error('fetchAll() must be implemented by subclass');
  }

  /**
   * Return a new array of matching jobs. Subclasses may also check deadlines.
   *
   * @param {Array} allJobs - The raw jobs array from fetchAll()
   * @param {string|null} keyword - Single keyword override
   * @param {string[]|null} customKeywords - Custom keyword list
   * @returns {Array} Filtered jobs
   */
  filterJobs(allJobs, keyword = null, customKeywords = null) {
    if (keyword) {
      if (keyword.toLowerCase() === 'all') return allJobs.slice();
      const pattern = buildKeywordPattern([keyword]);
      return allJobs.filter((job) => pattern.test(job.title));
    }

    const keywords = customKeywords?.length ? customKeywords : DEFAULT_KEYWORDS;
    const defaults = buildKeywordPattern(keywords.filter((term) => defaultKeywords.has(term.toLowerCase())));
    const userAdded = buildKeywordPattern(keywords.filter((term) => !defaultKeywords.has(term.toLowerCase())));

    return allJobs.filter(({ title }) =>
      userAdded?.test(title) || defaults?.test(title.replace(exclusions, ' '))
    );
  }
}
