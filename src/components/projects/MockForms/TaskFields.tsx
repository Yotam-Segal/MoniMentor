import type { ReactNode } from 'react';
import TextField from '@/components/ui/TextField.tsx';
import TextAreaField from '@/components/ui/TextAreaField.tsx';
import SelectField from '@/components/ui/SelectField.tsx';
import { TASK_TYPE_OPTIONS, type Bind, type MockOptions } from './MockForms.store.ts';
import { owners } from './MockForms.utils.ts';

type TaskFieldsProps = {
  bind: Bind;
  options: MockOptions;
  /** Placed right under the assignee. */
  extra?: ReactNode;
};

// A task's fields, shared by the new-task and the edit-task forms.
export default function TaskFields({ bind, options, extra }: TaskFieldsProps) {
  return (
    <>
      <TextField label="כותרת" required maxLength={120} autoFocus {...bind('title')} />
      <TextAreaField label="תיאור" maxLength={2000} {...bind('description')} />
      <SelectField label="סוג" options={TASK_TYPE_OPTIONS} {...bind('type')} />
      <SelectField label="אחראי" options={owners(options.people)} required {...bind('assignee')} />
      {extra}
      <SelectField
        label="איטרציה"
        options={options.sprints.map((s) => [s, s])}
        {...bind('sprint')}
      />
      <div className="times">
        <TextField
          label="נקודות"
          type="number"
          min={0}
          max={100}
          step={0.5}
          required
          {...bind('points')}
        />
        <TextField label="תאריך יעד (לא חובה)" type="date" {...bind('due')} />
      </div>
    </>
  );
}
