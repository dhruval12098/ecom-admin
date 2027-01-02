'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL, apiFetch, changeCount, readRemembered, remember, type ApiResult } from '@/lib/api-client';

const running = new Map<string, Promise<ApiResult>>();

/** Asks once, also when several parts of the page (or a preload) want the same at the same time. */
const ask = (path: string): Promise<ApiResult> => {
  const at = changeCount();
  const key = `${at} ${path}`;
  const known = running.get(key);
  if (known) return known;
  const work = (async () => {
    const response = await apiFetch(`${API_BASE_URL}${path}`);
    const result: ApiResult = await response.json();
    if (!result.success) throw new Error(result.error || result.message || 'The server refused this.');
    // Something was saved while this was on its way, so it can be old: ask again.
    if (at !== changeCount()) return ask(path);
    remember(path, result);
    return result;
  })().finally(() => running.delete(key));
  running.set(key, work);
  return work;
};

/** Fetches what a page needs before it is opened. A failure is told by the page itself. */
export const preload = (path: string) => {
  if (!readRemembered(path)) ask(path).catch(() => {});
};

/**
 * For pages that keep their own copy of a list: shows what was seen before at once, and again when the fresh answer is there.
 * Not for forms: a fresh answer would replace what is being typed.
 */
export const showThenRefresh = async <T,>(path: string, show: (data: T) => void) => {
  const known = readRemembered(path);
  if (known) show(known.data as T);
  show((await ask(path)).data as T);
};

/**
 * Data of the backend. What was seen before is on the screen at once, and is checked again behind it.
 * `data` is undefined until the first answer: that is "loading", not "nothing found".
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; result?: ApiResult; error?: string }>(() => ({ path, result: path ? readRemembered(path) : undefined }));
  const wanted = useRef(path);
  // Another page or search: take what is known of it, in the same drawing.
  let shown = state;
  if (state.path !== path) {
    shown = { path, result: path ? readRemembered(path) : undefined };
    setState(shown);
  }

  const reload = useCallback(async () => {
    if (!path) return;
    try {
      const result = await ask(path);
      if (wanted.current === path) setState({ path, result });
    } catch (error) {
      if (wanted.current === path) setState((old) => ({ ...old, path, error: error instanceof Error ? error.message : 'Please try again.' }));
    }
  }, [path]);

  useEffect(() => {
    wanted.current = path;
    reload();
    return () => { wanted.current = null; };
  }, [path, reload]);

  /** Changes the list on the screen after a save, without asking for everything again. */
  const setData = useCallback((change: (old: T) => T) => {
    setState((old) => {
      if (old.path !== path || !old.result) return old;
      const result = { ...old.result, data: change(old.result.data as T) };
      if (path) remember(path, result);
      return { ...old, result };
    });
  }, [path]);

  return {
    data: shown.result?.data as T | undefined,
    result: shown.result,
    error: shown.result ? undefined : shown.error,
    isLoading: Boolean(path) && !shown.result && !shown.error,
    reload,
    setData
  };
}

/** The text of a search box, a moment after the typing stops. */
export function useSettled(value: string, wait = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), value ? wait : 0);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}
