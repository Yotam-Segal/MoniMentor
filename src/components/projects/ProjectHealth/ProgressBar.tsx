import type { CSSProperties } from 'react';
import styles from './ProjectHealth.module.css';

type ProgressBarProps = { value: number; expected?: number | null };

// How much of a sprint is done, with a mark where it should be by now.
export default function ProgressBar({ value, expected }: ProgressBarProps) {
  const bar = { '--value': `${value}%`, '--expected': `${expected}%` } as CSSProperties;
  return (
    <div className={styles.progress} style={bar} title={`התקדמות ${value}% (צפוי ${expected}%)`}>
      <span className={styles.done} />
      {expected != null && <i className={styles.expected} />}
    </div>
  );
}
