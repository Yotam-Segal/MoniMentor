import { useState, type FormEvent } from 'react';
import TextAreaField from '@/components/ui/TextAreaField.tsx';
import { api } from '@/lib/api.ts';
import { shortDateTime } from '@/lib/format.ts';
import { useAction } from '@/lib/hooks.ts';
import type { MeetingNote, MeetingPrep } from '@shared/types.ts';
import { MAX_NOTE } from './MeetingPage.store.ts';

type NoteCardProps = {
  /** The meeting's address in the API. */
  url: string;
  note: MeetingNote | null;
  onSaved: (prep: MeetingPrep) => void;
};

// The summary of the meeting, in my words. The briefings of the next meetings read it.
export default function NoteCard({ url, note, onSaved }: NoteCardProps) {
  const saved = note?.text ?? '';
  const [text, setText] = useState(saved);
  const { busy, error, run } = useAction();
  const changed = text.trim() !== saved;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => onSaved(await api<MeetingPrep>('PUT', `${url}/note`, { text })));
  };

  return (
    <form className="card connform" onSubmit={handleSubmit}>
      <h2>סיכום הפגישה</h2>
      <TextAreaField
        label="מה סוכם, מי התחייב למה ועד מתי. הסיכום ישמש להכנה לפגישות הבאות."
        value={text}
        maxLength={MAX_NOTE}
        rows={6}
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="orgfilter">
        <button type="submit" disabled={busy || !changed}>
          {busy ? 'שומר…' : 'שמור סיכום'}
        </button>
        {note && !changed && (
          <small className="muted">נשמר ב-{shortDateTime(note.updatedAt)}</small>
        )}
      </div>
      {error && <p className="err">{error}</p>}
    </form>
  );
}
