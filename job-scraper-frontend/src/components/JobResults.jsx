// src/components/JobResults.jsx

import { formatSiteName } from '../labels';
import Icon from './Icon';
import JobList from './JobList';
import JobViews from './JobViews';
import SkeletonLoader from './SkeletonLoader';

const localDateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const LocalTime = ({ timestamp }) => (
  <time dateTime={timestamp}>{localDateTime.format(new Date(timestamp))}</time>
);

const countCompanies = (jobs) =>
  new Set(jobs.map((job) => job.company).filter((name) => name?.trim() && !/^(n\/a|unknown)$/i.test(name))).size;

const plural = (count, one, many) => `${count.toLocaleString()} ${count === 1 ? one : many}`;

const SiteNotices = ({ sites }) => {
  const affected = sites.filter((source) => source.stale || (source.error && !source.last_updated));
  if (affected.length === 0) return null;

  return (
    <div className="banner warning" role="status">
      <Icon name="warning" />
      <ul>
        {affected.map((source) => (
          <li key={source.site}>
            <strong>{formatSiteName(source.site)}</strong>
            {source.last_updated ? (
              <> could not refresh. Showing jobs saved <LocalTime timestamp={source.last_updated} />.</>
            ) : (
              <> has no saved jobs. {source.error}</>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

const JobResults = ({
  data,
  error,
  isLoading,
  onRetry,
  jobs,
  viewCounts,
  view,
  onViewChange,
  site,
  onSiteChange,
  search,
  onSearchChange,
}) => {
  const companyCount = countCompanies(jobs);
  const sites = data?.sites.filter((source) => site === 'all' || source.site === site) ?? [];
  const scanned = sites.reduce((total, source) => total + source.total_jobs, 0);

  // The first step out of an empty list
  const nextStep = [
    view !== 'all' && viewCounts.all > 0 && { label: 'Show all matches', action: () => onViewChange('all') },
    site !== 'all' && { label: 'Look on all sites', action: () => onSiteChange('all') },
    search && { label: 'Clear search', action: () => onSearchChange('') },
  ].find(Boolean);

  return (
    <main className="results" aria-busy={isLoading}>
      {error && (
        <div className="banner error" role="alert">
          <Icon name="warning" />
          <p>{error}</p>
          <button type="button" className="text-btn" onClick={onRetry}>Try again</button>
        </div>
      )}

      {!data && !error && <SkeletonLoader />}

      {data && (
        <>
          <SiteNotices sites={sites} />
          <JobViews counts={viewCounts} view={view} onViewChange={onViewChange} />

          <div className="results-head">
            <h2 aria-live="polite">
              {plural(jobs.length, 'job', 'jobs')}
              {search && <> for “{search}”</>}
              {jobs.length > 0 && <span> from {plural(companyCount, 'company', 'companies')}</span>}
            </h2>
            <p>
              {scanned.toLocaleString()} scanned.{' '}
              {isLoading ? 'Updating…' : <>Updated <LocalTime timestamp={data.last_updated} /></>}
            </p>
          </div>

          {jobs.length > 0 ? (
            <JobList jobs={jobs} showSource={site === 'all'} />
          ) : (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="search" /></span>
              <h3>No jobs here</h3>
              <p>{search ? 'Try a shorter or different word.' : 'Try ticking more categories.'}</p>
              {nextStep && (
                <button type="button" className="text-btn" onClick={nextStep.action}>{nextStep.label}</button>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
};

export default JobResults;
