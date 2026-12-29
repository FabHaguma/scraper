// src/scrapers/keywords.js

const TECH_CATEGORIES = {
  SWE: [
    'software', 'developer', 'development', 'engineer', 'engineering',
    'programmer', 'programming', 'backend', 'frontend', 'web', 'fullstack',
  ],
  DATA: [
    'data', 'database', 'analyst', 'analytics', 'machine learning',
    'data science', 'big data',
  ],
  IT: [
    'system', 'network', 'cloud', 'it', 'ict', 'information',
    'technology', 'infrastructure', 'computer', 'devops',
  ],
  CYBER: [
    'cybersecurity', 'security', 'infosec', 'penetration testing',
  ],
};

/**
 * Default keyword categories for job filtering across all scrapers.
 * Each category groups related keywords so users can toggle them
 * and extend them with their own additions.
 */
export const DEFAULT_CATEGORIES = {
  ...TECH_CATEGORIES,
  FINANCE: [
    'accountant', 'accounting', 'accounts', 'finance', 'financial', 'audit',
    'auditor', 'tax', 'treasury', 'banking', 'loan', 'credit', 'cashier',
    'revenue', 'payroll', 'insurance', 'investment', 'economist',
  ],
  SALES: [
    'sales', 'marketing', 'telemarketing', 'communications', 'social media',
    'public relations', 'pr', 'customer', 'brand', 'graphic', 'content',
    'multimedia', 'journalist',
  ],
  HEALTH: [
    'health', 'healthcare', 'medical', 'medicine', 'doctor', 'nurse',
    'nursing', 'midwife', 'clinical', 'laboratory', 'pharmacist', 'pharmacy',
    'radiologist', 'dentist', 'nutrition', 'therapeutic', 'malaria',
  ],
  ADMIN: [
    'administrative', 'administration', 'admin', 'secretary', 'receptionist',
    'office manager', 'office assistant', 'clerk', 'human resource', 'hr',
    'people and culture', 'recruiter', 'procurement', 'logistics',
    'storekeeper',
  ],
};

/**
 * Flat array of all default keywords (used by scrapers as a fallback).
 */
export const DEFAULT_KEYWORDS = [
  ...new Set(Object.values(DEFAULT_CATEGORIES).flat()),
];

export const TECH_KEYWORDS = Object.values(TECH_CATEGORIES).flat();

/**
 * Non-tech phrases that contain a tech keyword in source titles.
 * The other categories still see them: a financial analyst works in finance.
 */
export const TECH_EXCLUSIONS = [
  'business development officer',
  'civil engineer',
  'college of engineering',
  'financial analyst',
  'global health security',
  'mine planning engineer',
  'security guard',
  'water supply system',
];
