// The app's few effects live here, behind hooks that say what they do. Screens use these instead of writing
// their own useEffect: data comes from useApi, repeating work from useInterval, the route from useHash.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api } from './api.ts';

type ApiOptions<T> = {
  /** Sends a POST with this body instead of a GET. */
  body?: unknown;
  /** Called once each time fresh data arrives, e.g. to fill a form from it. */
  onLoad?: (data: T) => void;
  /** Fetches again whenever this value changes (keeping the old data on screen meanwhile), e.g. a version counter. */
  refresh?: unknown;
  /** Keeps showing the previous URL's data while the new one loads (e.g. a filter), instead of null. */
  keep?: boolean;
};

export type ApiState<T> = {
  /** The data of the current URL, or null while it loads (or when the URL is null). */
  data: T | null;
  error: string;
  loading: boolean;
  /** Replaces the data on screen, e.g. with the answer of a save. */
  setData: (data: T) => void;
  /** Fetches the same URL again, keeping the current data on screen meanwhile. */
  reload: () => void;
};

/**
 * Loads `url` and keeps the answer. `null` means "nothing to load yet".
 * A newer URL always wins: an answer that arrives after the URL changed is ignored.
 */
export function useApi<T = unknown>(
  url: string | null,
  { body, onLoad, refresh, keep = false }: ApiOptions<T> = {}
): ApiState<T> {
  const key = url === null ? null : `${url}\n${body === undefined ? '' : JSON.stringify(body)}`;
  const [state, setState] = useState<{
    key: string | null;
    data: T | null;
    error: string;
    loading: boolean;
  }>({
    key: null,
    data: null,
    error: '',
    loading: false,
  });
  const [round, setRound] = useState(0);
  const latest = useRef({ url, body, onLoad });
  latest.current = { url, body, onLoad };

  useEffect(() => {
    if (key === null) return;
    let stale = false;
    const { url: u, body: b } = latest.current;
    setState((s) => ({
      key,
      data: s.key === key || keep ? s.data : null,
      error: '',
      loading: true,
    }));
    api<T>(b === undefined ? 'GET' : 'POST', u!, b)
      .then((data) => {
        if (stale) return;
        setState({ key, data, error: '', loading: false });
        latest.current.onLoad?.(data);
      })
      .catch((e: Error) => !stale && setState((s) => ({ ...s, error: e.message, loading: false })));
    return () => {
      stale = true;
    };
  }, [key, round, refresh, keep]);

  const current = state.key === key;
  return {
    data: current || keep ? state.data : null,
    error: current ? state.error : '',
    loading: key !== null && (!current || state.loading),
    setData: useCallback((data: T) => setState((s) => ({ ...s, data })), []),
    reload: useCallback(() => setRound((n) => n + 1), []),
  };
}

/** `value`, once it stopped changing for `ms` milliseconds: e.g. search only after the user paused typing. */
export function useDebounce<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** Calls `fn` every `ms` milliseconds; `null` pauses it. The latest `fn` is always the one called. */
export function useInterval(fn: () => void, ms: number | null) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (ms === null) return;
    const timer = setInterval(() => saved.current(), ms);
    return () => clearInterval(timer);
  }, [ms]);
}

// The location hash is a small external store: React subscribes to it instead of mirroring it in state.
const onHash = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};
/** The current route, e.g. `/project/mvp` for `#/project/mvp`. */
export const useHash = (): string =>
  useSyncExternalStore(onHash, () => window.location.hash.replace(/^#/, '') || '/');

export type Action = {
  /** True while an action runs: buttons are disabled meanwhile. */
  busy: boolean;
  /** The message of the last action that failed, '' after one succeeds. */
  error: string;
  /** Runs `fn`, keeping `busy` and `error`. Resolves to its result, or undefined when it failed. */
  run: <R>(fn: () => Promise<R>) => Promise<R | undefined>;
  /** Clears the message, e.g. when the form it belongs to closes. */
  setError: (message: string) => void;
};

// For the buttons of a screen that change something on the server: one at a time, and the error if it failed.
export function useAction(): Action {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run<R>(fn: () => Promise<R>): Promise<R | undefined> {
    setBusy(true);
    setError('');
    try {
      return await fn();
    } catch (e) {
      setError(e.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run, setError };
}
