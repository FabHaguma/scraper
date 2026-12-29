const siteNames = {
  all: 'All sites',
  jobinrwanda: 'Job in Rwanda',
  greatrwandajobs: 'Great Rwanda Jobs',
  opportunity: 'Opportunity',
};

export const formatSiteName = (site) =>
  siteNames[site] ?? site.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
