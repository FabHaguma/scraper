// src/services/api.js

const API_BASE_URL = ''; // Use relative URL - nginx proxies /api to backend

export const apiService = {
  async getSites(signal) {
    const response = await fetch(`${API_BASE_URL}/api/sites`, { signal });
    if (!response.ok) {
      throw new Error('Could not connect to the backend API.');
    }
    return response.json();
  },

  /**
   * Returns the default keyword categories object.
   * Shape: { SWE: [...], DATA: [...], IT: [...], CYBER: [...] }
   */
  async getDefaultCategories(signal) {
    const response = await fetch(`${API_BASE_URL}/api/keywords`, { signal });
    if (!response.ok) {
      throw new Error('Could not fetch default keyword categories.');
    }
    return response.json();
  },

  async scrapeJobs(site, keyword = '', customKeywords = null) {
    const params = new URLSearchParams();
    params.append('site', site);
    if (keyword) {
      params.append('keyword', keyword);
    }
    if (customKeywords && customKeywords.length > 0 && !keyword) {
      params.append('keywords', customKeywords.join(','));
    }

    const url = `${API_BASE_URL}/api/scrape?${params.toString()}`;

    const response = await fetch(url);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const message = typeof body?.error === 'string' && body.error.trim()
        ? body.error
        : `Could not load jobs (HTTP ${response.status}). Please try again later.`;
      throw new Error(message);
    }
    return response.json();
  },
};
