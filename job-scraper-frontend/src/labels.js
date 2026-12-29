const siteNames = {
  all: 'All sites',
  jobinrwanda: 'Job in Rwanda',
  greatrwandajobs: 'Great Rwanda Jobs',
  opportunity: 'Opportunity',
};

const categoryNames = {
  SWE: 'Software',
  DATA: 'Data',
  IT: 'IT',
  CYBER: 'Cybersecurity',
};

export const formatSiteName = (site) =>
  siteNames[site] ?? site.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const formatCategoryName = (category) => categoryNames[category] ?? category;
