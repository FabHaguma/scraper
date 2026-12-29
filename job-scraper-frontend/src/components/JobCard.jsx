// src/components/JobCard.jsx

import { memo } from 'react';
import { describePublished, displayValue, formatLocation, splitTitle } from '../jobDisplay';
import { formatSiteName } from '../labels';
import Icon from './Icon';

const JobCard = memo(function JobCard({ job, showSource }) {
  const company = displayValue(job.company);
  const { title, isTender } = splitTitle(job.title, company);
  const location = formatLocation(job.location);
  const published = describePublished(job.published_date);
  // Prefer a category the visitor ticked
  const category = job.categories.find(({ isActive }) => isActive) ?? job.categories[0];
  const categoryLabels = job.categories.map(({ label }) => label).join(', ');

  return (
    <article className={`job-card tone-${category?.tone ?? 'slate'}`}>
      <span className="job-icon" title={categoryLabels || undefined}>
        <Icon name={category?.icon ?? 'briefcase'} />
      </span>
      <div className="job-body">
        <h4 className="job-title">
          <a href={job.link} target="_blank" rel="noopener noreferrer">{title}</a>
          {isTender && <span className="job-tag">Tender</span>}
          {job.is_new && <span className="job-tag new">New</span>}
        </h4>
        {company && <p className="job-company">{company}</p>}
        <ul className="job-meta">
          {location && <li><Icon name="location" />{location}</li>}
          {published && <li><Icon name="calendar" />{published}</li>}
          {job.deadline && (
            <li className={job.deadline.status}><Icon name="clock" />{job.deadline.text}</li>
          )}
          {showSource && <li className="job-source"><Icon name="source" />{formatSiteName(job.site)}</li>}
        </ul>
      </div>
      <Icon name="open" className="job-open" />
    </article>
  );
});

export default JobCard;
