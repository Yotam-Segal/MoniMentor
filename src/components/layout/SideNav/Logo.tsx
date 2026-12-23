// The logo: the letter Bet, holding a star in the accent colour. It is a real letter, so it always matches the
// rest of the name. The same letter on a blue square, for the browser's tab, is public/favicon.svg.
export default function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      ב
      <svg viewBox="0 0 24 24">
        <path
          d="M12 0C13.4 8 16 10.6 24 12C16 13.4 13.4 16 12 24C10.6 16 8 13.4 0 12C8 10.6 10.6 8 12 0Z"
          fill="var(--accent)"
        />
      </svg>
    </span>
  );
}
