// src/services/api.js
// Relative URLs: Nginx (or the Vite dev proxy) forwards /api to the backend.

export const apiService = {
  /** Shape: { SWE: ['software', ...], DATA: [...], ... } */
  async getDefaultCategories(signal) {
    const response = await fetch('/api/keywords', { signal });
    if (!response.ok) {
      throw new Error('Could not fetch default keyword categories.');
    }
    return response.json();
  },

  /**
   * Loads every open job from every site. Each job lists the default keywords
   * found in its title, plus any of the comma-separated custom keywords.
   */
  async getJobs(customKeywords, signal) {
    const params = new URLSearchParams({ site: 'all', keyword: 'all' });
    if (customKeywords) params.append('keywords', customKeywords);

    const response = await fetch(`/api/scrape?${params}`, { signal });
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
