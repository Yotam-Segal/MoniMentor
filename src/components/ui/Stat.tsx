import type { ReactNode } from 'react';

// One big number with its label, in the row of numbers at the top of a page (inside `.stats`).
export default function Stat({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
