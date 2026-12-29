// src/components/JobList.jsx

import { memo } from 'react';
import { groupByPublished } from '../jobDisplay';
import JobCard from './JobCard';

const JobList = memo(function JobList({ jobs, showSource }) {
  return groupByPublished(jobs).map((group) => (
    <section key={group.label} className="job-group">
      <h3 className="job-group-title">
        {group.label} <span>{group.jobs.length}</span>
      </h3>
      <div className="job-list">
        {group.jobs.map((job) => (
          <JobCard key={`${job.site}:${job.link}`} job={job} showSource={showSource} />
        ))}
      </div>
    </section>
  ));
});

export default JobList;
