import CreateForm from './CreateForm.tsx';
import TextField from '@/components/ui/TextField.tsx';
import TextAreaField from '@/components/ui/TextAreaField.tsx';
import SelectField from '@/components/ui/SelectField.tsx';
import { owners } from './MockForms.utils.ts';

// "➕ ספרינט חדש": a new sprint in the mock data, opened once it is made.
export default function NewProject() {
  return (
    <CreateForm
      label="➕ ספרינט חדש"
      heading="➕ ספרינט חדש"
      url="/api/mock/projects"
      initial={(o) => ({
        name: '',
        description: '',
        ownerId: '',
        start: o.today,
        target: '',
        phase: 'תכנון',
      })}
      onCreated={(made) => {
        window.location.hash = `#/project/${made.id}`;
      }}
      fields={(bind, options, values) => (
        <>
          <TextField label="שם הספרינט" required maxLength={120} autoFocus {...bind('name')} />
          <TextAreaField label="תיאור" maxLength={2000} {...bind('description')} />
          <SelectField
            label="אחראי"
            options={owners(options.people)}
            required
            {...bind('ownerId')}
          />
          <div className="times">
            <TextField label="התחלה" type="date" required {...bind('start')} />
            <TextField label="יעד" type="date" required min={values.start} {...bind('target')} />
          </div>
          <TextField label="שלב" maxLength={40} {...bind('phase')} />
        </>
      )}
    />
  );
}
