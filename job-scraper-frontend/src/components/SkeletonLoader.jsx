// src/components/SkeletonLoader.jsx

const SkeletonLoader = () => {
  return (
    <div className="skeleton-container" aria-hidden="true">
      <div className="skeleton-stats">
        <div className="skeleton-stat" />
        <div className="skeleton-stat" />
        <div className="skeleton-stat" />
      </div>
      <div className="skeleton-card" />
      <div className="skeleton-card" />
      <div className="skeleton-card" />
      <div className="skeleton-card" />
      <p className="skeleton-text">The first search can take up to 50 seconds.</p>
    </div>
  );
};

export default SkeletonLoader;
