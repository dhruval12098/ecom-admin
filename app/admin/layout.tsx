'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AdminLayout } from '@/components/admin/admin-layout';

/** One menu and top bar for all pages. They stay in place while you go from page to page. */
export default function Layout({ children }: { children: ReactNode }) {
  return usePathname() === '/admin/login' ? children : <AdminLayout>{children}</AdminLayout>;
}
