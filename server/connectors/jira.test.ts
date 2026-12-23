// Jira works against both Cloud and on-prem Server/Data Center: the two identify people differently
// (accountId vs username) and need different auth, and an on-prem connection needs no e-mail.
import { expect, test } from 'vitest';
import { AppError } from '@server/core/errors.ts';
import { isCloud, userId, personOf, jiraClient, toTicket, adfText } from './jira.ts';

const ids = { points: [], sprint: undefined, flag: undefined };

test('isCloud: explicit deployment wins, else inferred from the address', () => {
  expect(isCloud({ deployment: 'cloud', baseUrl: 'https://x.internal' })).toBe(true);
  expect(isCloud({ deployment: 'server', baseUrl: 'https://x.atlassian.net' })).toBe(false);
  expect(isCloud({ baseUrl: 'https://acme.atlassian.net' })).toBe(true);
  expect(isCloud({ baseUrl: 'https://jira.company.internal' })).toBe(false);
});

test('userId: accountId on Cloud, username (name) on Server/DC', () => {
  expect(userId({ accountId: '5b10', displayName: 'A' })).toBe('5b10');
  expect(userId({ name: 'jsmith', key: 'JIRAUSER1', displayName: 'J' })).toBe('jsmith');
  expect(userId(null)).toBe(null);
});

test('personOf keeps one id shape for both deployments', () => {
  expect(personOf({ accountId: '5b10', displayName: 'Ann', emailAddress: 'a@x.com' })).toEqual({
    accountId: '5b10',
    name: 'Ann',
    email: 'a@x.com',
  });
  expect(personOf({ name: 'jsmith', displayName: 'John' })).toEqual({
    accountId: 'jsmith',
    name: 'John',
    email: null,
  });
});

test('toTicket reads a Server/DC assignee (username) and plain-text description', () => {
  const issue = {
    key: 'OPS-7',
    fields: {
      summary: 'Fix it',
      description: 'a plain string, not ADF',
      assignee: { name: 'jsmith', displayName: 'John' },
      issuetype: { name: 'Bug' },
      status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
      created: '2026-11-01T12:00:00.000+0000',
      project: { key: 'OPS' },
    },
  };
  const ticket = toTicket(issue, ids);
  expect(ticket.assignee).toBe('jsmith');
  expect(ticket.description).toBe('a plain string, not ADF');
  expect(ticket.status).toBe('In Progress');
});

test('adfText passes a Server/DC string through unchanged', () => {
  expect(adfText('hello')).toBe('hello');
});

test('jiraClient: on-prem is deployment "server", needs no e-mail, and keeps http for an internal host', () => {
  const client = jiraClient({
    deployment: 'server',
    baseUrl: 'http://jira.internal:8080/',
    token: 'pat-123',
  });
  expect(client.cloud).toBe(false);
});

test('jiraClient: Cloud without an e-mail is refused, and a non-http address is refused', () => {
  expect(() =>
    jiraClient({ deployment: 'cloud', baseUrl: 'https://x.atlassian.net', token: 't' })
  ).toThrow(AppError);
  expect(() => jiraClient({ deployment: 'server', baseUrl: 'ftp://nope', token: 't' })).toThrow(
    AppError
  );
});
