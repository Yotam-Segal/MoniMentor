// The Windows user's session in an organizational Jira. Jira asks for Windows authentication on its home page only, and
// answers with session cookies that its REST API accepts. The cookies stay in memory.
import { AppError } from '@server/core/errors.ts';
import { signInWithWindows } from '@server/core/windowsAuth.ts';

/** Signs in to the Jira at this address; returns the Cookie header of the session. */
export type SignIn = (base: string) => Promise<string>;

const windowsSignIn: SignIn = (base) =>
  signInWithWindows({ startUrl: `${base}/`, cookiesFor: `${base}/rest/api/2/myself` }).catch(
    (err) => {
      throw new AppError(`${err.message}. אפשר להתחבר עם טוקן אישי במקום`, 502, { cause: err });
    }
  );

let signIn: SignIn = windowsSignIn;
const sessions = new Map<string, Promise<string>>();

/** For the tests: replaces the real sign-in and forgets the open sessions. */
export function setSignIn(replacement: SignIn): void {
  signIn = replacement;
  sessions.clear();
}

/** The session cookies of this Jira. Requests that come together share one sign-in. */
export function sessionCookie(base: string): Promise<string> {
  let session = sessions.get(base);
  if (!session) {
    session = signIn(base);
    sessions.set(base, session);
    session.catch(() => sessions.get(base) === session && sessions.delete(base));
  }
  return session;
}

/** Forgets a session Jira refused, unless another request already replaced it. */
export async function dropSession(base: string, refused: string): Promise<void> {
  const current = sessions.get(base);
  if (current && (await current.catch(() => refused)) === refused && sessions.get(base) === current)
    sessions.delete(base);
}
