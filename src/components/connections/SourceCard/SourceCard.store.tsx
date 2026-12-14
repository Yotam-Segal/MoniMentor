import type { ReactNode } from 'react';
import type { SourceId } from '@shared/types.ts';

export type FormField = {
  key: string;
  label: string;
  placeholder?: string;
  /** Typed as a password and never filled in by the browser. */
  secret?: boolean;
  required?: boolean;
};

export type SourceForm = { help: ReactNode; fields: FormField[] };

// What each source asks for to connect, and where to get it.
// Microsoft has no secrets in its form: the user signs in on Microsoft's own page with a one-time code.
export const FORMS: Record<SourceId, SourceForm> = {
  jira: {
    help: (
      <>
        טוקן יוצרים ב-
        <a
          href="https://id.atlassian.com/manage-profile/security/api-tokens"
          target="_blank"
          rel="noreferrer"
        >
          Atlassian API tokens
        </a>
        .
      </>
    ),
    fields: [
      {
        key: 'baseUrl',
        label: 'כתובת האתר',
        placeholder: 'https://your-company.atlassian.net',
        required: true,
      },
      { key: 'email', label: 'אימייל', required: true },
      { key: 'token', label: 'API token', secret: true, required: true },
      {
        key: 'projects',
        label: 'מפתחות ספרינט (לא חובה, מופרדים בפסיקים)',
        placeholder: 'ABC,XYZ',
      },
    ],
  },
  github: {
    help: (
      <>
        <a
          href="https://github.com/settings/personal-access-tokens"
          target="_blank"
          rel="noreferrer"
        >
          Fine-grained token
        </a>{' '}
        עם הרשאות Contents ו-Metadata לקריאה בלבד.
      </>
    ),
    fields: [
      { key: 'token', label: 'Token', secret: true, required: true },
      { key: 'repos', label: 'מאגרים (לא חובה, owner/repo מופרדים בפסיקים)' },
    ],
  },
  calendar: {
    help: (
      <>
        ב-Outlook: הגדרות ← לוח שנה ← לוחות שנה משותפים ← פרסום לוח שנה ← "כל הפרטים" ← קישור ICS.
      </>
    ),
    fields: [
      {
        key: 'url',
        label: 'קישור ICS (סוד – מי שמחזיק בו רואה את היומן)',
        secret: true,
        required: true,
      },
    ],
  },
  microsoft: {
    help: (
      <>
        נדרש Client ID של אפליקציה שרשמתם ב-
        <a href="https://entra.microsoft.com" target="_blank" rel="noreferrer">
          Microsoft Entra
        </a>{' '}
        (חשבונות אישיים, עם Allow public client flows).
      </>
    ),
    fields: [{ key: 'clientId', label: 'Application (client) ID', required: true }],
  },
};
