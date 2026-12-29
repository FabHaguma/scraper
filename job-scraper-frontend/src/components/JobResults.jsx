// src/components/JobResults.jsx

import { memo } from 'react';
import { formatSiteName } from '../labels';
import Icon from './Icon';
import JobStats from './JobStats';
import JobList from './JobList';
import SkeletonLoader from './SkeletonLoader';

const localDateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const LocalTime = ({ timestamp }) => (
  <time dateTime={timestamp}>{localDateTime.format(new Date(timestamp))}</time>
);

const JobResults = memo(function JobResults({ jobData, isLoading, error }) {
  const affectedSites = (jobData?.sites ?? []).filter(
    (source) => source.stale || (source.error && !source.last_updated)
  );
  const count = jobData?.jobs.length ?? 0;

  return (
    <div className="results-container">
      <div className="sr-only" role="status">
        {isLoading && 'Searching for jobs. The first search can take up to 50 seconds.'}
        {!isLoading && jobData && (count === 0 ? 'No matches found.' : `${count} job${count === 1 ? '' : 's'} found.`)}
      </div>
      {error && (
        <div className="error-banner" role="alert">
          <Icon name="warning" />
          <span>{error}</span>
        </div>
      )}

      {isLoading && !jobData && <SkeletonLoader />}

      {jobData && (
        <div className={isLoading ? 'is-refreshing' : undefined} aria-busy={isLoading}>
          {affectedSites.length > 0 && (
            <div className="error-banner" role="status">
              <Icon name="warning" />
              <ul className="site-notices">
                {affectedSites.map((source) => (
                  <li key={source.site}>
                    <strong>{formatSiteName(source.site)}</strong>
                    {source.stale && source.last_updated ? (
                      <> could not refresh. Showing results saved <LocalTime timestamp={source.last_updated} />.</>
                    ) : (
                      <> has no saved results. {source.error}</>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <JobStats jobData={jobData} />
          <JobList
            key={jobData.searchId}
            jobs={jobData.jobs}
            newCount={jobData.new_jobs}
            showSources={jobData.showSources}
            updated={jobData.last_updated && (
              <p className="results-updated">Updated <LocalTime timestamp={jobData.last_updated} /></p>
            )}
          />
        </div>
      )}
    </div>
  );
});

export default JobResults;
