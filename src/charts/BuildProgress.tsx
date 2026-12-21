import Icon from '@/components/ui/Icon.tsx';
import { useState } from 'react';
import { useInterval } from '@/lib/hooks.ts';

// The steps the server reported so far; the last one is still running.
export default function BuildProgress({ steps }) {
  const [seconds, setSeconds] = useState(0);
  useInterval(() => setSeconds((n) => n + 1), 1000);
  const shown = steps.length ? steps : ['שולח את הבקשה לשרת'];
  return (
    <div className="progresslog">
      <ol role="status" aria-live="polite">
        {shown.map((step, i) => {
          const running = i === shown.length - 1;
          return (
            <li key={i} className={running ? 'running' : ''}>
              <span className={running ? 'spinner' : 'done'}>
                {!running && <Icon name="check" />}
              </span>
              {step}
            </li>
          );
        })}
      </ol>
      <small className="muted">
        {seconds} שניות ·{' '}
        {seconds < 30 ? 'בדרך כלל זה לוקח כמה שניות' : 'לוקח יותר מהרגיל, אבל הבקשה עדיין רצה'}
      </small>
    </div>
  );
}
