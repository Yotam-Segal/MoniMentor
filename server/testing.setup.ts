// Runs before each test file: the server's saved files go to an empty temporary folder, and no key is set, so
// nothing reads or changes the user's records and nothing is sent to a real service.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll } from 'vitest';

const folder = mkdtempSync(join(tmpdir(), 'monimentor-test-'));
Object.assign(process.env, {
  TEST_FOLDER: folder,
  LIVE_DIR: join(folder, 'live'),
  WORLDS_DIR: join(folder, 'worlds'),
  ORG_FILE: join(folder, 'org.json'),
  MEETINGS_FILE: join(folder, 'calendar.json'),
  WORK_FILE: join(folder, 'work.json'),
  INITIATIVES_FILE: join(folder, 'initiatives.json'),
  DASHBOARD_FILE: join(folder, 'dashboards.json'),
  MEETING_PREP_FILE: join(folder, 'meeting-prep.json'),
  FEEDBACK_FILE: join(folder, 'feedback.json'),
  TZ_NAME: 'Asia/Jerusalem',
  ANTHROPIC_API_KEY: '',
  LLM_BASE_URL: '',
  LLM_MODEL: '',
  LLM_API_KEY: '',
  JIRA_BASE_URL: '',
  JIRA_API_TOKEN: '',
  GITHUB_TOKEN: '',
  GITLAB_BASE_URL: '',
  GITLAB_TOKEN: '',
  CONFLUENCE_BASE_URL: '',
  CONFLUENCE_TOKEN: '',
  MATOMO_URL: '',
  MATOMO_USERNAME: '',
  MATOMO_PASSWORD: '',
  OUTLOOK_ICS_URL: '',
  EXCHANGE_URL: '',
  EXCHANGE_EMAIL: '',
});

afterAll(() => rmSync(folder, { recursive: true, force: true }));
