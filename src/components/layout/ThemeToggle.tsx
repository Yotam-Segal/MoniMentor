import { useState } from 'react';

const KEY = 'mm.theme'; // also read by index.html before the first paint

const ICONS = {
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
};

// Switches between night mode (the default) and day mode. The button names the mode it leads to.
export default function ThemeToggle() {
  const [light, setLight] = useState(() => document.documentElement.dataset.theme === 'light');

  const toggle = () => {
    const theme = light ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* the choice just won't be remembered */
    }
    setLight(!light);
  };
  const label = light ? 'מצב לילה' : 'מצב יום';

  return (
    <button
      type="button"
      className="navbtn themetoggle"
      onClick={toggle}
      title={`מעבר ל${label}`}
      aria-label={`מעבר ל${label}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="21"
        height="21"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={light ? ICONS.moon : ICONS.sun} />
      </svg>
      <span className="label">{label}</span>
    </button>
  );
}
