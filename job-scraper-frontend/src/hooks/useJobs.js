// src/hooks/useJobs.js

import { useCallback, useEffect, useState } from 'react';
import { apiService } from '../services/api';

const RELOAD_AFTER_MS = 10 * 60 * 1000;

/** Loads all jobs. Earlier jobs stay available while a reload runs or fails. */
export const useJobs = (customKeywords) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ request: null, data: null, error: null, loadedAt: 0 });

  const request = `${attempt}|${customKeywords}`;
  const isLoading = result.request !== request;
  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    apiService.getJobs(customKeywords, controller.signal).then(
      (data) => setResult({ request, data, error: null, loadedAt: Date.now() }),
      (error) => {
        if (controller.signal.aborted) return;
        setResult((prev) => ({ ...prev, request, error: error.message }));
      }
    );
    return () => controller.abort();
  }, [request, customKeywords]);

  // Someone coming back to an open tab gets fresh jobs
  useEffect(() => {
    const reloadIfOld = () => {
      const isOld = Date.now() - result.loadedAt > RELOAD_AFTER_MS;
      if (document.visibilityState === 'visible' && !isLoading && isOld) reload();
    };
    document.addEventListener('visibilitychange', reloadIfOld);
    return () => document.removeEventListener('visibilitychange', reloadIfOld);
  }, [result.loadedAt, isLoading, reload]);

  return { data: result.data, error: isLoading ? null : result.error, isLoading, reload };
};
