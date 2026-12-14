import { useState, type FormEvent } from 'react';
import type { JiraIssue } from './JiraTaskForms.store.ts';

type JiraCommentsProps = {
  comments: JiraIssue['comments'];
  busy: boolean;
  /** Resolves true once added; the typed text is then cleared. */
  onAdd: (text: string) => Promise<boolean | undefined>;
};

// The task's comments in Jira, and a new one.
export default function JiraComments({ comments, busy, onAdd }: JiraCommentsProps) {
  const [comment, setComment] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (await onAdd(comment)) setComment('');
  };

  return (
    <>
      <h3>💬 תגובות</h3>
      {comments.length === 0 && <p className="muted">אין תגובות.</p>}
      <ul className="plain">
        {comments.map((c) => (
          <li key={c.id}>
            <small className="muted">
              {c.author} · {c.date}
            </small>
            <div style={{ whiteSpace: 'pre-line' }}>{c.text}</div>
          </li>
        ))}
      </ul>
      <form className="connform" onSubmit={handleSubmit}>
        <label>
          תגובה חדשה
          <textarea
            required
            dir="auto"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </label>
        <div className="orgfilter">
          <button type="submit" disabled={busy || !comment.trim()}>
            הוסף תגובה
          </button>
        </div>
      </form>
    </>
  );
}
