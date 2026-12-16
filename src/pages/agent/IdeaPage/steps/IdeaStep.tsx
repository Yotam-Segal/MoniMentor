import type { IdeaWizard } from '../useIdeaWizard.ts';

// Step 1: the idea in the user's words.
export default function IdeaStep({ wizard: { draft, set } }: { wizard: IdeaWizard }) {
  return (
    <div className="card connform addmeeting worldform">
      <label>
        הרעיון שלי
        <textarea
          dir="auto"
          rows={7}
          maxLength={4000}
          autoFocus
          value={draft.idea}
          onChange={(e) => set({ idea: e.target.value })}
          placeholder="למשל: מערכת שמתריעה למנהל מחסן לפני שפריט קריטי אוזל, לפי קצב הצריכה וזמני האספקה…"
        />
      </label>
    </div>
  );
}
