import SelectField from '@/components/ui/SelectField.tsx';

type KindSelectProps<Id extends string> = {
  kinds: { id: Id; label: string; saved: boolean }[];
  /** The kind on screen. */
  shown: Id;
  /** The kind in use, if any. */
  active: Id | undefined;
  /** A switch to another kind is running. */
  busy: boolean;
  /** Why the last switch failed, or ''. */
  error: string;
  onChoose: (id: Id) => void;
};

// Choosing between the kinds of connection to one source. The saved ones are marked, and switching to them is immediate.
export default function KindSelect<Id extends string>({
  kinds,
  shown,
  active,
  busy,
  error,
  onChoose,
}: KindSelectProps<Id>) {
  const inUse = kinds.find((kind) => kind.id === active);
  return (
    <>
      <div className="connform">
        <SelectField
          label="סוג החיבור"
          options={kinds.map(({ id, label, saved }) => [id, saved ? `${label} ✓` : label])}
          value={shown}
          disabled={busy}
          onChange={(e) => onChoose(e.target.value as Id)}
        />
      </div>
      {busy && <p className="muted small">עובר לחיבור הזה ומסנכרן…</p>}
      {error && <p className="err small">{error}</p>}
      {inUse && inUse.id !== shown && !busy && (
        <p className="muted small">בשימוש עכשיו: {inUse.label}. זה יתחלף רק אחרי שתתחברו כאן.</p>
      )}
    </>
  );
}
