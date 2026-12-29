// src/components/JobCard.jsx

import { describeDeadline, describePublished, displayValue, formatLocation, splitTitle } from '../jobDisplay';
import { formatSiteName } from '../labels';
import Icon from './Icon';

const JobCard = ({ job, showSources }) => {
  const company = displayValue(job.company);
  const { title, isTender } = splitTitle(job.title, company);
  const location = formatLocation(job.location);
  const published = describePublished(job.published_date);
  const deadline = describeDeadline(job.deadline_date);

  return (
    <article className="job-card">
      <div className="job-card-header">
        <h4 className="job-title">
          <a href={job.link} target="_blank" rel="noopener noreferrer">{title}</a>
        </h4>
        {isTender && <span className="job-tag">Tender</span>}
        {job.is_new && <span className="job-tag new">New</span>}
        <Icon name="open" className="job-open" />
      </div>

      {company && <p className="job-company">{company}</p>}

      <ul className="job-meta">
        {location && <li><Icon name="location" />{location}</li>}
        {published && <li><Icon name="calendar" />{published}</li>}
        {deadline && (
          <li className={`deadline ${deadline.status}`}><Icon name="clock" />{deadline.text}</li>
        )}
        {showSources && job.site && (
          <li className="job-source"><Icon name="source" />{formatSiteName(job.site)}</li>
        )}
      </ul>
    </article>
  );
};

export default JobCard;
