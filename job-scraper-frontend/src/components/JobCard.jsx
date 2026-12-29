// src/components/JobCard.jsx

import { formatSiteName } from '../siteNames';

const displayValue = (value) => {
  const text = value?.trim();
  return text && text.toUpperCase() !== 'N/A' ? text : null;
};

const JobCard = ({ job, showSources }) => {
  const company = displayValue(job.company);
  const location = displayValue(job.location);
  const published = displayValue(job.published_date);
  const deadline = displayValue(job.deadline_date);
  const source = showSources && job.site && formatSiteName(job.site);

  return (
    <div className="job-card">
      <div className="job-card-header">
        <h3 className="job-title">
          <a href={job.link} target="_blank" rel="noopener noreferrer">
            {job.title}
          </a>
        </h3>
        {company && <span className="job-company"><span aria-hidden="true">🏢</span>{company}</span>}
      </div>

      {(job.is_new || source || location || published || deadline) && (
        <div className="job-meta">
          {job.is_new && <span className="job-new">New</span>}
          {source && <span className="job-meta-item">{source}</span>}
          {location && (
            <span className="job-meta-item">
              <span className="meta-icon" aria-hidden="true">📍</span>
              <span>{location}</span>
            </span>
          )}
          {published && (
            <span className="job-meta-item">
              <span className="meta-icon" aria-hidden="true">📅</span>
              <span><span className="sr-only">Published </span>{published}</span>
            </span>
          )}
          {deadline && (
            <span className="job-meta-item deadline">
              <span className="meta-icon" aria-hidden="true">⏰</span>
              <span><span className="sr-only">Deadline </span>{deadline}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default JobCard;
