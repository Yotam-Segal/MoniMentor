import { useState } from 'react';
import { useInterval } from '@/lib/hooks.ts';
import Soldier from './Soldier.tsx';

// Spinner with a rotating status line, so the wait (LLM call) doesn't look frozen.
export default function Loader({ steps, as = 'mentor' }) {
  const [i, setI] = useState(0);
  // Stops on the last line: it stays until the answer arrives.
  useInterval(() => setI((n) => n + 1), i < steps.length - 1 ? 2500 : null);
  return (
    <div className="loader" role="status" aria-live="polite">
      <Soldier as={as} size={64} mood="thinking" />
      <span className="spinner" />
      <span>{steps[i]}</span>
    </div>
  );
}
