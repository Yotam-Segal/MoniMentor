import EditMeeting from '@/components/people/EditMeeting.tsx';
import type { ISODate, ScheduleEvent, ScheduleView } from '@shared/types.ts';

type MeetingControlsProps = {
  schedule: ScheduleView;
  /** The meeting open in the form, or null. A new one has no id yet. */
  editing: Partial<ScheduleEvent> | null;
  onEdit: (meeting: Partial<ScheduleEvent> | null) => void;
  /** `day` is where the saved meeting is now. */
  onSaved: (day?: ISODate) => void;
};

// Adding a mock meeting, or the form of the one being edited.
export default function MeetingControls({
  schedule: s,
  editing,
  onEdit,
  onSaved,
}: MeetingControlsProps) {
  if (editing) {
    return (
      <EditMeeting
        key={editing.id ?? 'new'}
        meeting={editing}
        invitees={s.invitees}
        onClose={() => onEdit(null)}
        onSaved={onSaved}
      />
    );
  }
  return (
    <div className="orgfilter">
      <button type="button" onClick={() => onEdit(newMeeting(s))}>
        ➕ פגישת דמה חדשה
      </button>
      <span className="muted small">לחצו על פגישה כדי לערוך או למחוק אותה.</span>
    </div>
  );
}

// An hour with the person, today if today is shown, otherwise on the first day of the week.
function newMeeting(s: ScheduleView): Partial<ScheduleEvent> {
  return {
    title: '',
    date: s.days.some((d) => d.date === s.today) ? s.today : s.week.from,
    start: '10:00',
    end: '11:00',
    people: [s.person.id],
    attendees: [{ id: s.person.id, fullName: s.person.fullName }],
  };
}
