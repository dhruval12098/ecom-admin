'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { MIN_PASSWORD, PASSWORD_HINT } from '@/components/admin/my-login';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import type { AdminRole } from '@/lib/admin-role';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';

type Login = { id: number; email: string; role: AdminRole; two_step_on: boolean };
type Draft = { id?: number; email: string; role: AdminRole; password: string; two_step_on?: boolean; twoStepOff?: boolean };

const NEW_LOGIN: Draft = { email: '', role: 'staff', password: '' };

const send = async (method: string, path = '', body?: object) => {
  const response = await apiFetch(`${API_BASE_URL}/api/admin-users${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || 'Please try again.');
  return result.data;
};

/** The owner adds, changes and removes the logins of other people. */
export function TeamLogins() {
  const { toast } = useToast();
  const [logins, setLogins] = useState<Login[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [myEmail, setMyEmail] = useState('');

  const showError = useCallback(
    (error: unknown) =>
      toast({ title: 'Not saved', description: error instanceof Error ? error.message : undefined, variant: 'destructive' }),
    [toast]
  );
  const load = useCallback(() => send('GET').then(setLogins).catch(showError), [showError]);

  useEffect(() => {
    setMyEmail(localStorage.getItem('admin_email') || '');
    load();
  }, [load]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const { id, email, role, password, twoStepOff } = draft;
    const before = logins.find((login) => login.id === id);
    setIsSaving(true);
    try {
      if (before) {
        await send('PUT', `/${id}`, {
          ...(role === before.role ? {} : { role }),
          ...(password ? { password } : {}),
          ...(twoStepOff ? { twoStepOff } : {})
        });
      } else {
        await send('POST', '', { email, role, password });
      }
      setDraft(null);
      toast({ title: before ? 'Login changed' : 'Login added', description: email });
      await load();
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (login: Login) => {
    try {
      await send('DELETE', `/${login.id}`);
      toast({ title: 'Login removed', description: login.email });
      await load();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Team Logins</CardTitle>
          <CardDescription>Staff cannot give refunds or change settings, shipping or logins.</CardDescription>
        </div>
        <Button variant="outline" onClick={() => setDraft(NEW_LOGIN)}>
          <UserPlus className="h-4 w-4 mr-2" />
          Add
        </Button>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {logins.map((login) => (
          <div key={login.id} className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-foreground">{login.email}</p>
              <p className="text-muted-foreground">
                {login.role === 'owner' ? 'Owner' : 'Staff'}
                {login.two_step_on && ', two-step login'}
                {login.email === myEmail && ' (you)'}
              </p>
            </div>
            {login.email !== myEmail && (
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="sm" onClick={() => setDraft({ ...login, password: '' })}>
                  Change
                </Button>
                <ConfirmDialog
                  title={`Remove ${login.email}?`}
                  description="This person is logged out and can no longer log in."
                  confirmText="Yes, remove"
                  confirmVariant="destructive"
                  onConfirm={() => remove(login)}
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${login.email}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  }
                />
              </div>
            )}
          </div>
        ))}
      </CardContent>

      <Dialog open={draft !== null} onOpenChange={(isOpen) => !isOpen && setDraft(null)}>
        <DialogContent>
          {draft && (
            <form onSubmit={save} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{draft.id ? 'Change login' : 'Add a login'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="team-email">Email</Label>
                <Input
                  id="team-email"
                  type="email"
                  required
                  autoComplete="off"
                  disabled={Boolean(draft.id)}
                  value={draft.email}
                  onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="team-role">Role</Label>
                <Select value={draft.role} onValueChange={(role: AdminRole) => setDraft({ ...draft, role })}>
                  <SelectTrigger id="team-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staff">Staff: daily work</SelectItem>
                    <SelectItem value="owner">Owner: everything</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="team-password">{draft.id ? 'New password (leave empty to keep it)' : 'Password'}</Label>
                <Input
                  id="team-password"
                  type="password"
                  required={!draft.id}
                  minLength={MIN_PASSWORD}
                  autoComplete="new-password"
                  placeholder={PASSWORD_HINT}
                  value={draft.password}
                  onChange={(event) => setDraft({ ...draft, password: event.target.value })}
                />
              </div>
              {draft.two_step_on && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.twoStepOff)}
                    onChange={(event) => setDraft({ ...draft, twoStepOff: event.target.checked })}
                  />
                  Turn off two-step login (this person lost their phone)
                </label>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? 'Saving...' : 'Save'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
