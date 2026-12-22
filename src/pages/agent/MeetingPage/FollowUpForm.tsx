import { useState, type FormEvent } from 'react';
import TaskLink from '@/components/projects/TaskLink.tsx';
import SelectField from '@/components/ui/SelectField.tsx';
import TextAreaField from '@/components/ui/TextAreaField.tsx';
import TextField from '@/components/ui/TextField.tsx';
import { api } from '@/lib/api.ts';
import { useAction } from '@/lib/hooks.ts';
import type {
  FollowUpInput,
  FollowUpOptions,
  MeetingFollowUp,
  MeetingPrep,
} from '@shared/types.ts';
import { DEFAULT_POINTS, MAX_DESCRIPTION, MAX_TITLE } from './MeetingPage.store.ts';
import styles from './MeetingPage.module.css';

type FollowUpFormProps = {
  /** The proposal's address in the API. */
  url: string;
  followUp: MeetingFollowUp;
  options: FollowUpOptions;
  /** `warning` is set when the task was created but something after it failed. */
  onCreated: (prep: MeetingPrep, warning: string | null) => void;
  onDismissed: (prep: MeetingPrep) => void;
};

// One proposed task, open for correction before it is approved.
export default function FollowUpForm({
  url,
  followUp,
  options,
  onCreated,
  onDismissed,
}: FollowUpFormProps) {
  const { title, description, projectId, assignee, due, quote, existingKey } = followUp;
  const [values, setValues] = useState({
    title,
    description,
    projectId,
    assignee,
    due,
    points: DEFAULT_POINTS,
  });
  const { busy, error, run } = useAction();

  const bind = (key: keyof typeof values) => ({
    value: values[key],
    disabled: busy,
    onChange: (e: { target: { value: string } }) => setValues({ ...values, [key]: e.target.value }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const { points, ...fields } = values;
    const input: FollowUpInput = options.needsPoints
      ? { ...fields, points: Number(points) }
      : fields;
    run(async () => {
      const made = await api<{ prep: MeetingPrep; warning: string | null }>(
        'POST',
        `${url}/task`,
        input
      );
      onCreated(made.prep, made.warning);
    });
  };
  const handleDismiss = () =>
    run(async () => onDismissed(await api<MeetingPrep>('PUT', url, { state: 'dismissed' })));

  return (
    <form className={`connform addmeeting ${styles.followUp}`} onSubmit={handleSubmit}>
      {quote && <blockquote className={styles.quote}>{quote}</blockquote>}
      {existingKey && (
        <p className={styles.existing}>
          נראה שכבר יש משימה כזאת: <TaskLink id={existingKey} />
        </p>
      )}
      <TextField label="כותרת" required maxLength={MAX_TITLE} {...bind('title')} />
      <TextAreaField label="תיאור" rows={2} maxLength={MAX_DESCRIPTION} {...bind('description')} />
      <div className="times">
        <SelectField
          label="אחראי"
          required={options.needsPoints}
          options={[
            ['', options.needsPoints ? 'צריך לבחור' : 'לא משויך'],
            ...options.people.map((p): [string, string] => [p.id, p.fullName]),
          ]}
          {...bind('assignee')}
        />
        <SelectField
          label="ספרינט"
          required
          options={[
            ['', 'צריך לבחור'],
            ...options.projects.map((p): [string, string] => [p.id, p.name]),
          ]}
          {...bind('projectId')}
        />
        <TextField label="תאריך יעד" type="date" {...bind('due')} />
        {options.needsPoints && (
          <TextField
            label="נקודות"
            type="number"
            required
            min={0}
            max={100}
            step={0.5}
            {...bind('points')}
          />
        )}
      </div>
      <div className="orgfilter">
        <button type="submit" className="on" disabled={busy || !options.canCreate}>
          {busy ? 'מבצע…' : 'אשר וצור משימה'}
        </button>
        <button type="button" disabled={busy} onClick={handleDismiss}>
          לא צריך
        </button>
      </div>
      {error && <p className="err">{error}</p>}
    </form>
  );
}
