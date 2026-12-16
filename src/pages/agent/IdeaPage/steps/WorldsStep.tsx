import Card from '@/components/ui/Card.tsx';
import type { IdeaWizard } from '../useIdeaWizard.ts';

// Step 3: existing content worlds to use, and a new one for the idea.
export default function WorldsStep({ wizard }: { wizard: IdeaWizard }) {
  const { draft, set, field, options } = wizard;
  const { newWorld } = draft;

  const toggleWorld = (id: string, on: boolean) =>
    set((d) => ({ worldIds: on ? [...d.worldIds, id] : d.worldIds.filter((x) => x !== id) }));

  return (
    <>
      <Card className="addmeeting" title="🌍 עולמות תוכן קיימים">
        {options.worlds.length === 0 && (
          <p className="muted">עוד אין עולמות תוכן. אפשר לפתוח חדש כאן למטה.</p>
        )}
        {options.worlds.length > 0 && (
          <fieldset className="invitees">
            <legend>סמנו את העולמות הרלוונטיים</legend>
            {options.worlds.map((w) => (
              <label key={w.id}>
                <input
                  type="checkbox"
                  checked={draft.worldIds.includes(w.id)}
                  onChange={(e) => toggleWorld(w.id, e.target.checked)}
                />
                {w.name}
                {draft.suggestedWorlds.includes(w.id) && <small className="muted">✨ מומלץ</small>}
              </label>
            ))}
          </fieldset>
        )}
      </Card>
      <div className="card connform addmeeting worldform">
        <label className="check">
          <input
            type="checkbox"
            checked={newWorld.on}
            onChange={(e) => set((d) => ({ newWorld: { ...d.newWorld, on: e.target.checked } }))}
          />
          לפתוח עולם תוכן חדש לרעיון
        </label>
        {newWorld.on && (
          <>
            <label>
              שם העולם
              <input dir="auto" maxLength={80} {...field('newWorld', 'name')} />
            </label>
            <label>
              הידע ההתחלתי
              <textarea
                dir="auto"
                rows={8}
                maxLength={20000}
                {...field('newWorld', 'description')}
              />
            </label>
            <p className="muted small">
              בדקו שהתוכן נכון: הסוכנים יסתמכו עליו. אחרי היצירה אפשר להוסיף לעולם קבצים.
            </p>
          </>
        )}
      </div>
    </>
  );
}
