// src/components/Header.jsx

import { formatSiteName } from '../labels';
import Icon from './Icon';

const Header = ({ sites, siteCounts, site, onSiteChange, search, onSearchChange }) => {
  return (
    <header className="app-header">
      <div className="wrap">
        <div className="header-top">
          <div className="brand">
            <img src="/logo.svg" alt="" width="48" height="48" />
            <div>
              <h1>Job Scraper</h1>
              <p>Rwandan job boards in one place.</p>
            </div>
          </div>

          <div className="search-box" role="search">
            <Icon name="search" />
            <input
              type="text"
              aria-label="Search all jobs"
              placeholder="Search title, company or place"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && onSearchChange('')}
            />
            {search && (
              <button type="button" aria-label="Clear search" onClick={() => onSearchChange('')}>
                <Icon name="close" />
              </button>
            )}
          </div>
        </div>

        <div className="source-tabs" role="group" aria-label="Job board">
          {['all', ...sites].map((name) => (
            <button
              type="button"
              key={name}
              className={`source-tab${site === name ? ' active' : ''}`}
              aria-pressed={site === name}
              onClick={(e) => {
                onSiteChange(name);
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              }}
            >
              {formatSiteName(name)}
              {siteCounts && <span>{siteCounts[name] ?? 0}</span>}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};

export default Header;
