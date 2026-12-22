import type { ReactNode } from 'react';

type StatProps = {
  label: ReactNode;
  value: ReactNode;
  /** What the number is about, as a colour. A zero stays plain: there is nothing to notice. */
  tone?: 'blue' | 'violet' | 'cyan' | 'good' | 'warn' | 'danger';
};

// One big number with its label, in the row of numbers at the top of a page (inside `.stats`).
export default function Stat({ label, value, tone }: StatProps) {
  return (
    <div className="stat">
      <b className={tone && value !== 0 ? `tone-${tone}` : undefined}>{value}</b>
      <span>{label}</span>
    </div>
  );
}
