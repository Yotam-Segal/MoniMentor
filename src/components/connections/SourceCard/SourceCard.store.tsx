import type { ReactNode } from 'react';
import type { JiraKind, SourceId } from '@shared/types.ts';

export type FormField = {
  key: string;
  label: string;
  placeholder?: string;
  /** Pre-filled value (e.g. the organization's default address); the user can change it. */
  default?: string;
  /** Typed as a password and never filled in by the browser. */
  secret?: boolean;
  required?: boolean;
};

export type SourceForm = {
  help: ReactNode;
  fields: FormField[];
};

export const JIRA_KINDS: { id: JiraKind; label: string }[] = [
  { id: 'cloud', label: 'Jira Cloud (atlassian.net)' },
  { id: 'organization', label: 'Jira ארגוני (ברשת של הארגון)' },
];

export const JIRA_FORMS: Record<JiraKind, SourceForm> = {
  cloud: {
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
  organization: {
    help: 'ההתחברות היא עם משתמש ה-Windows שלכם. אם היא לא עובדת, צרו ב-Jira טוקן אישי (פרופיל ← Personal Access Tokens) והזינו אותו כאן.',
    fields: [
      {
        key: 'baseUrl',
        label: 'כתובת האתר',
        placeholder: 'https://jira.your-company.com',
        default: 'https://jirashahar.idf/',
        required: true,
      },
      {
        key: 'projects',
        label: 'מפתחות ספרינט, מופרדים בפסיקים',
        placeholder: 'ABC,XYZ',
        required: true,
      },
      { key: 'token', label: 'טוקן אישי (לא חובה)', secret: true },
    ],
  },
};

// What each source asks for to connect, and where to get it.
// Microsoft has no secrets in its form: the user signs in on Microsoft's own page with a one-time code.
export const FORMS: Record<Exclude<SourceId, 'jira'>, SourceForm> = {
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
  gitlab: {
    help: (
      <>
        ב-GitLab של הארגון: פרופיל ← Preferences ← Access Tokens, וליצור טוקן עם ההרשאה{' '}
        <bdi>read_api</bdi> בלבד. בלי לציין פרויקטים נקראים אלה שאתם חברים בהם.
      </>
    ),
    fields: [
      {
        key: 'baseUrl',
        label: 'כתובת השרת',
        placeholder: 'https://gitlab.your-company.com',
        default: 'https://git.joe.idf/',
        required: true,
      },
      { key: 'token', label: 'Token', secret: true, required: true },
      {
        key: 'projects',
        label: 'פרויקטים או קבוצות (לא חובה, מופרדים בפסיקים)',
        placeholder: 'group/project,group',
      },
    ],
  },
  confluence: {
    help: 'ההתחברות היא עם משתמש ה-Windows שלכם. אם היא לא עובדת, צרו ב-Confluence טוקן אישי (פרופיל ← Personal Access Tokens) והזינו אותו כאן.',
    fields: [
      {
        key: 'baseUrl',
        label: 'כתובת האתר',
        placeholder: 'https://confluence.your-company.com',
        default: 'https://confluenceshahar.idf/',
        required: true,
      },
      { key: 'token', label: 'טוקן אישי (לא חובה)', secret: true },
    ],
  },
  matomo: {
    help: 'אנליטיקס של האתרים. מתחברים עם שם המשתמש והסיסמה שלכם ב-Matomo (קריאה בלבד).',
    fields: [
      {
        key: 'url',
        label: 'כתובת Matomo',
        placeholder: 'https://matomo.your-company.com',
        default: 'https://matomo.army.idf/',
        required: true,
      },
      { key: 'username', label: 'שם משתמש', required: true },
      { key: 'password', label: 'סיסמה', secret: true, required: true },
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
  exchange: {
    help: (
      <>
        לשרת Exchange ברשת של הארגון. ההתחברות היא עם משתמש ה-Windows שלכם, בלי סיסמה, והקריאה בלבד.
        של אנשים אחרים רואים מתי הם תפוסים, ואת נושא הפגישה רק אם הם מאפשרים.
      </>
    ),
    fields: [
      {
        key: 'url',
        label: 'כתובת השרת (כמו של Outlook בדפדפן)',
        placeholder: 'https://mail.your-company.com',
        default: 'https://hm.mail.idf/ews/exchange.asmx',
        required: true,
      },
      {
        key: 'email',
        label: 'כתובת המייל שלכם',
        placeholder: 'name@your-company.com',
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
        (חשבונות אישיים בענן, עם Allow public client flows).
      </>
    ),
    fields: [{ key: 'clientId', label: 'Application (client) ID', required: true }],
  },
};
