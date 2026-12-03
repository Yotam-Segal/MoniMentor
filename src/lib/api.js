const NO_SERVER = 'אין תשובה מהשרת. ודאו שהוא רץ (npm run dev) ורעננו את הדף.';

export async function api(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(NO_SERVER);
  }
  // A server that is down or crashed answers with an empty or HTML page, not JSON.
  const data = await res.json().catch(() => undefined);
  if (!res.ok) throw new Error(data?.error || (res.status >= 500 ? NO_SERVER : `שגיאה ${res.status}`));
  if (data === undefined) throw new Error(NO_SERVER);
  return data;
}

// "Continue without connecting" lasts for this visit only: the next entry shows the setup again.
const SKIP = 'mm.skipSetup';
export const skippedSetup = () => {
  try {
    return sessionStorage.getItem(SKIP) === '1';
  } catch {
    return false;
  }
};
export const setSkippedSetup = (on) => {
  try {
    if (on) sessionStorage.setItem(SKIP, '1');
    else sessionStorage.removeItem(SKIP);
  } catch {
    /* not persisted */
  }
};
