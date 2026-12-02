import { useEffect, useState } from 'react';

// The steps the server reported so far; the last one is still running.
export default function BuildProgress({ steps }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const shown = steps.length ? steps : ['שולח את הבקשה לשרת'];
  return (
    <div className="progresslog">
      <ol role="status" aria-live="polite">
        {shown.map((step, i) => {
          const running = i === shown.length - 1;
          return (
            <li key={i} className={running ? 'running' : ''}>
              <span className={running ? 'spinner' : 'done'}>{running ? '' : '✓'}</span>
              {step}
            </li>
          );
        })}
      </ol>
      <small className="muted">
        {seconds} שניות · {seconds < 30 ? 'בדרך כלל זה לוקח כמה שניות' : 'לוקח יותר מהרגיל, אבל הבקשה עדיין רצה'}
      </small>
    </div>
  );
}
