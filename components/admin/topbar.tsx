'use client';

import { type FormEvent, memo, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Menu, Moon, PanelLeft, Sun, LogOut, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { clearAdminSession } from '@/lib/api-client';
import { cn } from '@/lib/utils';

type Props = { isSmall: boolean; onMenu: () => void; onToggleSmall: () => void };

export const Topbar = memo(function Topbar({ isSmall, onMenu, onToggleSmall }: Props) {
  const { theme, setTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem('admin_email');
    if (stored) setAdminEmail(stored);
  }, []);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const text = searchQuery.trim();
    if (!text) return;
    router.push(`/admin/orders?search=${encodeURIComponent(text)}`);
    setSearchQuery('');
  };

  const initials = useMemo(() => {
    const value = adminEmail || 'Admin';
    return value.trim().charAt(0).toUpperCase();
  }, [adminEmail]);

  return (
    <header
      className={cn('h-16 border-b border-border bg-card fixed right-0 top-0 left-0 flex items-center justify-between gap-3 px-3 sm:px-6 lg:pl-3 z-40', isSmall ? 'lg:left-15' : 'lg:left-60')}
    >
      <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={onMenu}>
        <Menu className="w-5 h-5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="max-lg:hidden"
        aria-label={isSmall ? 'Show full menu' : 'Make menu smaller'}
        title={`${isSmall ? 'Show full menu' : 'Make menu smaller'} (Ctrl+B)`}
        aria-expanded={!isSmall}
        aria-controls="admin-menu"
        onClick={onToggleSmall}
      >
        <PanelLeft className="w-4 h-4" />
      </Button>
      {/* Search */}
      <form role="search" onSubmit={search} className="flex items-center gap-3 flex-1 min-w-0 max-w-xs mr-auto">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search orders..."
            aria-label="Search all orders"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-md bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring"
          />
        </div>
      </form>

      {/* Right items */}
      <div className="flex items-center gap-1 sm:gap-4 sm:ml-6">
        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          aria-label={theme === 'dark' ? 'Use light colours' : 'Use dark colours'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </Button>

        {/* Admin profile dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="gap-2"
              aria-label="My account"
            >
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-semibold">
                {initials}
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href="/admin/settings">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => {
                clearAdminSession();
                router.replace('/admin/login');
              }}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
});
