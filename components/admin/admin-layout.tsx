'use client';

import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { AskFirst } from '@/components/ui/ask-first';
import { API_BASE_URL, apiFetch, getAdminToken } from '@/lib/api-client';
import { isOwnerPage, saveAdminRole, useIsOwner } from '@/lib/admin-role';
import { cn } from '@/lib/utils';

const SMALL_KEY = 'adminMenuSmall';

/** Scrolling over a number field scrolls the page. Without this the browser changes the number, such as a price. */
const useSafeNumbers = () => useEffect(() => {
  const onWheel = ({ target }: WheelEvent) => {
    if (target instanceof HTMLInputElement && target.type === 'number' && target === document.activeElement) target.blur();
  };
  document.addEventListener('wheel', onWheel, { passive: true, capture: true });
  return () => document.removeEventListener('wheel', onWheel, { capture: true });
}, []);

/** The menu and top bar around every page. Waits until it is known that someone is logged in. */
export function AdminLayout({ children }: { children: ReactNode }) {
  // Someone who logged in before sees the page at once. The backend checks every request anyway, and an ended login goes to the login page.
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;
    let isGone = false;

    const checkLogin = async () => {
      if (!getAdminToken()) {
        router.replace('/admin/login');
        return;
      }
      if (localStorage.getItem('admin_role')) setIsLoggedIn(true);
      try {
        // When the login has ended, apiFetch goes to the login page by itself.
        const response = await apiFetch(`${API_BASE_URL}/api/admin-auth/me`);
        if (isGone || response.status === 401) return;
        if (!response.ok) throw new Error(`Login check answered ${response.status}`);
        const result = await response.json();
        if (isGone) return;
        saveAdminRole(result?.data?.role);
        setIsLoggedIn(true);
      } catch {
        // The backend could not be reached. That is no reason to log anyone out, so ask again.
        if (!isGone) retry = setTimeout(checkLogin, 3000);
      }
    };

    checkLogin();
    return () => {
      isGone = true;
      clearTimeout(retry);
    };
  }, [router]);

  if (isLoggedIn) return <Frame>{children}</Frame>;
  return (
    <div className="admin-shell-loading" aria-hidden="true">
      <div className="admin-sidebar-skeleton" />
      <div className="admin-topbar-skeleton" />
      <main className="mt-16 min-h-screen bg-background p-4 sm:p-6 lg:ml-60">
        <div className="admin-content-skeleton" />
      </main>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isOwner = useIsOwner();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSmall, setIsSmall] = useState(() => localStorage.getItem(SMALL_KEY) === '1');
  useSafeNumbers();
  const openMenu = useCallback(() => setIsMenuOpen(true), []);
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  const toggleSmall = useCallback(() => setIsSmall((small) => !small), []);

  useEffect(() => localStorage.setItem(SMALL_KEY, isSmall ? '1' : '0'), [isSmall]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'b') return;
      event.preventDefault();
      toggleSmall();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSmall]);

  return (
    <>
      <Sidebar isOpen={isMenuOpen} isSmall={isSmall} onClose={closeMenu} />
      <Topbar isSmall={isSmall} onMenu={openMenu} onToggleSmall={toggleSmall} />
      {/* The page takes its new width in one step. Sliding it along would make long tables stutter. */}
      <main className={cn('mt-16 min-h-screen bg-background p-4 sm:p-6', isSmall ? 'lg:ml-15' : 'lg:ml-60')}>
        <Suspense fallback={<div className="admin-content-skeleton" />}>
          <div key={pathname} className="page-fade-in">
            {isOwner || !isOwnerPage(pathname) ? children : <p>Only the shop owner can open this page.</p>}
          </div>
        </Suspense>
      </main>
      <AskFirst />
    </>
  );
}
