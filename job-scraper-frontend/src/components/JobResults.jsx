// src/components/JobResults.jsx

import JobStats from './JobStats';
import JobList from './JobList';
import SkeletonLoader from './SkeletonLoader';

const JobResults = ({ jobData, isLoading, error }) => {
  return (
    <div className="results-container">
      {error && (
        <div className="error-banner">
          <span className="error-icon">⚠</span>
          <span>{error}</span>
        </div>
      )}

      {isLoading && <SkeletonLoader />}

      {jobData && !isLoading && (
        <>
          {jobData.stale && (
            <div className="error-banner" role="status">
              <span className="error-icon" aria-hidden="true">⚠</span>
              <span>The site could not be reached. Showing saved results from {new Date(jobData.last_updated).toLocaleString()}.</span>
            </div>
          )}
          <JobStats jobData={jobData} />
          <JobList jobs={jobData.jobs} />
        </>
      )}
    </div>
  );
};

export default JobResults;
