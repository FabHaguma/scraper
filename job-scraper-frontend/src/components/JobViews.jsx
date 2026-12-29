// src/components/JobViews.jsx

import Icon from './Icon';

const views = [
  { id: 'all', label: 'Matches', icon: 'briefcase' },
  { id: 'new', label: 'New', icon: 'calendar', hint: 'Added in the last 24 hours' },
  { id: 'closing', label: 'Closing soon', icon: 'clock', hint: 'Closing within 3 days' },
];

const JobViews = ({ counts, view, onViewChange }) => {
  return (
    <div className="job-views" role="group" aria-label="Show">
      {views.map(({ id, label, icon, hint }) => (
        <button
          type="button"
          key={id}
          className={`view-card${view === id ? ' active' : ''}`}
          aria-pressed={view === id}
          disabled={counts[id] === 0 && view !== id && id !== 'all'}
          title={hint}
          onClick={() => onViewChange(id)}
        >
          <span className="view-icon"><Icon name={icon} /></span>
          <span className="view-number">{counts[id].toLocaleString()}</span>
          <span className="view-label">{label}</span>
        </button>
      ))}
    </div>
  );
};

export default JobViews;
