export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

const TOKEN_KEY = 'admin_token';
const EMAIL_KEY = 'admin_email';
const ROLE_KEY = 'admin_role';
const LOGIN_PATH = '/admin/login';

export const getAdminToken = () =>
  typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY);

export const clearAdminSession = () => {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(EMAIL_KEY);
  window.localStorage.removeItem(ROLE_KEY);
};

/**
 * Use this instead of fetch for every backend call from the admin.
 * It sends the login token, and returns to the login page when the session has ended.
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getAdminToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(input, { ...init, headers });

  // Only a request that was not logged in ends the session.
  // A wrong "current password" also answers 401 and must not log the admin out.
  const isPasswordCheck = /\/api\/admin-auth\/(change-|two-step\/)/.test(input);
  if (response.status === 401 && !isPasswordCheck && typeof window !== 'undefined') {
    clearAdminSession();
    if (window.location.pathname !== LOGIN_PATH) window.location.replace(LOGIN_PATH);
  }
  return response;
}

/** Asks the backend and gives back the data. Throws an error that can be shown when it says no. */
export const readApi = async (path: string, method = 'GET', body?: object) => {
  const content = body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const response = await apiFetch(`${API_BASE_URL}${path}`, { method, ...content });
  const result = await response.json();
  if (!result.success) throw new Error(result.error || result.message || 'The server refused this.');
  return result.data;
};
