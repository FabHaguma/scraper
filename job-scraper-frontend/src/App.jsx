// src/App.jsx

import { useDeferredValue, useMemo, useState } from 'react';
import './App.css';
import CategorySidebar from './components/CategorySidebar';
import Header from './components/Header';
import JobResults from './components/JobResults';
import { useCategories } from './hooks/useCategories';
import { useJobs } from './hooks/useJobs';
import { prepareJobs, selectJobs } from './jobFilters';
import { styleCategories } from './labels';

function App() {
  const categoryState = useCategories();
  const { data, error, isLoading, reload } = useJobs(categoryState.customKeywords);

  const [site, setSite] = useState('all');
  const [view, setView] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const search = useDeferredValue(searchInput.trim());

  const categories = useMemo(() => styleCategories(categoryState.categories), [categoryState.categories]);
  const jobs = useMemo(() => prepareJobs(data?.jobs ?? [], categories), [data, categories]);
  const { siteCounts, categoryCounts, viewCounts, visibleJobs } = useMemo(
    () => selectJobs({ jobs, categories, search, site, view }),
    [jobs, categories, search, site, view]
  );

  const retry = () => {
    if (error) reload();
    if (categoryState.failed) categoryState.reload();
  };

  const isReady = Boolean(data) && !categoryState.isLoading;

  return (
    <>
      <Header
        sites={data?.sites.map((item) => item.site) ?? []}
        siteCounts={isReady ? siteCounts : null}
        site={site}
        onSiteChange={setSite}
        search={searchInput}
        onSearchChange={setSearchInput}
      />
      <div className="layout wrap">
        <CategorySidebar
          {...categoryState}
          categories={categories}
          counts={isReady ? categoryCounts : null}
          isSearching={search !== ''}
          onRetry={retry}
        />
        <JobResults
          data={isReady ? data : null}
          error={error}
          isLoading={isLoading}
          onRetry={retry}
          jobs={visibleJobs}
          viewCounts={viewCounts}
          view={view}
          onViewChange={setView}
          site={site}
          onSiteChange={setSite}
          search={search}
          onSearchChange={setSearchInput}
        />
      </div>
    </>
  );
}

export default App;
