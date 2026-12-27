import { useSyncExternalStore } from 'react';

export type AdminRole = 'owner' | 'staff';

const ROLE_KEY = 'admin_role';
const CHANGED = 'admin-role-changed';

/** Pages where every action needs the owner. The backend refuses staff there too. */
const OWNER_PAGES = ['/admin/shipping'];

export const isOwnerPage = (path: string) =>
  OWNER_PAGES.some((page) => path === page || path.startsWith(`${page}/`));

/** Remembers the role for the screens only. What a login may do is decided by the backend. */
export const saveAdminRole = (role: unknown) => {
  window.localStorage.setItem(ROLE_KEY, role === 'owner' ? 'owner' : 'staff');
  window.dispatchEvent(new Event(CHANGED));
};

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
};
const readIsOwner = () => window.localStorage.getItem(ROLE_KEY) === 'owner';

export const useIsOwner = () => useSyncExternalStore(subscribe, readIsOwner, () => false);
