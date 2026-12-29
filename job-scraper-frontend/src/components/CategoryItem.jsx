// src/components/CategoryItem.jsx

import { useId, useState } from 'react';
import Icon from './Icon';

const CategoryItem = ({ category, count, isPaused, isExpanded, onExpand, onToggle, onAdd, onRemove, onDelete }) => {
  const { label, icon, tone, isActive, isCustom, defaultKeywords, customKeywords } = category;
  const [text, setText] = useState('');
  const keywordsId = useId();

  const handleAdd = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAdd(text);
    setText('');
  };

  return (
    <li className={`category tone-${tone}${isActive && !isPaused ? ' active' : ''}`}>
      <div className="category-row">
        <label>
          <input type="checkbox" checked={isActive} disabled={isPaused} onChange={onToggle} />
          <Icon name={icon} />
          <span className="category-name">{label}</span>
          {count !== null && <span className="category-count">{count}</span>}
        </label>
        <button
          type="button"
          className="category-expand"
          aria-expanded={isExpanded}
          aria-controls={keywordsId}
          aria-label={`${label} keywords`}
          onClick={onExpand}
        >
          <Icon name="chevron" className={isExpanded ? 'open' : ''} />
        </button>
      </div>

      {isExpanded && (
        <div className="category-keywords" id={keywordsId}>
          <ul className="keyword-chips">
            {defaultKeywords.map((keyword) => <li key={keyword}>{keyword}</li>)}
            {customKeywords.map((keyword) => (
              <li key={keyword} className="custom">
                {keyword}
                <button type="button" aria-label={`Remove ${keyword}`} onClick={() => onRemove(keyword)}>
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
          <form className="add-row" onSubmit={handleAdd}>
            <input
              type="text"
              aria-label={`Add a keyword to ${label}`}
              placeholder="Add a keyword"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" disabled={!text.trim()}>Add</button>
          </form>
          {isCustom && (
            <button type="button" className="text-btn reset-btn" onClick={onDelete}>
              Delete this category
            </button>
          )}
        </div>
      )}
    </li>
  );
};

export default CategoryItem;
