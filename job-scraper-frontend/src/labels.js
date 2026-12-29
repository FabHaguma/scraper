// src/labels.js — friendly names, icons and colours.

const siteNames = {
  all: 'All sites',
  jobinrwanda: 'Job in Rwanda',
  greatrwandajobs: 'Great Rwanda Jobs',
  opportunity: 'Opportunity',
};

const defaultCategories = {
  SWE: { label: 'Software', icon: 'code', tone: 'blue' },
  DATA: { label: 'Data', icon: 'chart', tone: 'ink' },
  IT: { label: 'IT', icon: 'server', tone: 'steel' },
  CYBER: { label: 'Cybersecurity', icon: 'shield', tone: 'navy' },
  FINANCE: { label: 'Finance', icon: 'banknote', tone: 'dusk' },
  SALES: { label: 'Sales and marketing', icon: 'megaphone', tone: 'sky' },
  HEALTH: { label: 'Health', icon: 'health', tone: 'harbour' },
  ADMIN: { label: 'Admin and HR', icon: 'people', tone: 'stone' },
};

const customTones = ['slate', 'blue', 'ink', 'steel', 'navy'];

export const formatSiteName = (site) =>
  siteNames[site] ?? site.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const formatCategoryName = (name) => defaultCategories[name]?.label ?? name;

/** Adds a label, icon and colour to each category. */
export const styleCategories = (categories) => {
  let customCount = 0;
  return categories.map((category) => ({
    ...category,
    ...(defaultCategories[category.name] ?? {
      label: category.name,
      icon: 'tag',
      tone: customTones[customCount++ % customTones.length],
    }),
  }));
};
