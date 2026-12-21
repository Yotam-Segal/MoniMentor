import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { CSSProperties } from 'react';
import type { Health } from '@shared/types.ts';
import styles from './ProjectHealth.module.css';

type ProgressBarProps = { value: number; expected?: number | null; health: Health };

// How much of a sprint is done, in the colour of its health, with a mark where it should be by now.
export default function ProgressBar({ value, expected, health }: ProgressBarProps) {
  const bar = { '--value': `${value}%`, '--expected': `${expected}%` } as CSSProperties;
  return (
    <DrawOnView
      className={styles.progress}
      style={bar}
      title={`התקדמות ${value}% (צפוי ${expected}%)`}
    >
      <span className={`${styles.done} ${styles[health]}`} />
      {expected != null && <i className={styles.expected} />}
    </DrawOnView>
  );
}
