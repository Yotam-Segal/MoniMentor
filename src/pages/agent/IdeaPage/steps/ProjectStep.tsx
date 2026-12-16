import Card from '@/components/ui/Card.tsx';
import type { IdeaWizard } from '../useIdeaWizard.ts';

// Step 2: the project, and the open questions the model raised.
export default function ProjectStep({ wizard: { draft, field } }: { wizard: IdeaWizard }) {
  return (
    <>
      <div className="card connform addmeeting worldform">
        <label>
          שם הפרויקט
          <input dir="auto" maxLength={80} {...field('project', 'name')} />
        </label>
        <label>
          תיאור
          <textarea dir="auto" rows={5} maxLength={3000} {...field('project', 'description')} />
        </label>
        <label>
          מה ה-POC צריך להוכיח
          <textarea dir="auto" rows={2} maxLength={1000} {...field('project', 'goal')} />
        </label>
      </div>
      {draft.questions.length > 0 && (
        <Card title="❓ שאלות פתוחות שכדאי לסגור">
          <ul>
            {draft.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
