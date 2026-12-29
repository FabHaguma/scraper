// src/scrapers/opportunityScraper.js

import axios from 'axios';
import { BaseScraper } from './baseScraper.js';
import { isDeadlineValid, toIsoDate } from './dateUtils.js';

export class OpportunityScraper extends BaseScraper {
  /**
   * Scraper for 'opportunity.ini.rw' using their internal API.
   */

  async fetchAll() {
    const baseUrl = 'https://opportunityapi.ini.rw/api/opportunities';

    const params = {
      locale: 'en',
      limit: 200,
      offset: 0,
      status: 'approved',
      sort: 'default_ranking',
      q: '',
    };

    const headers = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      Accept: 'application/json',
      Origin: 'https://opportunity.ini.rw',
      Referer: 'https://opportunity.ini.rw/',
    };

    console.log(`Fetching data from ${baseUrl}...`);

    let response;
    try {
      response = await axios.get(baseUrl, {
        params,
        headers,
        timeout: 10000,
      });
    } catch (err) {
      throw new Error('Opportunity API request failed: ' + err.message, { cause: err });
    }

    if (response.status !== 200) {
      throw new Error(`Opportunity API returned HTTP ${response.status}`);
    }

    const { data } = response;
    // The API returns a list directly or a dict with results/data/items
    let rawJobs = [];
    if (Array.isArray(data)) {
      rawJobs = data;
    } else if (data && typeof data === 'object') {
      if (data.results) rawJobs = data.results;
      else if (data.data) rawJobs = data.data;
      else if (data.items) rawJobs = data.items;
    }

    const allJobs = [];
    const companyNames = new Set();
    const links = new Set();

    if (!Array.isArray(rawJobs)) {
      throw new Error('Opportunity API returned an invalid job list');
    }

    for (const job of rawJobs) {
      const slug = job?.slug?.trim();
      if (!slug) continue;

      const fullLink = `https://opportunity.ini.rw/en/opportunities/${slug}`;
      if (links.has(fullLink)) continue;
      links.add(fullLink);

      const title = job.title_en || job.title_rw || 'No Title';

      const publishedDate = job.created_at?.trim() || 'N/A';
      const deadlineDate = job.closing_date?.trim() || 'N/A';
      const locationText = job.location_en?.trim() || job.location_rw?.trim();
      const location = locationText && locationText !== 'N/A' ? locationText : null;

      let companyName = 'Unknown';
      if (job.company_name) {
        companyName = job.company_name;
      } else if (job.company && typeof job.company === 'object') {
        companyName = job.company.name || 'Unknown';
      } else if (typeof job.company === 'string') {
        companyName = job.company;
      }

      allJobs.push({
        title,
        company: companyName,
        link: fullLink,
        published_date: toIsoDate(publishedDate) ?? publishedDate,
        deadline_date: toIsoDate(deadlineDate) ?? deadlineDate,
        location,
      });

      if (companyName !== 'Unknown') {
        companyNames.add(companyName);
      }
    }

    if (!allJobs.length) {
      throw new Error('Opportunity API returned no job listings');
    }

    return { allJobs, companyNames: [...companyNames], complete: true };
  }

  /**
   * Override filterJobs to also check deadline validity.
   */
  filterJobs(allJobs, keyword = null, customKeywords = null) {
    return super.filterJobs(allJobs, keyword, customKeywords).filter(
      (job) => isDeadlineValid(job.deadline_date)
    );
  }
}
