// src/components/JobResults.jsx

import { memo } from 'react';
import { formatSiteName } from '../siteNames';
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
        {jobData && (count === 0 ? 'No matches found.' : `${count} job${count === 1 ? '' : 's'} found.`)}
      </div>
      {error && (
        <div className="error-banner" role="alert">
          <span className="error-icon" aria-hidden="true">⚠</span>
          <span>{error}</span>
        </div>
      )}

      {isLoading && <SkeletonLoader />}

      {jobData && !isLoading && (
        <>
          {jobData.last_updated && (
            <p className="results-updated">Last updated <LocalTime timestamp={jobData.last_updated} /></p>
          )}
          {affectedSites.length > 0 && (
            <div className="error-banner" role="status">
              <span className="error-icon" aria-hidden="true">⚠</span>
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
          <JobList jobs={jobData.jobs} newCount={jobData.new_jobs} showSources={jobData.showSources} />
        </>
      )}
    </div>
  );
});

export default JobResults;
