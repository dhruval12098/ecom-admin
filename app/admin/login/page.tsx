'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, Leaf, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { saveAdminRole } from '@/lib/admin-role';
import { API_BASE_URL } from '@/lib/api-client';

const FIELD = 'h-11 bg-card';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin-auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(needsCode ? { code } : {}) })
      });
      const result = await response.json();
      if (result?.code === 'two_step' && !needsCode) {
        setNeedsCode(true);
        setIsLoading(false);
        return;
      }
      if (!response.ok || !result?.success) throw new Error(result?.error || 'Invalid credentials');
      const { token, admin } = result.data || {};
      if (!token) throw new Error('Missing token');
      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_email', admin?.email || email);
      saveAdminRole(admin?.role);
      // The button stays busy until the dashboard is there.
      router.push('/admin/dashboard');
    } catch (problem) {
      const isOffline = problem instanceof TypeError;
      setError(isOffline ? 'The server cannot be reached. Check your internet and try again.' : problem instanceof Error ? problem.message : 'Login failed');
      setIsLoading(false);
    }
  };

  const goBack = () => {
    setNeedsCode(false);
    setCode('');
    setError('');
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 text-foreground">
      <main className="mx-auto flex w-full max-w-[22rem] flex-1 flex-col justify-center py-12">
        <div className="mb-10 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Leaf className="size-5" aria-hidden /></span>
          <span className="text-[15px] font-semibold tracking-tight">Tulsi Admin</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">{needsCode ? 'Enter your code' : 'Sign in'}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {needsCode ? 'Open the authenticator app on your phone.' : 'Welcome back. Use your admin account.'}
        </p>

        <form onSubmit={submit} className="mt-8 space-y-5">
          {error && <p role="alert" className="tone-danger rounded-md border px-3 py-2.5 text-sm">{error}</p>}

          {needsCode ? (
            <div className="space-y-2">
              <Label htmlFor="code">Code from your authenticator app</Label>
              <Input
                id="code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="one-time-code"
                autoFocus
                required
                className={`${FIELD} tracking-widest`}
              />
              <p className="text-xs text-muted-foreground">No phone? Use one of your recovery codes.</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type={process.env.NEXT_PUBLIC_LOCAL_LOGIN ? 'text' : 'email'}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className={FIELD}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={isPasswordShown ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className={`${FIELD} pr-11`}
                  />
                  <button
                    type="button"
                    aria-label={isPasswordShown ? 'Hide password' : 'Show password'}
                    onClick={() => setIsPasswordShown(!isPasswordShown)}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {isPasswordShown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          <Button type="submit" disabled={isLoading} className="h-11 w-full">
            {isLoading && <Loader2 className="animate-spin" aria-hidden />}
            {isLoading ? 'Signing in…' : 'Sign in'}
          </Button>
          {needsCode && <Button type="button" variant="ghost" className="w-full text-muted-foreground" onClick={goBack}><ArrowLeft /> Back</Button>}
        </form>
      </main>
      <footer className="pb-6 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Tulsi</footer>
    </div>
  );
}
