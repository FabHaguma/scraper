// src/components/Header.jsx

const Header = () => {
  return (
    <header className="header">
      <h1>
        <img src="/logo.svg" alt="" width="52" height="52" />
        Job Scraper
      </h1>
      <p>
        <span>Scan multiple job boards in seconds.</span>{' '}
        <span>Find your next opportunity.</span>
      </p>
    </header>
  );
};

export default Header;
