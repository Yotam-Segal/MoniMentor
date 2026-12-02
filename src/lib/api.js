export async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `שגיאה ${res.status}`);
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
