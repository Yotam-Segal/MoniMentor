import type { TeamOption } from '@shared/types.ts';

type TeamSelectProps = {
  id: string;
  teams: TeamOption[];
  value: string;
  disabled?: boolean;
  onChange: (teamId: string) => void;
};

// "צוות:" and the teams to write a document for.
export default function TeamSelect({ id, teams, value, disabled, onChange }: TeamSelectProps) {
  return (
    <>
      <label htmlFor={id}>צוות:</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} ({t.size})
          </option>
        ))}
      </select>
    </>
  );
}
