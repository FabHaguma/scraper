// src/components/SkeletonLoader.jsx

const SkeletonLoader = () => {
  return (
    <div className="skeleton-container" aria-hidden="true">
      <div className="skeleton-stats">
        <div className="skeleton-block"><div className="skeleton-line" /></div>
        <div className="skeleton-block"><div className="skeleton-line" /></div>
        <div className="skeleton-block"><div className="skeleton-line" /></div>
      </div>
      {[62, 48, 70, 55].map((width) => (
        <div key={width} className="skeleton-card">
          <div className="skeleton-line title" style={{ width: `${width}%` }} />
          <div className="skeleton-line" style={{ width: '26%' }} />
          <div className="skeleton-line" style={{ width: '44%' }} />
        </div>
      ))}
      <p className="skeleton-text">Still loading. The first search can take up to 50 seconds.</p>
    </div>
  );
};

export default SkeletonLoader;
