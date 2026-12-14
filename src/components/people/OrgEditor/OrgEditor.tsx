import { useState } from 'react';
import { api, type HttpMethod } from '@/lib/api.ts';
import type { OrgNode, PublicPerson } from '@shared/types.ts';
import { flatten, personOption } from './OrgEditor.utils.tsx';
import TeamName from './TeamName.tsx';
import NewTeam from './NewTeam.tsx';

/** The org after a change, and who is left outside it. */
export type OrgState = { tree: OrgNode; pool: PublicPerson[] };

type OrgEditorProps = {
  tree: OrgNode;
  /** People not in the org yet (the general list). */
  pool: PublicPerson[];
  selectedId: string;
  onSelect: (id: string) => void;
  onChange: (state: OrgState) => void;
};

// Edit panel shown under the toolbar while the org page is in edit mode.
export default function OrgEditor({ tree, pool, selectedId, onSelect, onChange }: OrgEditorProps) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const people = flatten(tree);
  const selected = people.find((p) => p.id === selectedId);
  const isRoot = selected?.id === tree.id;

  async function call(method: HttpMethod, url: string, body?: unknown) {
    setBusy(true);
    setError('');
    try {
      onChange(await api<OrgState>(method, url, body));
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function handleRemove() {
    const extra = selected.reports.length
      ? `\n${selected.reports.length} הכפופים הישירים יעברו למנהל שמעל.`
      : '';
    if (!window.confirm(`להסיר את ${selected.fullName} מהמבנה הארגוני?${extra}`)) return;
    call('DELETE', `/api/org/people/${selected.id}`).then((ok) => ok && onSelect(''));
  }

  const below = new Set(selected ? flatten(selected).map((p) => p.id) : []);
  // A new manager can be anyone but the person, those under them, and their manager now.
  const managers = selected
    ? people.filter((p) => !below.has(p.id) && !p.reports.some((r) => r.id === selected.id))
    : [];

  return (
    <div className="orgedit">
      {error && <p className="err">⚠️ {error}</p>}

      <div className="card">
        <h2>עריכת אדם</h2>
        <div className="field">
          <label htmlFor="who">אדם בארגון (או לחיצה עליו בעץ)</label>
          <select id="who" value={selected?.id ?? ''} onChange={(e) => onSelect(e.target.value)}>
            <option value="">בחר…</option>
            {people.map(personOption)}
          </select>
        </div>

        {selected && (
          <>
            <div className="field">
              <label htmlFor="add">הוסף אדם תחת {selected.fullName}</label>
              <select
                id="add"
                value=""
                disabled={busy || !pool.length}
                onChange={(e) =>
                  e.target.value &&
                  call('PUT', `/api/org/people/${e.target.value}`, { managerId: selected.id })
                }
              >
                <option value="">
                  {pool.length ? `בחר מהרשימה הכללית (${pool.length})…` : 'הרשימה הכללית ריקה'}
                </option>
                {pool.map(personOption)}
              </select>
            </div>

            {!isRoot && (
              <>
                <div className="field">
                  <label htmlFor="move">העבר את {selected.fullName} תחת</label>
                  <select
                    id="move"
                    value=""
                    disabled={busy}
                    onChange={(e) =>
                      e.target.value &&
                      call('PUT', `/api/org/people/${selected.id}`, { managerId: e.target.value })
                    }
                  >
                    <option value="">בחר מנהל חדש…</option>
                    {managers.map(personOption)}
                  </select>
                </div>
                {selected.reports.length > 0 && (
                  <TeamName
                    key={selected.id + (selected.teamName ?? '')}
                    person={selected}
                    busy={busy}
                    onSave={(name) => call('PUT', `/api/org/teams/${selected.id}`, { name })}
                  />
                )}
                <button type="button" className="danger" onClick={handleRemove} disabled={busy}>
                  הסר מהארגון
                </button>
              </>
            )}
          </>
        )}
      </div>

      <NewTeam
        people={people}
        pool={pool}
        root={tree}
        busy={busy}
        onCreate={(body) => call('POST', '/api/org/teams', body)}
      />
    </div>
  );
}
