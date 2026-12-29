// src/components/CategorySidebar.jsx

import { useState } from 'react';
import CategoryItem from './CategoryItem';
import Icon from './Icon';

const CategorySidebar = ({
  categories,
  counts,
  isSearching,
  isLoading,
  failed,
  onRetry,
  hasCustomChanges,
  toggleCategory,
  setAllActive,
  addKeywords,
  removeKeyword,
  createCategory,
  deleteCategory,
  resetToDefaults,
}) => {
  const [isOpenOnPhone, setIsOpenOnPhone] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [newName, setNewName] = useState('');

  const activeCount = categories.filter((category) => category.isActive).length;
  const allActive = activeCount === categories.length;

  const handleCreate = (e) => {
    e.preventDefault();
    const name = createCategory(newName);
    if (name) {
      setExpanded(name);
      setNewName('');
    }
  };

  return (
    <aside className={`sidebar${isOpenOnPhone ? ' open' : ''}`} aria-label="Categories">
      <div className="sidebar-head">
        <h2>Categories</h2>
        <button
          type="button"
          className="sidebar-toggle"
          aria-expanded={isOpenOnPhone}
          onClick={() => setIsOpenOnPhone((open) => !open)}
        >
          Categories
          <span>{activeCount} of {categories.length} on</span>
          <Icon name="chevron" className={isOpenOnPhone ? 'open' : ''} />
        </button>
        {categories.length > 0 && (
          <button
            type="button"
            className="text-btn"
            disabled={isSearching}
            onClick={() => setAllActive(!allActive)}
          >
            {allActive ? 'Untick all' : 'Tick all'}
          </button>
        )}
      </div>

      <div className="sidebar-body">
        {isSearching ? (
          <p className="sidebar-note">Your search covers every job, so categories are paused.</p>
        ) : (
          categories.length > 0 && activeCount === 0 && (
            <p className="sidebar-note">Nothing is ticked, so every job is shown.</p>
          )
        )}
        {isLoading && <div className="skeleton-line" aria-hidden="true" />}
        {failed && (
          <p className="sidebar-note" role="alert">
            Could not load the default categories.{' '}
            <button type="button" className="text-btn" onClick={onRetry}>Try again</button>
          </p>
        )}

        <ul className="category-list">
          {categories.map((category) => (
            <CategoryItem
              key={category.name}
              category={category}
              count={counts && (counts[category.name] ?? 0)}
              isPaused={isSearching}
              isExpanded={expanded === category.name}
              onExpand={() => setExpanded((name) => (name === category.name ? null : category.name))}
              onToggle={() => toggleCategory(category.name)}
              onAdd={(text) => addKeywords(category.name, text)}
              onRemove={(keyword) => removeKeyword(category.name, keyword)}
              onDelete={() => deleteCategory(category.name)}
            />
          ))}
        </ul>

        <form className="add-row" onSubmit={handleCreate}>
          <input
            type="text"
            aria-label="New category name"
            placeholder="New category"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button type="submit" disabled={!newName.trim()}>Create</button>
        </form>

        {hasCustomChanges && (
          <button type="button" className="text-btn reset-btn" onClick={resetToDefaults}>
            Remove my changes
          </button>
        )}
      </div>
    </aside>
  );
};

export default CategorySidebar;
