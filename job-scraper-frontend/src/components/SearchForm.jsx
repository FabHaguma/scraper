// src/components/SearchForm.jsx

import { useState } from 'react';
import { formatCategoryName, formatSiteName } from '../labels';
import Icon from './Icon';

const SearchForm = ({
  sites,
  sitesError,
  retryLoad,
  selectedSite,
  setSelectedSite,
  keyword,
  setKeyword,
  onSearch,
  isLoading,
  canSearch,
  mergedCategories,
  allCategoryNames,
  activeCategories,
  defaultCategories,
  categoriesLoading,
  categoriesError,
  showingAllJobs,
  customCategories,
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
}) => {
  const handleSubmit = (e) => {
    e.preventDefault();
    if (canSearch) onSearch();
  };

  const isDefaultKeyword = (catName, kw) =>
    defaultCategories[catName] && defaultCategories[catName].includes(kw);

  const hasCustomChanges = Object.keys(customCategories).length > 0;
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);

  const activeCatCount = activeCategories.length;
  const totalCatCount = allCategoryNames.length;

  return (
    <div className="search-panel">
      <div className="search-panel-label" id="sources-label">Select a source</div>
      <div className="site-chips" role="group" aria-labelledby="sources-label">
        {['all', ...(sites ?? [])].map((site) => (
          <button
            type="button"
            key={site}
            className={`site-chip${selectedSite === site ? ' active' : ''}`}
            aria-pressed={selectedSite === site}
            onClick={() => setSelectedSite(site)}
          >
            {formatSiteName(site)}
          </button>
        ))}
        <span className={sites === null ? 'source-status' : 'sr-only'} role="status">
          {sitesError || (sites === null && 'Loading sources…')}
        </span>
        {sitesError && (
          <button type="button" className="site-chip" onClick={retryLoad}>Retry</button>
        )}
      </div>

      {/* Keyword Categories */}
      <div className="keywords-section">
        <button
          type="button"
          className={`keywords-collapse-toggle${isCategoriesOpen ? ' open' : ''}`}
          aria-expanded={isCategoriesOpen}
          onClick={() => setIsCategoriesOpen((v) => !v)}
        >
          <span className="collapse-label">
            <Icon name="chevron" className={isCategoriesOpen ? 'open' : ''} />
            Keyword categories
          </span>
          <span className="collapse-summary">
            {categoriesLoading ? 'Loading…' : `${activeCatCount}/${totalCatCount} active`}
            {showingAllJobs && ', showing all jobs'}
          </span>
        </button>

        {isCategoriesOpen && (
          <div className="keywords-body">
            <div className="keywords-header">
              {hasCustomChanges && (
                <button className="reset-btn" onClick={resetToDefaults}>
                  Reset to defaults
                </button>
              )}
            </div>

            {/* Category tabs */}
            <div className="category-tabs">
              {allCategoryNames.map((catName) => {
                const isActive = activeCategories.includes(catName);
                const isExpanded = expandedCategory === catName;
                const isCustomOnly = !defaultCategories[catName];
                const kwCount = (mergedCategories[catName] || []).length;
                return (
                  <div key={catName} className={`category-tab-wrapper${isExpanded ? ' expanded' : ''}`}>
                    <div className={`category-tab${isActive ? ' active' : ''}${isExpanded ? ' expanded' : ''}`}>
                      <button
                        className="category-toggle-btn"
                        onClick={() => toggleCategory(catName)}
                        aria-label={`Use ${formatCategoryName(catName)} category`}
                        aria-pressed={isActive}
                      >
                        <span className={`cat-checkbox${isActive ? ' checked' : ''}`}><Icon name="check" /></span>
                      </button>
                      <button
                        className="category-label-btn"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedCategory(isExpanded ? null : catName)}
                      >
                        <span className="cat-name">
                          {formatCategoryName(catName)}
                          {isCustomOnly && <span className="cat-badge">custom</span>}
                        </span>
                        <span className="cat-count">{kwCount}<span> keyword{kwCount !== 1 && 's'}</span></span>
                        <Icon name="chevron" className={isExpanded ? 'open' : ''} />
                      </button>
                    </div>

                    {/* Expanded keyword list */}
                    {isExpanded && (
                      <div className="category-keywords">
                        <div className="keyword-chips">
                          {(mergedCategories[catName] || []).map((kw) => {
                            const isDef = isDefaultKeyword(catName, kw);
                            return (
                              <span key={kw} className={`keyword-chip${isDef ? ' default' : ''}`}>
                                {kw}
                                {!isDef && (
                                  <button
                                    type="button"
                                    className="keyword-remove"
                                    onClick={() => removeKeywordFromCategory(catName, kw)}
                                    aria-label={`Remove ${kw}`}
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            );
                          })}
                          {(mergedCategories[catName] || []).length === 0 && (
                            <span className="keyword-chip default">No keywords yet</span>
                          )}
                        </div>
                        <form className="keyword-input-row" onSubmit={(e) => {
                          e.preventDefault();
                          addKeywordToCategory(catName, newKeywordInput);
                        }}>
                          <label className="sr-only" htmlFor="category-keyword">Add a keyword to {formatCategoryName(catName)}</label>
                          <input
                            id="category-keyword"
                            type="text"
                            placeholder={`Add to ${formatCategoryName(catName)}…`}
                            value={newKeywordInput}
                            onChange={(e) => setNewKeywordInput(e.target.value)}
                            className="keyword-input"
                          />
                          <button
                            type="submit"
                            className="keyword-add-btn"
                            disabled={!newKeywordInput.trim()}
                          >
                            Add
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Create new category */}
            <form className="new-category-row" onSubmit={(e) => {
              e.preventDefault();
              createCategory(newCategoryInput);
            }}>
              <label className="sr-only" htmlFor="new-category">New category name</label>
              <input
                id="new-category"
                type="text"
                placeholder="New category name…"
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                className="keyword-input"
              />
              <button
                type="submit"
                className="keyword-add-btn"
                disabled={!newCategoryInput.trim()}
              >
                + Category
              </button>
            </form>
          </div>
        )}
      </div>
      {categoriesError && (
        <p className="source-status" role="alert">
          {categoriesError}{' '}
          {!sitesError && (
            <button type="button" className="reset-btn" onClick={retryLoad}>Retry</button>
          )}
        </p>
      )}

      <label className="search-panel-label" htmlFor="search-keyword">
        Keyword <span>(optional, replaces categories)</span>
      </label>
      <form className="search-input-row" onSubmit={handleSubmit}>
        <div className="search-field">
          <Icon name="search" />
          <input
            id="search-keyword"
            type="text"
            placeholder="e.g. accountant"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <button
          type="submit"
          className="search-btn"
          disabled={!canSearch}
        >
          {isLoading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Searching…
            </>
          ) : (
            'Search jobs'
          )}
        </button>
      </form>
    </div>
  );
};

export default SearchForm;
