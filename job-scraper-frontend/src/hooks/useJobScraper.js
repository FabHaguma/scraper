// src/hooks/useJobScraper.js

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { apiService } from '../services/api';

const STORAGE_KEY_CUSTOM_CATS = 'jobScraper_customCategories';
const STORAGE_KEY_ACTIVE_CATS = 'jobScraper_activeCategories';
const EMPTY_CATEGORIES = {};

const loadFromStorage = (key, fallback) => {
  try {
    const stored = localStorage.getItem(key);
    return stored !== null ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
};

const saveToStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked or full. The page still works without it.
  }
};

export const useJobScraper = () => {
  const [sites, setSites] = useState(null);
  const [sitesError, setSitesError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedSite, setSelectedSite] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [jobData, setJobData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Category management
  // defaultCategories: { SWE: [...], DATA: [...], ... } from the backend
  const [loadedCategories, setLoadedCategories] = useState(null);
  const [categoriesError, setCategoriesError] = useState(null);
  const defaultCategories = loadedCategories ?? EMPTY_CATEGORIES;
  const categoriesLoading = loadedCategories === null && !categoriesError;

  // customCategories: user overrides/additions stored in localStorage
  // Shape: { SWE: ['extra1'], MYCAT: ['kw1', 'kw2'] }
  // These are MERGED with defaults — custom keywords for a default category
  // are appended, and entirely new categories are added.
  const [customCategories, setCustomCategories] = useState(() =>
    loadFromStorage(STORAGE_KEY_CUSTOM_CATS, {})
  );

  // activeCategories: set of category names currently enabled for filtering
  const [savedActiveCategories, setActiveCategories] = useState(() =>
    loadFromStorage(STORAGE_KEY_ACTIVE_CATS, null) // null = all active
  );

  // UI state for adding keywords / categories
  const [newKeywordInput, setNewKeywordInput] = useState('');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [expandedCategory, setExpandedCategory] = useState(null);

  // Persist to localStorage
  useEffect(() => {
    saveToStorage(STORAGE_KEY_CUSTOM_CATS, customCategories);
  }, [customCategories]);

  useEffect(() => {
    if (savedActiveCategories !== null) {
      saveToStorage(STORAGE_KEY_ACTIVE_CATS, savedActiveCategories);
    }
  }, [savedActiveCategories]);

  useEffect(() => {
    const controller = new AbortController();
    apiService.getSites(controller.signal).then(setSites).catch(() => {
      if (!controller.signal.aborted) setSitesError('Could not load sources.');
    });
    return () => controller.abort();
  }, [loadAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    apiService.getDefaultCategories(controller.signal).then(setLoadedCategories).catch(() => {
      if (!controller.signal.aborted) setCategoriesError('Could not load default categories.');
    });
    return () => controller.abort();
  }, [loadAttempt]);

  const retryLoad = () => {
    setSitesError(null);
    setCategoriesError(null);
    setLoadAttempt((attempt) => attempt + 1);
  };

  // Merged view: defaults + custom additions
  const mergedCategories = useMemo(() => {
    const merged = {};
    // Start with default categories
    for (const [cat, kws] of Object.entries(defaultCategories)) {
      merged[cat] = [...kws];
    }
    // Merge custom categories (append to existing or create new)
    for (const [cat, kws] of Object.entries(customCategories)) {
      if (merged[cat]) {
        // Add only keywords not already present
        for (const kw of kws) {
          if (!merged[cat].includes(kw)) merged[cat].push(kw);
        }
      } else {
        merged[cat] = [...kws];
      }
    }
    return merged;
  }, [defaultCategories, customCategories]);

  const allCategoryNames = useMemo(() => Object.keys(mergedCategories), [mergedCategories]);
  const activeCategories = useMemo(
    () => allCategoryNames.filter((name) => savedActiveCategories?.includes(name) ?? true),
    [allCategoryNames, savedActiveCategories]
  );
  const activeKeywords = useMemo(
    () => [...new Set(activeCategories.flatMap((name) => mergedCategories[name]))],
    [activeCategories, mergedCategories]
  );
  const searchTerm = keyword.trim();
  const showingAllJobs = !categoriesLoading && !searchTerm && activeKeywords.length === 0;
  const canSearch = !isLoading && (!categoriesLoading || Boolean(searchTerm));

  // Toggle a category on/off
  const toggleCategory = (catName) => {
    setActiveCategories((prev) => {
      const set = new Set(prev ?? allCategoryNames);
      if (set.has(catName)) {
        set.delete(catName);
      } else {
        set.add(catName);
      }
      return [...set];
    });
  };

  // Add a keyword to a specific category
  const addKeywordToCategory = (catName, kw) => {
    const trimmed = kw.trim().toLowerCase();
    if (!trimmed || mergedCategories[catName]?.includes(trimmed)) return;

    setCustomCategories((prev) => ({
      ...prev,
      [catName]: [...new Set([...(prev[catName] ?? []), trimmed])],
    }));
    setNewKeywordInput('');
  };

  // Remove a keyword from a category
  const removeKeywordFromCategory = (catName, kw) => {
    if (defaultCategories[catName]?.includes(kw)) return;

    const remaining = (customCategories[catName] || []).filter((keyword) => keyword !== kw);
    if (remaining.length === 0 && !defaultCategories[catName]) {
      setCustomCategories((prev) => {
        const updated = { ...prev };
        delete updated[catName];
        return updated;
      });
      setActiveCategories((prev) => prev?.filter((name) => name !== catName) ?? null);
      setExpandedCategory(null);
    } else {
      setCustomCategories((prev) => ({ ...prev, [catName]: remaining }));
    }
  };

  // Create a new category
  const createCategory = (name) => {
    const trimmed = name.trim().toUpperCase();
    if (!trimmed || mergedCategories[trimmed]) return;

    setCustomCategories((prev) => ({ ...prev, [trimmed]: [] }));
    setActiveCategories((prev) => prev === null ? null : [...prev, trimmed]);
    setExpandedCategory(trimmed);
    setNewCategoryInput('');
  };

  // Reset to defaults (clear all custom)
  const resetToDefaults = () => {
    setCustomCategories({});
    setActiveCategories(Object.keys(defaultCategories));
  };

  // Earlier results stay on screen, dimmed, until the new ones arrive
  const hasSearched = useRef(false);
  const runSearch = useCallback(async (site, term, keywords) => {
    hasSearched.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const data = await apiService.scrapeJobs(site, term, keywords);
      setJobData((prev) => ({
        ...data,
        showSources: site === 'all',
        searchId: (prev?.searchId ?? 0) + 1,
      }));
    } catch (err) {
      setJobData(null);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const apiTerm = showingAllJobs ? 'all' : searchTerm;
  const handleSearch = () => {
    if (canSearch) runSearch(selectedSite, apiTerm, activeKeywords);
  };

  // Open the page with results instead of an empty screen
  useEffect(() => {
    if (loadedCategories && !hasSearched.current) runSearch(selectedSite, apiTerm, activeKeywords);
  }, [loadedCategories, runSearch, selectedSite, apiTerm, activeKeywords]);

  return {
    sites,
    sitesError,
    retryLoad,
    selectedSite,
    setSelectedSite,
    keyword,
    setKeyword,
    jobData,
    isLoading,
    canSearch,
    error,
    handleSearch,
    // Category management
    mergedCategories,
    allCategoryNames,
    activeCategories,
    defaultCategories,
    categoriesLoading,
    categoriesError,
    showingAllJobs,
    toggleCategory,
    addKeywordToCategory,
    removeKeywordFromCategory,
    createCategory,
    resetToDefaults,
    newKeywordInput,
    setNewKeywordInput,
    newCategoryInput,
    setNewCategoryInput,
    expandedCategory,
    setExpandedCategory,
    customCategories,
  };
};
