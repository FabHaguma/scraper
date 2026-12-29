// src/scrapers/greatrwandajobsScraper.js

import axios from 'axios';
import * as cheerio from 'cheerio';
import { BaseScraper, buildKeywordPattern } from './baseScraper.js';
import { isDeadlineValid, toIsoDate } from './dateUtils.js';

const BASE_URL = 'https://www.greatrwandajobs.com';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
};
const FALLBACK_CATEGORIES = [
  { value: '10', name: 'Engineering jobs in Rwanda' },
  { value: '13', name: 'Computer/ IT jobs in Rwanda' },
  { value: '47', name: 'Data, Monitoring, and Research jobs in Rwanda' },
  { value: '52', name: 'Technician jobs in Rwanda' },
];

async function mapWithConcurrency(items, limit, mapItem) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await mapItem(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(items.length, limit) }, worker));
  return results;
}

function parseJobs(html) {
  const $ = cheerio.load(html);
  const jobs = [];
  $('div#js-jobs-wrapper div.js-toprow').each((_, el) => {
    const job = $(el);
    const titleElement = job.find('a.jobtitle').first();
    const title = titleElement.text().trim();
    const href = titleElement.attr('href');
    if (!title || !href || !URL.canParse(href, BASE_URL)) return;
    const jobUrl = new URL(href, BASE_URL);
    if (jobUrl.protocol !== 'https:' && jobUrl.protocol !== 'http:') return;

    const fields = new Map();
    job.find('div.js-second-row .js-fields').each((_, field) => {
      const label = $(field).children('span.js-bold').first().text().trim();
      if (label) fields.set(label, $(field).text().trimStart().slice(label.length).trim());
    });

    const publishedDate = fields.get('Posted:') || 'N/A';
    const deadlineDate = fields.get('Deadline of this Job:') || 'N/A';
    const dutyStation = fields.get('Duty Station:');

    jobs.push({
      title,
      company: job.find('div.js-image img').first().attr('title')?.trim() || 'N/A',
      link: jobUrl.href,
      location: dutyStation && dutyStation !== 'N/A' ? dutyStation : null,
      category: fields.get('Job Category:') || 'N/A',
      published_date: toIsoDate(publishedDate) ?? publishedDate,
      deadline_date: toIsoDate(deadlineDate) ?? deadlineDate,
    });
  });
  return jobs;
}

export class GreatRwandaJobsScraper extends BaseScraper {
  async _fetchCategoriesFromWebsite() {
    try {
      const response = await axios.get(`${BASE_URL}/jobs/`, { headers: HEADERS, timeout: 20000 });
      if (response.status !== 200) throw new Error(`HTTP ${response.status}`);

      const $ = cheerio.load(response.data);
      const categories = [];
      $('select#category[name="category[]"] option').each((_, option) => {
        const value = $(option).attr('value');
        const name = $(option).text().trim();
        if (value && name) categories.push({ value, name });
      });
      return categories;
    } catch (err) {
      console.error(`Error fetching categories from website: ${err.message}`);
      return [];
    }
  }

  async fetchAll() {
    const allCategories = await this._fetchCategoriesFromWebsite();
    const usingFallback = allCategories.length === 0;
    if (usingFallback) console.log('Using fallback static categories');

    const categories = usingFallback ? FALLBACK_CATEGORIES : allCategories;
    const pages = await mapWithConcurrency(categories, 4, async ({ name, value }) => {
      const slug = name.toLowerCase()
        .replace(/[^a-z0-9\s/\-]/g, '')
        .replace(/[\s/]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const url = `${BASE_URL}/job-categories/newest-jobs/category-${slug}-${value}`;

      try {
        const response = await axios.get(url, { headers: HEADERS, timeout: 20000 });
        if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
        return { jobs: parseJobs(response.data) };
      } catch (error) {
        console.error(`Error fetching the URL ${url}: ${error.message}`);
        return { error };
      }
    });

    const allJobs = [];
    const links = new Set();
    const companyNames = new Set();
    let failedPages = 0;
    let lastError;

    for (const page of pages) {
      if (page.error) {
        failedPages++;
        lastError = page.error;
        continue;
      }

      for (const job of page.jobs) {
        if (links.has(job.link)) continue;
        links.add(job.link);
        allJobs.push(job);
        if (job.company !== 'N/A') companyNames.add(job.company);
      }
    }

    if (failedPages > pages.length / 2) {
      throw new Error(
        `GreatRwandaJobs failed to load ${failedPages} of ${pages.length} category pages`,
        { cause: lastError }
      );
    }
    if (!allJobs.length) {
      throw new Error('GreatRwandaJobs returned no job listings', { cause: lastError });
    }

    return { allJobs, companyNames: [...companyNames], complete: !usingFallback && failedPages === 0 };
  }

  // A single search term can also match the category. Both modes check deadlines.
  filterJobs(allJobs, keyword = null, customKeywords = null) {
    const pattern = keyword && keyword.toLowerCase() !== 'all' ? buildKeywordPattern([keyword]) : null;
    const matched = pattern
      ? allJobs.filter((job) => pattern.test(job.title) || pattern.test(job.category ?? ''))
      : super.filterJobs(allJobs, keyword, customKeywords);
    return matched.filter((job) => isDeadlineValid(job.deadline_date));
  }
}
