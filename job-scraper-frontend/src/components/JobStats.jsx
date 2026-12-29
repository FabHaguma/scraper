// src/components/JobStats.jsx

import Icon from './Icon';

const JobStats = ({ jobData }) => {
  const stats = [
    { icon: 'briefcase', label: 'Scanned', value: jobData.total_jobs },
    { icon: 'company', label: 'Companies', value: jobData.unique_companies },
    { icon: 'matches', label: 'Matches', value: jobData.jobs.length },
  ];

  return (
    <div className="stats-grid">
      {stats.map(({ icon, label, value }) => (
        <div key={label} className={`stat-card ${icon}`}>
          <span className="stat-icon"><Icon name={icon} /></span>
          <div>
            <div className="stat-number">{value.toLocaleString()}</div>
            <div className="stat-label">{label}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default JobStats;
