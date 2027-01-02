'use client';

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, Upload } from 'lucide-react';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { showError } from '@/lib/show-error';
import { askFirst } from '@/components/ui/ask-first';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { MyLogin } from '@/components/admin/my-login';
import { PreviewLink } from '@/components/admin/preview-link';
import { TeamLogins } from '@/components/admin/team-logins';
import { TwoStepLogin } from '@/components/admin/two-step-login';
import { useIsOwner } from '@/lib/admin-role';
import { apiFetch } from '@/lib/api-client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;


// Empty until the saved settings are read. Nothing is invented here, because what is shown can be saved.
const initialForm = {
  storeName: '', storeEmail: '', phone: '', supportEmail: '', address: '', cashOrderHours: '', currency: 'EUR', vatNumber: '',
  maintenanceEnabled: false, maintenanceMessage: '', shippingNote: '', homeHeroTextEnabled: false, homeHeroH1Text: '', logoUrl: '',
  smtpEmail: '', smtpPassword: '', smtpHost: '', smtpPort: '', smtpSecure: false
};

/** The words for each field in the question before saving. */
const NAMES: Partial<Record<keyof typeof initialForm, string>> = {
  storeName: 'Store name', storeEmail: 'Store email', phone: 'Contact number', supportEmail: 'Support email', address: 'Store address', cashOrderHours: 'Cancelling of cash orders', currency: 'Currency', vatNumber: 'VAT number',
  maintenanceEnabled: 'Maintenance mode', maintenanceMessage: 'Maintenance message', shippingNote: 'Delivery note', homeHeroH1Text: 'Homepage headline', smtpEmail: 'SMTP email', smtpPassword: 'SMTP password', smtpHost: 'SMTP host', smtpPort: 'SMTP port', smtpSecure: 'Secure SMTP'
};

type TextKey = { [Key in keyof typeof initialForm]: (typeof initialForm)[Key] extends string ? Key : never }[keyof typeof initialForm];

const SECTIONS = [
  ['store', 'Store'], ['logo', 'Logo'], ['tax', 'VAT and currency'], ['orders', 'Cash orders'], ['delivery', 'Delivery note'], ['homepage', 'Homepage headline'], ['email', 'Email'], ['logins', 'Logins'], ['maintenance', 'Maintenance mode']
] as const;

/** Jumps to a part of the page, and shows which part is in view. */
function SectionLinks() {
  const [current, setCurrent] = useState<string>(SECTIONS[0][0]);
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      const top = entries.find((entry) => entry.isIntersecting);
      if (top) setCurrent(top.target.id);
    }, { rootMargin: '-20% 0px -65% 0px' });
    for (const [id] of SECTIONS) {
      const section = document.getElementById(id);
      if (section) seen.observe(section);
    }
    return () => seen.disconnect();
  }, []);
  return (
    <nav aria-label="Settings" className="sticky top-36 hidden lg:block">
      <ul className="space-y-0.5 border-l border-border">
        {SECTIONS.map(([id, name]) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={current === id ? 'true' : undefined} className={cn('-ml-px block border-l-2 py-1.5 pl-3 text-[13px] transition-colors', current === id ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>{name}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Section({ id, title, text, action, children }: { id: string; title: string; text: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-36 rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{text}</p>
        </div>
        {action}
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="grid gap-1.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4">
      <label htmlFor={id} className="text-[13px] font-medium sm:pt-2">{label}</label>
      <div className="flex min-h-9 flex-wrap items-center gap-3">{children(id)}{hint && <span className="text-xs text-muted-foreground">{hint}</span>}</div>
    </div>
  );
}

export default function SettingsPage() {
  return useIsOwner() ? <ShopSettings /> : <StaffSettings />;
}

function StaffSettings() {
  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Only the shop owner can change the shop settings.</p>
      </div>
      <MyLogin />
      <TwoStepLogin />
    </div>
  );
}

function ShopSettings() {
  const { toast } = useToast();
  const [form, setForm] = useState(initialForm);
  const [initialValues, setInitialValues] = useState(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditingStoreInfo, setIsEditingStoreInfo] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [showMaintenanceConfirm, setShowMaintenanceConfirm] = useState(false);
  const [pendingMaintenanceValue, setPendingMaintenanceValue] = useState<
    boolean | null
  >(null);
  const [isSavingSmtp, setIsSavingSmtp] = useState(false);
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(initialValues),
    [form, initialValues]
  );

  const initials = useMemo(() => {
    const parts = form.storeName.trim().split(' ').filter(Boolean);
    if (parts.length === 0) return 'T';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }, [form.storeName]);

  const handleChange = (key: keyof typeof initialForm, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleMaintenanceToggle = (checked: boolean) => {
    if (checked === form.maintenanceEnabled) return;
    setPendingMaintenanceValue(checked);
    setShowMaintenanceConfirm(true);
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setIsLoading(true);
        const response = await apiFetch(`${API_BASE_URL}/api/settings`);
        const result = await response.json();
        if (!result.success || !result.data) {
          throw new Error(result.error || 'Failed to load settings');
        }
        const data = result.data;
          const next = {
            storeName: data.store_name ?? initialForm.storeName,
            storeEmail: data.store_email ?? initialForm.storeEmail,
            supportEmail: data.support_email ?? initialForm.supportEmail,
            phone: data.phone ?? initialForm.phone,
            address: data.address ?? initialForm.address,
            cashOrderHours: data.cash_order_hours ? String(data.cash_order_hours) : '',
            currency: data.currency_code ?? initialForm.currency,
            vatNumber: data.vat_number ?? initialForm.vatNumber,
            maintenanceEnabled: Boolean(data.maintenance_enabled),
            maintenanceMessage: data.maintenance_message ?? initialForm.maintenanceMessage,
            shippingNote: data.shipping_note ?? initialForm.shippingNote,
            homeHeroTextEnabled: Boolean(data.home_hero_text_enabled),
            homeHeroH1Text: data.home_hero_h1_text ?? '',
            logoUrl: data.logo_url ?? '',
            smtpEmail: data.smtp_email ?? '',
            smtpPassword: data.smtp_password ?? '',
            smtpHost: data.smtp_host ?? '',
            smtpPort: data.smtp_port !== null && data.smtp_port !== undefined ? String(data.smtp_port) : '',
            smtpSecure: Boolean(data.smtp_secure)
        };
        setForm(next);
        setInitialValues(next);
      } catch (error: any) {
        toast({
          title: 'Failed to load settings',
          description: error?.message || 'Please try again later.',
          variant: 'destructive'
        });
      } finally {
        setIsLoading(false);
      }
    };
    fetchSettings();
  }, [toast]);

  const handleSave = async () => {
    const nextForm = form;
    const changed = (Object.keys(NAMES) as (keyof typeof NAMES)[]).filter((key) => form[key] !== initialValues[key]).map((key) => NAMES[key] || key);
    const isClosing = form.maintenanceEnabled && !initialValues.maintenanceEnabled;
    if (!(await askFirst({
      title: isClosing ? 'Close the shop for visitors?' : 'Save these settings?', text: isClosing ? 'Nobody can order until you open it again.' : 'They work in the shop at once.',
      changes: changed, yes: isClosing ? 'Close the shop' : 'Save changes', isDanger: isClosing
    }))) return false;
    try {
      const payload = {
        store_name: nextForm.storeName,
        store_email: nextForm.storeEmail,
        support_email: nextForm.supportEmail,
        phone: nextForm.phone,
        address: nextForm.address,
        cash_order_hours: nextForm.cashOrderHours ? Number(nextForm.cashOrderHours) : null,
        currency_code: nextForm.currency,
        vat_number: nextForm.vatNumber || null,
        maintenance_enabled: nextForm.maintenanceEnabled,
        maintenance_message: nextForm.maintenanceMessage,
        shipping_note: nextForm.shippingNote,
        home_hero_text_enabled: nextForm.homeHeroTextEnabled,
        home_hero_h1_text: nextForm.homeHeroH1Text,
        logo_url: nextForm.logoUrl || null,
        smtp_email: nextForm.smtpEmail || null,
        smtp_password: nextForm.smtpPassword || null,
        smtp_host: nextForm.smtpHost || null,
        smtp_port: nextForm.smtpPort ? Number(nextForm.smtpPort) : null,
        smtp_secure: nextForm.smtpSecure
      };
      const response = await apiFetch(`${API_BASE_URL}/api/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Save failed');
      setInitialValues(nextForm);
      toast({
        title: 'Settings saved',
        description: 'Your store preferences were updated successfully.'
      });
      return true;
    } catch (error: any) {
      toast({
        title: 'Save failed',
        description: error?.message || 'Please try again.',
        variant: 'destructive'
      });
      return false;
    }
  };

  /** Saves one thing at once. What is typed in the other fields stays unsaved until "Save Changes". */
  const saveOne = async (change: Partial<typeof initialForm>, body: object, done: string) => {
    try {
      const response = await apiFetch(`${API_BASE_URL}/api/settings`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'The server refused this.');
      setForm((old) => ({ ...old, ...change }));
      setInitialValues((old) => ({ ...old, ...change }));
      toast({ title: done });
    } catch (problem) {
      showError('Not saved', problem);
    }
  };

  const handleSmtpSave = async () => {
    try {
      setIsSavingSmtp(true);
      const payload = {
        smtp_email: form.smtpEmail || null,
        smtp_password: form.smtpPassword || null,
        smtp_host: form.smtpHost || null,
        smtp_port: form.smtpPort ? Number(form.smtpPort) : null,
        smtp_secure: form.smtpSecure
      };
      const response = await apiFetch(`${API_BASE_URL}/api/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'SMTP save failed');
      setInitialValues((prev) => ({
        ...prev,
        smtpEmail: form.smtpEmail,
        smtpPassword: form.smtpPassword,
        smtpHost: form.smtpHost,
        smtpPort: form.smtpPort,
        smtpSecure: form.smtpSecure
      }));
      toast({
        title: 'SMTP saved',
        description: 'SMTP settings were saved successfully.'
      });
    } catch (error: any) {
      toast({
        title: 'SMTP save failed',
        description: error?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsSavingSmtp(false);
    }
  };

  const handleSmtpTest = async () => {
    try {
      setIsTestingSmtp(true);
      const payload = {
        smtp_email: form.smtpEmail || null,
        smtp_password: form.smtpPassword || null,
        smtp_host: form.smtpHost || null,
        smtp_port: form.smtpPort ? Number(form.smtpPort) : null,
        smtp_secure: form.smtpSecure,
        to_email: form.supportEmail || form.smtpEmail || null
      };
      const response = await apiFetch(`${API_BASE_URL}/api/settings/test-smtp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'SMTP test failed');
      toast({
        title: 'Test email sent',
        description: `SMTP test email sent to ${result?.data?.to || payload.to_email}.`
      });
    } catch (error: any) {
      toast({
        title: 'SMTP test failed',
        description: error?.message || 'Please verify host, port, and credentials.',
        variant: 'destructive'
      });
    } finally {
      setIsTestingSmtp(false);
    }
  };

  const handleHomeHeroToggle = async (checked: boolean) => {
    await saveOne({ homeHeroTextEnabled: checked }, { home_hero_text_enabled: checked }, checked ? 'The headline is shown' : 'The headline is hidden');
  };

  const handleStoreInfoSave = async () => {
    const ok = await handleSave();
    if (ok) setIsEditingStoreInfo(false);
  };

  const handleReset = () => {
    setForm(initialValues);
    toast({
      title: 'Changes discarded',
      description: 'Settings were restored to the last saved state.'
    });
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toast({
        title: 'File too large',
        description: 'Please upload an image smaller than 2 MB.',
        variant: 'destructive'
      });
      event.currentTarget.value = '';
      return;
    }
    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);
      formData.append('contentType', file.type);
      formData.append('folder', 'settings/logo');

      const response = await apiFetch(`${API_BASE_URL}/api/storage`, {
        method: 'POST',
        body: formData,
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Upload failed');

      await saveOne({ logoUrl: result.data.publicUrl }, { logo_url: result.data.publicUrl }, 'Logo updated');
    } catch (error: any) {
      toast({
        title: 'Logo upload failed',
        description: error?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsUploadingLogo(false);
      if (event.currentTarget) {
        event.currentTarget.value = '';
      }
    }
  };

  const text = (key: TextKey, label: string, more: React.ComponentProps<'input'> = {}) => (
    <Row label={label}>
      {(id) => <Input id={id} value={form[key]} onChange={(event) => handleChange(key, event.target.value)} disabled={isLoading} {...more} />}
    </Row>
  );
  const locked = isLoading || !isEditingStoreInfo;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="sticky top-16 z-20 -mx-4 -mt-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:-mx-6 sm:-mt-6 sm:px-6">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">Settings</h1>
        <div className="flex items-center gap-2">
          {isDirty && <span className="mr-1 text-[13px] text-muted-foreground">Not saved yet</span>}
          <Button variant="outline" onClick={handleReset} disabled={!isDirty || isLoading}>Reset</Button>
          <Button onClick={() => handleSave()} disabled={!isDirty || isLoading}>Save Changes</Button>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[180px_minmax(0,1fr)]">
        <SectionLinks />
        <div className="min-w-0 space-y-6">
          <Section
            id="store" title="Store" text="Shown on invoices, in emails and on the contact page."
            action={isEditingStoreInfo ? (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setForm(initialValues); setIsEditingStoreInfo(false); }} disabled={isLoading}>Cancel</Button>
                <Button size="sm" onClick={handleStoreInfoSave} disabled={!isDirty || isLoading}>Save</Button>
              </div>
            ) : <Button size="sm" variant="outline" onClick={() => setIsEditingStoreInfo(true)} disabled={isLoading}>Edit</Button>}
          >
            {text('storeName', 'Store Name', { disabled: locked })}
            {text('storeEmail', 'Store Email', { type: 'email', disabled: locked })}
            {text('supportEmail', 'Support Email', { type: 'email', disabled: locked })}
            {text('phone', 'Contact Number', { type: 'tel', disabled: locked })}
            <Row label="Store Address">{(id) => <Textarea id={id} rows={3} value={form.address} onChange={(event) => handleChange('address', event.target.value)} disabled={locked} />}</Row>
          </Section>

          <Section id="logo" title="Logo" text="Shown in the shop and on invoices.">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex size-16 items-center justify-center overflow-hidden rounded-lg border border-border bg-white text-lg font-semibold text-zinc-900">
                {form.logoUrl ? <img src={form.logoUrl} alt="Store logo" className="size-full object-contain" /> : initials}
              </div>
              <div>
                <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input px-4 text-sm font-medium hover:bg-secondary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                  <Upload className="size-4" aria-hidden />
                  {isUploadingLogo ? 'Uploading...' : 'Upload new logo'}
                  <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={isLoading || isUploadingLogo} onChange={handleLogoUpload} />
                </label>
                <p className="mt-1.5 text-xs text-muted-foreground">PNG or WebP, 512 × 512, up to 2 MB. Saved at once.</p>
              </div>
            </div>
          </Section>

          <Section id="tax" title="VAT and currency" text="Used at checkout and on invoices.">
            <Row label="VAT rates">{(id) => <Button id={id} type="button" variant="outline" size="sm" asChild><Link href="/admin/vat-rates">Open VAT Rates</Link></Button>}</Row>
            {text('vatNumber', 'Store VAT Number', { placeholder: 'BE0123456789' })}
            <Row label="Default Currency">
              {(id) => (
                <Select value={form.currency} onValueChange={(value) => value && handleChange('currency', value)}>
                  <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Select currency" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EUR">Euro (€)</SelectItem>
                    <SelectItem value="USD">US Dollar ($)</SelectItem>
                    <SelectItem value="GBP">British Pound (£)</SelectItem>
                    <SelectItem value="INR">Indian Rupee (₹)</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </Row>
          </Section>

          <Section id="orders" title="Cash orders" text="An order that is paid at the door keeps its products apart until you confirm or cancel it.">
            <Row label="Cancel after (hours)" hint="Only orders you did not confirm. Empty means never.">
              {(id) => <Input id={id} type="number" min={1} max={720} step={1} placeholder="Never" value={form.cashOrderHours} onChange={(event) => handleChange('cashOrderHours', event.target.value)} disabled={isLoading} />}
            </Row>
          </Section>

          <Section id="delivery" title="Delivery note" text="Shown after ordering and on receipts.">
            <Row label="Note">{(id) => <Textarea id={id} rows={3} value={form.shippingNote} onChange={(event) => handleChange('shippingNote', event.target.value)} disabled={isLoading} />}</Row>
          </Section>

          <Section id="homepage" title="Homepage headline" text="A line of text above the big pictures.">
            <Row label="Show hero headline" hint="Saved at once.">
              {(id) => <Switch id={id} checked={form.homeHeroTextEnabled} onCheckedChange={handleHomeHeroToggle} disabled={isLoading} />}
            </Row>
            <Row label="Headline text">{(id) => <Textarea id={id} rows={2} value={form.homeHeroH1Text} onChange={(event) => handleChange('homeHeroH1Text', event.target.value)} disabled={isLoading || !form.homeHeroTextEnabled} />}</Row>
          </Section>

          <Section id="email" title="Email" text="The mail server that sends order emails.">
            {text('smtpEmail', 'SMTP Email', { type: 'email' })}
            {text('smtpPassword', 'SMTP Password', { type: 'password', autoComplete: 'new-password', placeholder: 'Leave empty to keep the saved one' })}
            {text('smtpHost', 'SMTP Host')}
            {text('smtpPort', 'SMTP Port', { type: 'number' })}
            <Row label="Use secure SMTP (SSL/TLS)">{(id) => <Switch id={id} checked={form.smtpSecure} onCheckedChange={(checked) => handleChange('smtpSecure', checked)} disabled={isLoading} />}</Row>
            <div className="flex flex-wrap gap-2 sm:pl-[calc(180px+1rem)]">
              <Button variant="outline" onClick={handleSmtpSave} disabled={isLoading || isSavingSmtp || isTestingSmtp}>{isSavingSmtp ? 'Saving SMTP...' : 'Save SMTP'}</Button>
              <Button variant="outline" onClick={handleSmtpTest} disabled={isLoading || isSavingSmtp || isTestingSmtp}>{isTestingSmtp ? 'Sending Test...' : 'Test SMTP'}</Button>
            </div>
          </Section>

          <div id="logins" className="scroll-mt-36 space-y-6">
            <MyLogin />
            <TwoStepLogin />
            <TeamLogins />
          </div>

          <Section
            id="maintenance" title="Maintenance mode" text="Closes the shop for visitors while you work on it."
            action={!isLoading && <StatusBadge tone={form.maintenanceEnabled ? 'warning' : 'success'}>{form.maintenanceEnabled ? 'Shop closed' : 'Shop open'}</StatusBadge>}
          >
            <Row label="Enable maintenance mode" hint="Works after you press Save Changes.">
              {(id) => <Switch id={id} checked={form.maintenanceEnabled} onCheckedChange={handleMaintenanceToggle} disabled={isLoading} />}
            </Row>
            <Row label="Maintenance message">{(id) => <Textarea id={id} rows={3} value={form.maintenanceMessage} onChange={(event) => handleChange('maintenanceMessage', event.target.value)} disabled={isLoading} />}</Row>
            <Row label="See the closed shop">{() => <PreviewLink />}</Row>
          </Section>
        </div>
      </div>
    <Dialog open={showMaintenanceConfirm} onOpenChange={setShowMaintenanceConfirm}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {pendingMaintenanceValue ? 'Enable maintenance mode?' : 'Disable maintenance mode?'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-start gap-3 rounded-lg border tone-warning p-4">
            <AlertTriangle className="h-5 w-5 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium">
                {pendingMaintenanceValue ? 'This will take the storefront offline.' : 'This will bring the storefront back online.'}
              </p>
              <p className="text-foreground">
                {pendingMaintenanceValue
                  ? 'Customers will see the maintenance screen until you disable it.'
                  : 'Customers will regain access immediately.'}
              </p>
            </div>
          </div>
          <div className="text-sm text-muted-foreground">
            {pendingMaintenanceValue
              ? 'You can disable it anytime from this page.'
              : 'Orders, browsing, and checkout will resume as normal.'}
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setShowMaintenanceConfirm(false);
              setPendingMaintenanceValue(null);
            }}
          >
            Cancel
          </Button>
          <Button
            variant={pendingMaintenanceValue ? 'destructive' : 'default'}
            onClick={() => {
              if (pendingMaintenanceValue !== null) {
                handleChange('maintenanceEnabled', pendingMaintenanceValue);
              }
              setShowMaintenanceConfirm(false);
              setPendingMaintenanceValue(null);
            }}
          >
            {pendingMaintenanceValue ? 'Enable' : 'Disable'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </div>
  );
}
