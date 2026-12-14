import type { OrgNode } from '@shared/types.ts';

type TeamPickerProps = { teams: OrgNode[]; value: string; onChange: (teamId: string) => void };

// Shows the whole org, or one manager's team ('' = the whole org).
export default function TeamPicker({ teams, value, onChange }: TeamPickerProps) {
  return (
    <div className="orgfilter">
      <select id="team" aria-label="תצוגה" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">כל הארגון</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.teamName || `הצוות של ${t.fullName}`} ({t.reports.length})
          </option>
        ))}
      </select>
    </div>
  );
}
