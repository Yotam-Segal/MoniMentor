import type { ReactNode } from 'react';
import type { SourceId } from '@shared/types.ts';

export type FormField = {
  key: string;
  label: string;
  placeholder?: string;
  /** Pre-filled value (e.g. the organization's default link); the user can change it. */
  default?: string;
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
        default: 'https://jirashahar.idf/',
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
  git: {
    help: (
      <>
        בחרו GitLab או GitHub, והזינו Personal Access Token לקריאה בלבד. ב-GitLab נדרש היקף{' '}
        <code>read_api</code>.
      </>
    ),
    fields: [
      {
        key: 'kind',
        label: 'שירות',
        options: [
          { value: 'gitlab', label: 'GitLab' },
          { value: 'github', label: 'GitHub' },
        ],
      },
      {
        key: 'baseUrl',
        label: 'כתובת השרת (ל-GitHub ציבורי אפשר להשאיר ריק)',
        default: 'https://git.joe.idf/',
      },
      { key: 'token', label: 'Personal Access Token', secret: true, required: true },
      { key: 'repos', label: 'מאגרים / פרויקטים (לא חובה, מופרדים בפסיקים)' },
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
        default: 'https://confluenceshahar.idf/',
        required: true,
      },
      { key: 'email', label: 'אימייל (ל-Confluence Cloud בלבד)' },
      { key: 'token', label: 'API token / Personal Access Token', secret: true, required: true },
      CA_CERT,
    ],
  },
  matomo: {
    help: <>התחברות עם שם המשתמש והסיסמה שלכם ב-Matomo.</>,
    fields: [
      { key: 'url', label: 'כתובת Matomo', default: 'https://matomo.army.idf/' },
      { key: 'username', label: 'שם משתמש', required: true },
      { key: 'password', label: 'סיסמה', secret: true, required: true },
    ],
  },
  exchange: {
    help: (
      <>
        כתובת ה-EWS של שרת ה-Exchange, בדרך כלל <code>/EWS/Exchange.asmx</code>. ההתחברות היא בזהות
        ה-Windows שלכם (ללא סיסמה).
      </>
    ),
    fields: [
      {
        key: 'ewsUrl',
        label: 'כתובת EWS',
        default: 'https://hm.mail.idf/ews/exchange.asmx',
        required: true,
      },
      { key: 'email', label: 'כתובת תיבת הדואר', placeholder: 'me@company.com', required: true },
    ],
  },
};
