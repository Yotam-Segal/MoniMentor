import { useState, type FormEvent } from 'react';
import type { OrgNode } from '@shared/types.ts';

type TeamNameProps = { person: OrgNode; busy: boolean; onSave: (name: string) => void };

// The name of the team a manager leads; empty means "הצוות של <name>".
export default function TeamName({ person, busy, onSave }: TeamNameProps) {
  const [name, setName] = useState(person.teamName ?? '');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(name);
  };

  return (
    <form className="field" onSubmit={handleSubmit}>
      <label htmlFor="tname">שם הצוות</label>
      <span className="inline">
        <input
          id="tname"
          value={name}
          maxLength={60}
          placeholder={`הצוות של ${person.fullName}`}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" disabled={busy}>
          שמור
        </button>
      </span>
    </form>
  );
}
