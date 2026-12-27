'use client';

import { FormEvent, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';

type Step = 'password' | 'scan' | 'codes';

const call = async (path: string, body?: object) => {
  const response = await apiFetch(`${API_BASE_URL}/api/admin-auth/${path}`, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || 'Please try again.');
  return result.data;
};

/** Switches the extra login code from a phone app on or off, for your own login. */
export function TwoStepLogin() {
  const { toast } = useToast();
  const [isOn, setIsOn] = useState<boolean | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [text, setText] = useState('');
  const [secret, setSecret] = useState('');
  const [picture, setPicture] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    call('me').then(({ twoStep }) => setIsOn(Boolean(twoStep))).catch(() => setIsOn(null));
  }, []);

  const open = (next: Step | null) => {
    setText('');
    setStep(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    try {
      if (step === 'scan') {
        const { recoveryCodes: codes } = await call('two-step/confirm', { code: text });
        setRecoveryCodes(codes);
        setIsOn(true);
        open('codes');
      } else if (isOn) {
        await call('two-step/off', { currentPassword: text });
        setIsOn(false);
        open(null);
        toast({ title: 'Two-step login is off' });
      } else {
        const { secret: key, address } = await call('two-step/start', { currentPassword: text });
        setSecret(key);
        setPicture(await QRCode.toDataURL(address, { width: 200, margin: 1 }));
        open('scan');
      }
    } catch (error) {
      toast({ title: 'Not changed', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Two-Step Login</CardTitle>
          <CardDescription>
            {isOn ? 'On. Logging in also needs a code from your phone.' : 'Off. A code from your phone keeps others out, even with your password.'}
          </CardDescription>
        </div>
        <Button variant="outline" disabled={isOn === null} onClick={() => open('password')}>
          {isOn ? 'Turn off' : 'Turn on'}
        </Button>
      </CardHeader>
      <CardContent className="hidden" />

      <Dialog open={step !== null} onOpenChange={(isOpen) => !isOpen && open(null)}>
        <DialogContent>
          {step === 'codes' ? (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>Two-step login is on</DialogTitle>
                <DialogDescription>
                  Write these codes down and keep them safe. Each one lets you log in once when you do not have your phone. They are shown only now.
                </DialogDescription>
              </DialogHeader>
              <ul className="grid grid-cols-2 gap-2 rounded-md border border-border p-4 font-mono text-sm">
                {recoveryCodes.map((code) => <li key={code}>{code}</li>)}
              </ul>
              <DialogFooter>
                <Button onClick={() => open(null)}>I have saved them</Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{isOn ? 'Turn off two-step login' : 'Turn on two-step login'}</DialogTitle>
                <DialogDescription>
                  {step === 'scan'
                    ? 'Scan this picture with an authenticator app, for example Google Authenticator. Then enter the 6 digits it shows.'
                    : 'Enter your password to continue.'}
                </DialogDescription>
              </DialogHeader>
              {step === 'scan' && (
                <div className="text-center text-sm">
                  <img src={picture} alt="QR code for the authenticator app" className="mx-auto" />
                  <p className="mt-2 text-muted-foreground">Or type this key: <span className="break-all font-mono text-foreground">{secret}</span></p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="two-step-input">{step === 'scan' ? 'Code' : 'Current password'}</Label>
                <Input
                  key={step}
                  id="two-step-input"
                  required
                  autoFocus
                  type={step === 'scan' ? 'text' : 'password'}
                  inputMode={step === 'scan' ? 'numeric' : undefined}
                  autoComplete={step === 'scan' ? 'one-time-code' : 'current-password'}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => open(null)}>Cancel</Button>
                <Button type="submit" disabled={isBusy}>{isBusy ? 'Checking...' : 'Continue'}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
