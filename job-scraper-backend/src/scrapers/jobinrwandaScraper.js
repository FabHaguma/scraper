// src/scrapers/jobinrwandaScraper.js

import axios from 'axios';
import * as cheerio from 'cheerio';
import { BaseScraper } from './baseScraper.js';
import { toIsoDate } from './dateUtils.js';

export class JobInRwandaScraper extends BaseScraper {
  /**
   * Scraper for 'jobinrwanda.com' with filtering and date extraction.
   */
  async fetchAll() {
    const listingsUrl = 'https://www.jobinrwanda.com/jobs/all';
    const BASE_URL = 'https://www.jobinrwanda.com';

    const HEADERS = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    };

    let response;
    try {
      response = await axios.get(listingsUrl, { headers: HEADERS, timeout: 15000 });
    } catch (err) {
      throw new Error('JobInRwanda request failed: ' + err.message, { cause: err });
    }

    if (response.status !== 200) {
      throw new Error(`JobInRwanda returned HTTP ${response.status}`);
    }

    const $ = cheerio.load(response.data ?? '');
    const jobElements = $('article.node--type-job');

    const allJobs = [];
    const companyNames = new Set();
    const links = new Set();

    jobElements.each((_, el) => {
      const $el = $(el);
      const titleEl = $el.find('h5.card-title').first();
      const title = titleEl.text().trim();
      const href = titleEl.closest('a').attr('href');
      if (!title || !href || !URL.canParse(href, BASE_URL)) return;

      const jobUrl = new URL(href, BASE_URL);
      if (jobUrl.protocol !== 'https:' && jobUrl.protocol !== 'http:') return;
      const link = jobUrl.href;
      if (links.has(link)) return;
      links.add(link);

      const cardTextEl = $el.find('p.card-text').first();
      const company = cardTextEl.children('a').first().text().trim() || 'N/A';
      const marker = cardTextEl.find('.fa-map-marker-alt').get(0);
      const locationText = marker?.nextSibling?.data?.split('|', 1)[0].trim();
      const location = locationText && locationText !== 'N/A' ? locationText : null;

      const metadata = cardTextEl.contents().toArray();
      const lineBreak = metadata.findIndex((node) => node.name === 'br');
      const cardText = $(lineBreak < 0 ? metadata : metadata.slice(0, lineBreak)).text();
      const publishedDate = cardText.match(/(?:^|\|)\s*Published on\s+([^|]+)/i)?.[1].trim() || 'N/A';
      const deadlineDate = cardText.match(/(?:^|\|)\s*Deadline\s+([^|]+)/i)?.[1].trim() || 'N/A';

      allJobs.push({
        title,
        company,
        link,
        location,
        published_date: toIsoDate(publishedDate) ?? publishedDate,
        deadline_date: toIsoDate(deadlineDate) ?? deadlineDate,
      });

      if (company !== 'N/A') {
        companyNames.add(company);
      }
    });

    if (!allJobs.length) {
      throw new Error('JobInRwanda returned no job listings');
    }

    return { allJobs, companyNames: [...companyNames], complete: true };
  }
}
