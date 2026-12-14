import { useState } from 'react';
import type { IdeaWizard } from './useIdeaWizard.ts';

// "↺ רעיון חדש", asking first. After the plan was created, what was made stays.
export default function RestartButton({ wizard: { draft, busy, reset } }: { wizard: IdeaWizard }) {
  const [asking, setAsking] = useState(false);
  if (!draft.created && !draft.idea) return null;

  if (!asking) {
    return (
      <span className="orgfilter">
        <button type="button" disabled={Boolean(busy)} onClick={() => setAsking(true)}>
          ↺ רעיון חדש
        </button>
      </span>
    );
  }
  return (
    <span className="orgfilter">
      <span className="small">
        {draft.created
          ? 'להתחיל רעיון חדש? מה שנוצר יישאר במערכת.'
          : 'למחוק את הטיוטה ולהתחיל מחדש?'}
      </span>
      <button type="button" onClick={reset}>
        כן
      </button>
      <button type="button" onClick={() => setAsking(false)}>
        לא
      </button>
    </span>
  );
}
