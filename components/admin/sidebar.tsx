'use client';

import { memo, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Leaf } from 'lucide-react';
import { DASHBOARD, MENU, isOn, type MenuItem } from '@/lib/admin-menu';
import { isOwnerPage, useIsOwner } from '@/lib/admin-role';
import { preload } from '@/lib/use-api';
import { useNewOrders } from '@/lib/use-new-orders';
import { cn } from '@/lib/utils';

const FOLDED_KEY = 'adminMenuFolded';
const SCROLL_KEY = 'adminSidebarScrollTop';

// What a page asks for first. It is fetched when the mouse or the keyboard reaches the menu line, so the page opens with its data.
const FIRST: Record<string, string[]> = {
  '/admin/dashboard': ['/api/reports/dashboard'],
  '/admin/orders': ['/api/orders?page=1&pageSize=10'],
  '/admin/payments': ['/api/payments'],
  '/admin/customers': ['/api/customers'],
  '/admin/reviews': ['/api/product-reviews/admin?page=1&limit=10&search='],
  '/admin/products': ['/api/products/list', '/api/categories/tree'],
  '/admin/categories': ['/api/categories/tree'],
  '/admin/subcategories': ['/api/categories/tree', '/api/products/list'],
  '/admin/home-sections': ['/api/homepage-sections/overview'],
  '/admin/inventory': ['/api/products/stock'],
  '/admin/special-products': ['/api/special-products'],
  '/admin/special-categories': ['/api/special-categories'],
  '/admin/pricing': ['/api/scheduled-pricing', '/api/special-products'],
  '/admin/coupons': ['/api/coupons'],
  '/admin/vat-rates': ['/api/vat-rates'],
  '/admin/docs': ['/api/docs'],
  '/admin/settings': ['/api/settings']
};

const readFolded = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(FOLDED_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

/** `isOpen`: the menu on a phone. `isSmall`: only icons, on a computer. */
export const Sidebar = memo(function Sidebar({ isOpen, isSmall, onClose }: { isOpen: boolean; isSmall: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const isOwner = useIsOwner();
  const newOrders = useNewOrders(pathname);
  const navRef = useRef<HTMLElement>(null);
  const current = MENU.find(({ items }) => items.some((item) => isOn(pathname, item)))?.id;
  const [folded, setFolded] = useState(readFolded);
  const [lastGroup, setLastGroup] = useState<string>();

  // A folded group opens when you go to one of its pages. After that you can fold it again.
  if (current !== lastGroup) {
    setLastGroup(current);
    if (current && folded.includes(current)) setFolded(folded.filter((id) => id !== current));
  }

  const toggle = (id: string) => {
    const next = folded.includes(id) ? folded.filter((other) => other !== id) : [...folded, id];
    setFolded(next);
    localStorage.setItem(FOLDED_KEY, JSON.stringify(next));
  };

  // After a reload the menu is where you left it.
  useEffect(() => {
    if (navRef.current) navRef.current.scrollTop = Number(sessionStorage.getItem(SCROLL_KEY)) || 0;
    const save = () => sessionStorage.setItem(SCROLL_KEY, String(navRef.current?.scrollTop ?? 0));
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, []);

  // On a phone the menu lies over the page and closes with Escape, a click beside it or a chosen page.
  useEffect(() => {
    if (!isOpen) return;
    navRef.current?.querySelector('a')?.focus();
    const close = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [isOpen, onClose]);

  const link = (item: MenuItem) => {
    const isActive = isOn(pathname, item);
    const badge = item.href === '/admin/orders' && newOrders > 0 ? (newOrders > 99 ? '99+' : newOrders) : null;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClose}
        onMouseEnter={() => FIRST[item.href]?.forEach(preload)}
        onFocus={() => FIRST[item.href]?.forEach(preload)}
        title={isSmall ? item.label : undefined}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'admin-nav-item relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sidebar-ring',
          isActive ? 'active bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground',
          isSmall && 'lg:w-9'
        )}
      >
        <item.icon className="size-4 shrink-0" aria-hidden />
        <span className={cn('truncate transition-opacity duration-150', isSmall && 'lg:opacity-0')}>{item.label}</span>
        {badge && (
          <span className={cn(
            'flex h-5 min-w-5 items-center justify-center rounded-full bg-sidebar-primary px-1.5 text-[10px] font-semibold text-sidebar-primary-foreground',
            isSmall ? 'lg:absolute lg:left-5 lg:-top-1 lg:h-4 lg:min-w-4 lg:px-1 max-lg:ml-auto' : 'ml-auto'
          )}>
            {badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" aria-hidden="true" onClick={onClose} />}
      <aside
        id="admin-menu"
        className={cn(
          'admin-sidebar fixed left-0 top-0 z-50 h-dvh w-60 overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:z-auto',
          isSmall && 'lg:w-15',
          !isOpen && 'max-lg:-translate-x-full max-lg:invisible'
        )}
      >
        {/* The inside keeps its full width. Only the frame around it gets smaller, so nothing in it has to move. */}
        <div className="flex h-full w-60 flex-col">
          <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-3.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary">
              <Leaf className="size-4.5 text-primary-foreground" aria-hidden />
            </div>
            <span className={cn('text-[15px] font-semibold tracking-tight text-foreground transition-opacity duration-150', isSmall && 'lg:opacity-0')}>Tulsi Admin</span>
          </div>

          <nav ref={navRef} aria-label="Admin" className="admin-scrollbar flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-3">
            {link(DASHBOARD)}
            {MENU.map(({ id, label, items }) => {
              const shown = items.filter((item) => isOwner || !isOwnerPage(item.href));
              const isFolded = folded.includes(id);
              return (
                <section key={id} aria-label={label} className={cn('mt-4', isSmall && 'lg:mt-2 lg:w-9 lg:border-t lg:border-sidebar-border lg:pt-2')}>
                  <button
                    type="button"
                    aria-expanded={!isFolded}
                    aria-controls={`menu-${id}`}
                    onClick={() => toggle(id)}
                    className={cn(
                      'flex h-7 w-full items-center justify-between rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sidebar-ring',
                      isSmall && 'lg:hidden'
                    )}
                  >
                    {label}
                    <ChevronDown className={cn('size-3.5 transition-transform duration-150', isFolded && '-rotate-90')} aria-hidden />
                  </button>
                  <div id={`menu-${id}`} className={cn('space-y-0.5', isFolded && (isSmall ? 'max-lg:hidden' : 'hidden'))}>{shown.map(link)}</div>
                </section>
              );
            })}
          </nav>

          <p className={cn('shrink-0 border-t border-sidebar-border px-4 py-3 text-xs text-muted-foreground', isSmall && 'lg:invisible')}>
            © {new Date().getFullYear()} Tulsi
          </p>
        </div>
      </aside>
    </>
  );
});
