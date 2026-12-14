import type { MicrosoftLogin } from '@shared/types.ts';

type MicrosoftLoginStepsProps = { login: MicrosoftLogin; busy: boolean; onCancel: () => void };

// While the Microsoft sign-in waits: the page to open and the code to enter there.
export default function MicrosoftLoginSteps({ login, busy, onCancel }: MicrosoftLoginStepsProps) {
  return (
    <div>
      <p>
        1. פתחו את{' '}
        <a href={login.url} target="_blank" rel="noreferrer">
          {login.url}
        </a>
        <br />
        2. הזינו את הקוד <strong dir="ltr">{login.userCode}</strong> ואשרו.
      </p>
      <p className="muted small">ממתין לאישור… המסך יתעדכן לבד.</p>
      <div className="orgfilter">
        <button type="button" disabled={busy} onClick={onCancel}>
          ביטול
        </button>
      </div>
    </div>
  );
}
