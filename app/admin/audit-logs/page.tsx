'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';

type Activity = { id: number; admin_email: string; action: string; subject: string; details: string | null; created_at: string };
type Problem = { key: string; title: string; details: string | null; times: number; last_at: string };

const PAGE_SIZE = 50;
const COLORS: Record<string, string> = {
  Added: 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400',
  Deleted: 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400',
  Changed: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400',
  Refunded: 'bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-400'
};
const OTHER_COLOR = 'bg-gray-50 text-gray-700 dark:bg-gray-900/20 dark:text-gray-400';

const showTime = (time: string) => new Date(time).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

const load = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await apiFetch(`${API_BASE_URL}/api/monitor/${path}`, init);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || 'Please try again.');
  return result.data;
};

// A cell that starts with one of these signs would run as a formula in Excel.
const csvCell = (value: string | null) => `"${(value ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
const downloadCsv = (logs: Activity[]) => {
  const lines = logs.map((log) => [showTime(log.created_at), log.admin_email, log.action, log.subject, log.details].map(csvCell).join(','));
  const url = URL.createObjectURL(new Blob([['Time,User,Action,What,Details', ...lines].join('\n')], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'activity-log.csv' }).click();
  URL.revokeObjectURL(url);
};

export default function AuditLogsPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState<Activity[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const showError = useCallback(
    (error: unknown) =>
      toast({ title: 'Could not load', description: error instanceof Error ? error.message : undefined, variant: 'destructive' }),
    [toast]
  );
  const loadMore = useCallback(async (offset: number) => {
    setIsLoading(true);
    try {
      const next = await load<Activity[]>(`activity?limit=${PAGE_SIZE}&offset=${offset}`);
      setLogs((current) => (offset ? [...current, ...next] : next));
      setHasMore(next.length === PAGE_SIZE);
    } catch (error) {
      showError(error);
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    loadMore(0);
    load<Problem[]>('problems').then(setProblems).catch(showError);
  }, [loadMore, showError]);

  const closeProblem = async ({ key }: Problem) => {
    try {
      await load('problems', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
      setProblems((current) => current.filter((problem) => problem.key !== key));
    } catch (error) {
      showError(error);
    }
  };

  const words = search.trim().toLowerCase();
  const shown = logs.filter((log) => [log.admin_email, log.action, log.subject, log.details].join(' ').toLowerCase().includes(words));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Activity Logs</h1>
          <p className="text-muted-foreground text-sm mt-1">Track all admin actions and changes</p>
        </div>
        <Button className="gap-2" onClick={() => downloadCsv(shown)} disabled={!shown.length}>
          <Download className="w-4 h-4" />
          Export
        </Button>
      </div>

      {problems.length > 0 && (
        <section aria-label="Problems" className="rounded-lg border border-amber-300 bg-amber-50 p-4 dark:bg-amber-900/20">
          <h2 className="flex items-center gap-2 font-semibold text-foreground">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            Needs attention
          </h2>
          <ul className="mt-3 space-y-3 text-sm">
            {problems.map((problem) => (
              <li key={problem.key} className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium text-foreground">{problem.title}</p>
                  <p className="text-muted-foreground">
                    {problem.details} ({problem.times}×, last {showTime(problem.last_at)})
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => closeProblem(problem)}>
                  Done
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          aria-label="Search logs"
          placeholder="Search logs..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full pl-9 pr-4 py-2 rounded-md bg-card border border-border focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="bg-card border border-border rounded-lg overflow-x-auto shadow-sm">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              {['Action', 'User', 'What', 'Details', 'Time'].map((title) => (
                <th key={title} className="px-6 py-3 text-left text-xs font-semibold text-foreground">{title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((log) => (
              <tr key={log.id} className="border-b border-border hover:bg-muted/30 transition text-sm">
                <td className="px-6 py-4"><Badge className={COLORS[log.action] || OTHER_COLOR}>{log.action}</Badge></td>
                <td className="px-6 py-4 font-medium text-foreground">{log.admin_email}</td>
                <td className="px-6 py-4 text-foreground">{log.subject}</td>
                <td className="px-6 py-4 text-muted-foreground">{log.details}</td>
                <td className="px-6 py-4 whitespace-nowrap text-foreground">{showTime(log.created_at)}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-sm text-muted-foreground">
                  {isLoading ? 'Loading...' : 'Nothing found'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <Button variant="outline" disabled={isLoading} onClick={() => loadMore(logs.length)}>
          {isLoading ? 'Loading...' : 'Load more'}
        </Button>
      )}
    </div>
  );
}
