import type { ReactNode } from 'react';
import type { SourceId } from '@shared/types.ts';

export type FormField = {
  key: string;
  label: string;
  placeholder?: string;
  /** Typed as a password and never filled in by the browser. */
  secret?: boolean;
  required?: boolean;
  /** A fixed choice instead of a text box (e.g. cloud vs on-prem). The first option is the default. */
  options?: { value: string; label: string }[];
};

export type SourceForm = { help: ReactNode; fields: FormField[] };

// Cloud vs on-prem (Server/Data Center), offered by Jira and Confluence.
const DEPLOYMENT: FormField = {
  key: 'deployment',
  label: 'סוג התקנה',
  options: [
    { value: 'cloud', label: 'ענן (Atlassian Cloud)' },
    { value: 'server', label: 'ארגוני / מקומי (Server / Data Center)' },
  ],
};

// A PEM with the organization's root CA, so a self-signed / internal certificate is trusted in a closed network.
const CA_CERT: FormField = {
  key: 'caCertPath',
  label: 'קובץ אישור CA (לרשת סגורה — לא חובה)',
  placeholder: 'C:\\certs\\root-ca.pem',
};

// What each source asks for to connect, and where to get it.
// Microsoft has no secrets in its form: the user signs in on Microsoft's own page with a one-time code.
export const FORMS: Record<SourceId, SourceForm> = {
  jira: {
    help: (
      <>
        בענן: טוקן יוצרים ב-
        <a
          href="https://id.atlassian.com/manage-profile/security/api-tokens"
          target="_blank"
          rel="noreferrer"
        >
          Atlassian API tokens
        </a>
        . בהתקנה ארגונית (Server/Data Center): Personal Access Token מתוך הפרופיל ב-Jira, בלי
        אימייל.
      </>
    ),
    fields: [
      DEPLOYMENT,
      {
        key: 'baseUrl',
        label: 'כתובת האתר',
        placeholder: 'https://your-company.atlassian.net',
        required: true,
      },
      { key: 'email', label: 'אימייל (ל-Jira Cloud בלבד)' },
      { key: 'token', label: 'API token / Personal Access Token', secret: true, required: true },
      {
        key: 'projects',
        label: 'מפתחות ספרינט (לא חובה, מופרדים בפסיקים)',
        placeholder: 'ABC,XYZ',
      },
      CA_CERT,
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
      {
        key: 'apiUrl',
        label: 'כתובת API של GitHub Enterprise (לא חובה)',
        placeholder: 'https://github.company.com/api/v3',
      },
      CA_CERT,
    ],
  },
  gitlab: {
    help: (
      <>
        Personal Access Token עם היקף <code>read_api</code> מתוך ההגדרות ב-GitLab. אפשר להשאיר את
        הכתובת ריקה ל-gitlab.com.
      </>
    ),
    fields: [
      {
        key: 'baseUrl',
        label: 'כתובת GitLab (לא חובה)',
        placeholder: 'https://gitlab.company.com',
      },
      { key: 'token', label: 'Personal Access Token', secret: true, required: true },
      { key: 'repos', label: 'פרויקטים (לא חובה, group/project מופרדים בפסיקים)' },
      CA_CERT,
    ],
  },
  confluence: {
    help: (
      <>בענן: אימייל + API token של Atlassian. בהתקנה ארגונית: Personal Access Token, בלי אימייל.</>
    ),
    fields: [
      DEPLOYMENT,
      {
        key: 'baseUrl',
        label: 'כתובת האתר',
        placeholder: 'https://your-company.atlassian.net',
        required: true,
      },
      { key: 'email', label: 'אימייל (ל-Confluence Cloud בלבד)' },
      { key: 'token', label: 'API token / Personal Access Token', secret: true, required: true },
      CA_CERT,
    ],
  },
  matomo: {
    help: (
      <>
        טוקן יוצרים ב-Matomo תחת <b>Administration ← Personal ← Security ← Auth tokens</b>. מזהה
        האתר (Site ID) מופיע בכתובת של דוחות האתר.
      </>
    ),
    fields: [
      {
        key: 'url',
        label: 'כתובת Matomo',
        placeholder: 'https://analytics.company.com',
        required: true,
      },
      { key: 'siteId', label: 'מזהה אתר (Site ID)', placeholder: '1', required: true },
      { key: 'token', label: 'Auth token', secret: true, required: true },
      CA_CERT,
    ],
  },
  exchange: {
    help: (
      <>
        כתובת ה-EWS של שרת ה-Exchange, בדרך כלל <code>/EWS/Exchange.asmx</code>. ההתחברות היא בשם
        המשתמש והסיסמה של תיבת הדואר (Basic auth).
      </>
    ),
    fields: [
      {
        key: 'ewsUrl',
        label: 'כתובת EWS',
        placeholder: 'https://mail.company.com/EWS/Exchange.asmx',
        required: true,
      },
      { key: 'email', label: 'כתובת תיבת הדואר', placeholder: 'me@company.com', required: true },
      { key: 'password', label: 'סיסמה', secret: true, required: true },
      CA_CERT,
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
      CA_CERT,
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
