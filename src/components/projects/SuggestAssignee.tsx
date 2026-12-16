import { useState } from 'react';
import { api } from '@/lib/api.ts';
import Soldier from '@/components/ui/Soldier.tsx';
import { readHoursPerPoint } from '@/lib/hoursPerPoint.ts';
import { shortDate } from '@/lib/format.ts';

const h = (n) => `${n} ש׳`;

// Asks the model who fits the task being written. The caller remounts it when the task changes in a way
// that makes an earlier answer wrong.
export default function SuggestAssignee({ task, onPick }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(true); // picking folds the list away; it can be reopened without asking again

  async function ask() {
    setBusy(true);
    setError('');
    try {
      setResult(
        await api('POST', '/api/mock/suggest-assignee', {
          ...task,
          hoursPerPoint: readHoursPerPoint(),
        })
      );
      setOpen(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="suggest">
      <div className="orgfilter">
        <Soldier as="assignee" size={44} mood={busy ? 'thinking' : result ? 'idea' : undefined} />
        <button
          type="button"
          disabled={busy || !task.title.trim() || task.points === ''}
          onClick={ask}
        >
          ✨ {result ? 'הצע שוב' : 'הצע לי אחראי'}
        </button>
        {result && !busy && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? '▴ הסתר הצעות' : `▾ הצג הצעות (${result.suggestions.length})`}
          </button>
        )}
        {!task.title.trim() && <span className="muted small">כתבו כותרת כדי לקבל הצעה</span>}
      </div>
      {busy && (
        <div className="progresslog" role="status">
          <ol>
            <li className="running">
              <span className="spinner" />
              המודל משווה תפקידים וזמן פנוי…
            </li>
          </ol>
        </div>
      )}
      {error && <p className="err">⚠️ {error}</p>}
      {result && !busy && open && (
        <>
          <small className="muted">
            המשימה דורשת כ-{h(result.needed)}. הזמן הפנוי מחושב מ-{shortDate(result.from)} עד{' '}
            {shortDate(result.until)}.
          </small>
          {result.suggestions.map((s, i) => {
            const fits =
              s.availableHours >= result.needed &&
              (s.freeUntilDue === null || s.freeUntilDue >= result.needed);
            return (
              <div key={s.id} className={`suggestion ${task.assignee === s.id ? 'picked' : ''}`}>
                <div className="suggesthead">
                  <span>
                    <b>{s.fullName}</b>{' '}
                    <small className="muted">
                      · {s.role}
                      {i === 0 ? ' · ההמלצה' : ''}
                    </small>
                  </span>
                  <span className={`health ${fits ? 'on_track' : 'at_risk'}`}>
                    {fits ? 'יש זמן' : 'אין מספיק זמן'}
                  </span>
                </div>
                <p>{s.reason}</p>
                <small className="muted">
                  פנוי ביומן {h(s.free)} · משימות פתוחות {h(s.loadHours)} · נשאר{' '}
                  {h(s.availableHours)}
                  {s.freeUntilDue !== null && ` · פנוי ביומן עד היעד ${h(s.freeUntilDue)}`}
                </small>
                <div className="orgfilter">
                  <button
                    type="button"
                    onClick={() => {
                      onPick(s.id);
                      setOpen(false);
                    }}
                  >
                    {task.assignee === s.id ? '✓ נבחר' : 'בחר'}
                  </button>
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
