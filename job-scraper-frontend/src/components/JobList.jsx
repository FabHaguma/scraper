// src/components/JobList.jsx

import { useState } from 'react';
import { groupByPublished } from '../jobDisplay';
import Icon from './Icon';
import JobCard from './JobCard';

const JobList = ({ jobs, newCount, showSources, updated }) => {
  const [newOnly, setNewOnly] = useState(false);
  const visibleJobs = newOnly ? jobs.filter((job) => job.is_new) : jobs;

  return (
    <>
      <div className="job-list-header">
        <h2 className="job-list-title" role="status">
          {visibleJobs.length.toLocaleString()} job{visibleJobs.length !== 1 && 's'}
        </h2>
        {updated}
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
      </div>

      {visibleJobs.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><Icon name="search" /></span>
          <h3>No matches found</h3>
          <p>Try a different keyword or source.</p>
        </div>
      ) : (
        groupByPublished(visibleJobs).map((group) => (
          <section key={group.label} className="job-group">
            <h3 className="job-group-title">
              {group.label} <span>{group.jobs.length}</span>
            </h3>
            <div className="job-list">
              {group.jobs.map((job) => (
                <JobCard key={`${job.site}:${job.link}`} job={job} showSources={showSources} />
              ))}
            </div>
          </section>
        ))
      )}
    </>
  );
};

export default JobList;
