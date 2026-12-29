// src/hooks/useCategories.js

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatCategoryName } from '../labels';
import { apiService } from '../services/api';

const STORAGE_KEY_CUSTOM_CATS = 'jobScraper_customCategories';
const STORAGE_KEY_UNTICKED_CATS = 'jobScraper_untickedCategories';
const NO_CATEGORIES = {};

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

/** Default categories from the backend, merged with the visitor's own additions. */
export const useCategories = () => {
  const [attempt, setAttempt] = useState(0);
  const [defaults, setDefaults] = useState(null);
  const [failedAttempt, setFailedAttempt] = useState(null);

  // Keywords the visitor added: { SWE: ['extra'], Teaching: ['teacher'] }
  const [custom, setCustom] = useState(() => loadFromStorage(STORAGE_KEY_CUSTOM_CATS, {}));
  // Only unticked names are saved, so a category added later starts ticked
  const [unticked, setUnticked] = useState(() => loadFromStorage(STORAGE_KEY_UNTICKED_CATS, []));

  useEffect(() => saveToStorage(STORAGE_KEY_CUSTOM_CATS, custom), [custom]);
  useEffect(() => saveToStorage(STORAGE_KEY_UNTICKED_CATS, unticked), [unticked]);

  useEffect(() => {
    const controller = new AbortController();
    apiService.getDefaultCategories(controller.signal).then(setDefaults, () => {
      if (!controller.signal.aborted) setFailedAttempt(attempt);
    });
    return () => controller.abort();
  }, [attempt]);

  const failed = !defaults && failedAttempt === attempt;
  const defaultCategories = defaults ?? NO_CATEGORIES;

  const categories = useMemo(() => {
    const names = [...new Set([...Object.keys(defaultCategories), ...Object.keys(custom)])];
    return names.map((name) => ({
      name,
      isCustom: !defaultCategories[name],
      isActive: !unticked.includes(name),
      defaultKeywords: defaultCategories[name] ?? [],
      customKeywords: (custom[name] ?? []).filter((keyword) => !defaultCategories[name]?.includes(keyword)),
    }));
  }, [defaultCategories, custom, unticked]);

  const customKeywords = useMemo(
    () => [...new Set(Object.values(custom).flat())].sort().join(','),
    [custom]
  );

  const toggleCategory = (name) => {
    setUnticked((prev) => (prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]));
  };

  const setAllActive = (isActive) => setUnticked(isActive ? [] : categories.map((category) => category.name));

  // "java, python" adds two keywords
  const addKeywords = (name, text) => {
    const added = text.toLowerCase().split(',').map((keyword) => keyword.trim()).filter(Boolean);
    setCustom((prev) => ({ ...prev, [name]: [...new Set([...(prev[name] ?? []), ...added])] }));
  };

  const removeKeyword = (name, keyword) => {
    setCustom((prev) => ({ ...prev, [name]: prev[name].filter((item) => item !== keyword) }));
  };

  /** Returns the new name, or null if a category with that name exists. */
  const createCategory = (text) => {
    const name = text.trim();
    const isTaken = categories.some((category) =>
      [category.name, formatCategoryName(category.name)].some((used) => used.toLowerCase() === name.toLowerCase())
    );
    if (!name || isTaken) return null;

    setCustom((prev) => ({ ...prev, [name]: [] }));
    return name;
  };

  const deleteCategory = (name) => {
    setCustom((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== name)));
    setUnticked((prev) => prev.filter((item) => item !== name));
  };

  const resetToDefaults = () => {
    setCustom({});
    setUnticked([]);
  };

  return {
    categories,
    customKeywords,
    hasCustomChanges: categories.some((category) => category.isCustom || category.customKeywords.length > 0),
    isLoading: !defaults && !failed,
    failed,
    reload: useCallback(() => setAttempt((count) => count + 1), []),
    toggleCategory,
    setAllActive,
    addKeywords,
    removeKeyword,
    createCategory,
    deleteCategory,
    resetToDefaults,
  };
};
