import { useState, type FormEvent } from 'react';
import type { OrgNode, PublicPerson } from '@shared/types.ts';
import { personOption } from './OrgEditor.utils.tsx';

export type NewTeamBody = { name: string; leadId: string; parentId: string; memberIds: string[] };

type NewTeamProps = {
  people: OrgNode[];
  pool: PublicPerson[];
  root: OrgNode;
  busy: boolean;
  /** Resolves true once created; the form is then emptied. */
  onCreate: (body: NewTeamBody) => Promise<boolean>;
};

// A new team: its name, its lead, who the lead reports to, and its members.
export default function NewTeam({ people, pool, root, busy, onCreate }: NewTeamProps) {
  const [name, setName] = useState('');
  const [leadId, setLeadId] = useState('');
  const [parentId, setParentId] = useState(root.id);
  const [memberIds, setMemberIds] = useState<string[]>([]);

  // Lead and members can come from the general list or from the existing org (which moves them).
  const everyone = [...pool, ...people.filter((p) => p.id !== root.id)];
  const toggle = (id: string) =>
    setMemberIds((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  // The lead is not one of the members.
  const handleLead = (id: string) => {
    setLeadId(id);
    setMemberIds((m) => m.filter((x) => x !== id));
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (await onCreate({ name, leadId, parentId, memberIds })) {
      setName('');
      setLeadId('');
      setMemberIds([]);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>צוות חדש</h2>
      <div className="field">
        <label htmlFor="nt-name">שם הצוות</label>
        <input
          id="nt-name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          placeholder="לדוגמה: צוות אבטחה"
        />
      </div>
      <div className="field">
        <label htmlFor="nt-lead">ראש הצוות</label>
        <select id="nt-lead" value={leadId} onChange={(e) => handleLead(e.target.value)}>
          <option value="">בחר…</option>
          {everyone.map(personOption)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="nt-parent">ראש הצוות כפוף ל</label>
        <select id="nt-parent" value={parentId} onChange={(e) => setParentId(e.target.value)}>
          {people.filter((p) => p.id !== leadId).map(personOption)}
        </select>
      </div>
      <fieldset className="field">
        <legend>חברי הצוות ({memberIds.length})</legend>
        <div className="checks">
          {everyone
            .filter((p) => p.id !== leadId)
            .map((p) => (
              <label key={p.id}>
                <input
                  type="checkbox"
                  checked={memberIds.includes(p.id)}
                  onChange={() => toggle(p.id)}
                />
                <span>
                  {p.fullName}{' '}
                  <small className="muted">
                    {p.role}
                    {pool.includes(p) ? '' : ' · כבר בארגון'}
                  </small>
                </span>
              </label>
            ))}
        </div>
      </fieldset>
      <button
        type="submit"
        className="primary"
        disabled={busy || !name.trim() || !leadId || !memberIds.length}
      >
        צור צוות
      </button>
    </form>
  );
}
