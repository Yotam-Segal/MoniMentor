import { useState, type FormEvent } from 'react';
import { useAction } from '@/lib/hooks.ts';
import type { ChangeResult } from '@shared/types.ts';
import { api, type HttpMethod } from '@/lib/api.ts';
import JiraFields from './JiraFields.tsx';
import JiraComments from './JiraComments.tsx';
import { useWritable } from './useWritable.ts';
import { EDITABLE, type JiraIssue, type JiraValues } from './JiraTaskForms.store.ts';

type ManageTaskProps = { taskKey: string; onDone: () => void };

const valuesOf = (d: JiraIssue) =>
  Object.fromEntries(EDITABLE.map((k) => [k, String(d[k] ?? '')])) as JiraValues;

// "✏️ ניהול המשימה ב-Jira": move its status, edit its fields, and comment.
export default function ManageTask({ taskKey, onDone }: ManageTaskProps) {
  const writable = useWritable();
  const { busy, error, run } = useAction();
  const [data, setData] = useState<JiraIssue | null>(null); // as Jira has it now; null while closed
  const [values, setValues] = useState<JiraValues | null>(null);
  const [note, setNote] = useState('');
  const url = `/api/jira/issues/${taskKey}`;

  if (!writable) return null;

  const load = async () => {
    const d = await api<JiraIssue>('GET', url);
    setData(d);
    setValues(valuesOf(d));
  };
  // After any change: re-read the form and the page around it.
  const change = (method: HttpMethod, path: string, body: unknown, message: string) =>
    run(async () => {
      const result = await api<ChangeResult>(method, url + path, body);
      setNote(result.warning ?? message);
      await load();
      onDone();
    });

  if (!data) {
    return (
      <div className="orgfilter calpick">
        <button type="button" disabled={busy} onClick={() => run(load)}>
          {busy ? 'טוען…' : '✏️ ניהול המשימה ב-Jira'}
        </button>
        {error && <span className="err">⚠️ {error}</span>}
      </div>
    );
  }

  // Only what was changed is sent, so untouched rich text in Jira stays as it is.
  const changed = Object.fromEntries(
    EDITABLE.filter((k) => values[k] !== String(data[k] ?? '')).map((k) => [k, values[k]])
  );
  const dirty = Object.keys(changed).length > 0;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    change('PUT', '', changed, 'השינויים נשמרו');
  };
  const handleComment = (text: string) =>
    run(async () => {
      await api('POST', `${url}/comments`, { text });
      setNote('התגובה נוספה');
      await load();
      return true;
    });

  return (
    <div className="card">
      <div className="progresshead">
        <h2>✏️ ניהול המשימה ב-Jira</h2>
        <span className="orgfilter">
          <button type="button" onClick={() => setData(null)}>
            סגור
          </button>
        </span>
      </div>

      <div className="connform">
        <label>
          סטטוס (עכשיו: {data.status})
          <select
            value=""
            disabled={busy}
            onChange={(e) => change('POST', '/transition', { id: e.target.value }, 'הסטטוס עודכן')}
          >
            <option value="" disabled>
              העבר אל…
            </option>
            {data.transitions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <form className="connform" onSubmit={handleSave}>
        <JiraFields
          values={values}
          set={setValues}
          people={data.people}
          hasPoints={data.hasPoints}
        />
        {'description' in changed && (
          <span className="muted small">
            שמירת התיאור מחליפה עיצוב מיוחד שיש בו ב-Jira בטקסט רגיל.
          </span>
        )}
        <div className="orgfilter">
          <button type="submit" disabled={busy || !dirty}>
            {busy ? 'שומר…' : 'שמור ב-Jira'}
          </button>
        </div>
      </form>

      <JiraComments comments={data.comments} busy={busy} onAdd={handleComment} />

      {note && <p className="muted">{note}</p>}
      {error && <p className="err">⚠️ {error}</p>}
    </div>
  );
}
