// src/components/JobList.jsx

import { useState } from 'react';
import JobCard from './JobCard';

const JobList = ({ jobs, newCount, showSources }) => {
  const [newOnly, setNewOnly] = useState(false);
  const visibleJobs = newOnly ? jobs.filter((job) => job.is_new) : jobs;

  if (visibleJobs.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon" aria-hidden="true">🔍</div>
        <h3>No matches found</h3>
        <p>Try a different keyword or source.</p>
      </div>
    );
  }

  return (
    <>
      <div className="job-list-header">
        <h2 className="job-list-title">Results</h2>
        <div className="job-list-controls">
          {newCount > 0 && (
            <button
              type="button"
              className={`site-chip${newOnly ? ' active' : ''}`}
              aria-pressed={newOnly}
              onClick={() => setNewOnly((value) => !value)}
            >
              New only ({newCount})
            </button>
          )}
          <span className="job-list-count" role="status">
            {visibleJobs.length} job{visibleJobs.length !== 1 && 's'}
          </span>
        </div>
      </div>
      <div className="job-list">
        {visibleJobs.map((job) => (
          <JobCard key={`${job.site}:${job.link}`} job={job} showSources={showSources} />
        ))}
      </div>
    </>
  );
};

export default JobList;
