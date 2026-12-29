// src/components/SkeletonLoader.jsx

const SkeletonLoader = () => {
  return (
    <div role="status">
      <span className="sr-only">Loading jobs.</span>
      <div className="job-views" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div key={item} className="skeleton-block"><div className="skeleton-line" /></div>
        ))}
      </div>
      <div className="job-list" aria-hidden="true">
        {[62, 48, 70, 55].map((width) => (
          <div key={width} className="skeleton-card">
            <div className="skeleton-line title" style={{ width: `${width}%` }} />
            <div className="skeleton-line" style={{ width: '26%' }} />
            <div className="skeleton-line" style={{ width: '44%' }} />
          </div>
        ))}
      </div>
      <p className="skeleton-text">Still loading. The very first load can take up to 50 seconds.</p>
    </div>
  );
};

export default SkeletonLoader;
