// src/scrapers/baseScraper.js

import { DEFAULT_KEYWORDS, TECH_EXCLUSIONS, TECH_KEYWORDS } from './keywords.js';

const defaultKeywords = new Set(DEFAULT_KEYWORDS);
const techKeywords = new Set(TECH_KEYWORDS);

export function buildKeywordPattern(terms, flags = 'i') {
  const escaped = terms.map((term) => {
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return term.length >= 3 && /[a-z]$/i.test(term) ? `${literal}s?` : literal;
  });
  return new RegExp(`(?<!\\w)(?:${escaped.join('|')})(?!\\w)`, flags);
}

const exclusions = buildKeywordPattern(TECH_EXCLUSIONS, 'gi');

// Some sites end titles with "job at Company". The company says nothing about the role.
const employerSuffix = /\s(?:job|tender) at\s.*$/i;

/**
 * Return a function that lists which of the keywords a title contains.
 * Default keywords ignore the employer, and tech ones the phrases in
 * TECH_EXCLUSIONS. A visitor's own keywords search the whole title.
 */
export function createKeywordMatcher(keywords) {
  const terms = keywords.map((keyword) => {
    const name = keyword.toLowerCase();
    const scope = techKeywords.has(name) ? 'techRole' : defaultKeywords.has(name) ? 'role' : 'title';
    return { keyword, scope, pattern: buildKeywordPattern([keyword]) };
  });

  return (title) => {
    const role = title.replace(employerSuffix, '');
    const text = { title, role, techRole: role.replace(exclusions, ' ') };
    return terms.filter(({ pattern, scope }) => pattern.test(text[scope])).map(({ keyword }) => keyword);
  };
}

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

    const matchTitle = createKeywordMatcher(customKeywords?.length ? customKeywords : DEFAULT_KEYWORDS);
    return allJobs.filter(({ title }) => matchTitle(title).length > 0);
  }
}
