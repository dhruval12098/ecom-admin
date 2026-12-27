'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Building2, Upload, Truck, Receipt, Mail, Phone, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MyLogin } from '@/components/admin/my-login';
import { TeamLogins } from '@/components/admin/team-logins';
import { TwoStepLogin } from '@/components/admin/two-step-login';
import { useIsOwner } from '@/lib/admin-role';
import { apiFetch } from '@/lib/api-client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;


    const initialForm = {
      storeName: 'Tulsi Indian Grocery Store',
      storeEmail: 'contact@tulsiindiangrocerystore.com',
    phone: '+91 98765 43210',
    supportEmail: 'support@tulsiindiangrocerystore.com',
    address: '221B Baker Street, London',
    taxRate: '5',
    currency: 'EUR',
    vatNumber: '',
    maintenanceEnabled: false,
    maintenanceMessage: 'We are performing scheduled maintenance. Please check back soon.',
    shippingNote: 'Standard delivery within 2-3 business days.',
    homeHeroTextEnabled: false,
    homeHeroH1Text: '',
    logoUrl: '',
    smtpEmail: '',
    smtpPassword: '',
    smtpHost: '',
    smtpPort: '',
    smtpSecure: false
};

export default function SettingsPage() {
  return useIsOwner() ? <ShopSettings /> : <StaffSettings />;
}

function StaffSettings() {
  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-foreground">Settings</h1>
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
  const [showSmtpDetails, setShowSmtpDetails] = useState(true);
  const [isSavingSmtp, setIsSavingSmtp] = useState(false);
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(initialValues),
    [form, initialValues]
  );

  const initials = useMemo(() => {
    const parts = form.storeName.trim().split(' ').filter(Boolean);
    if (parts.length === 0) return 'FH';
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
            taxRate: data.tax_rate !== null && data.tax_rate !== undefined ? String(data.tax_rate) : initialForm.taxRate,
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

  const handleSave = async (nextForm = form) => {
    try {
      const payload = {
        store_name: nextForm.storeName,
        store_email: nextForm.storeEmail,
        support_email: nextForm.supportEmail,
        phone: nextForm.phone,
        address: nextForm.address,
        tax_rate: nextForm.taxRate ? Number(nextForm.taxRate) : null,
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
    const next = { ...form, homeHeroTextEnabled: checked };
    setForm(next);
    await handleSave(next);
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

      const next = { ...form, logoUrl: result.data.publicUrl };
      setForm(next);
      const ok = await handleSave(next);
      if (ok) {
        toast({ title: 'Logo updated', description: 'Logo saved successfully.' });
      }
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Settings</h1>
          <p className="text-muted-foreground text-sm mt-1">Configure your store, billing, and operational preferences</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleReset} disabled={!isDirty || isLoading}>
            Reset
          </Button>
          <Button onClick={() => handleSave()} disabled={!isDirty || isLoading}>
            Save Changes
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6">
        {/* Main Column */}
        <div className="space-y-6">
          <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    Store Information
                  </CardTitle>
                  <CardDescription>Core contact details shown on invoices and customer emails.</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {!isEditingStoreInfo ? (
                    <Button variant="outline" onClick={() => setIsEditingStoreInfo(true)} disabled={isLoading}>
                      Edit
                    </Button>
                  ) : (
                    <>
                      <Button variant="outline" onClick={() => {
                        setForm(initialValues);
                        setIsEditingStoreInfo(false);
                      }} disabled={isLoading}>
                        Cancel
                      </Button>
                      <Button onClick={handleStoreInfoSave} disabled={!isDirty || isLoading}>
                        Save
                      </Button>
                    </>
                  )}
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="store-name" className="block text-sm font-medium text-foreground mb-2">Store Name</label>
                  <Input id="store-name"
                    value={form.storeName ?? ''}
                    onChange={(e) => handleChange('storeName', e.target.value)}
                      placeholder="Tulsi Indian Grocery Store"
                    disabled={isLoading || !isEditingStoreInfo}
                  />
                </div>
                <div>
                  <label htmlFor="store-email" className="block text-sm font-medium text-foreground mb-2">Store Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input id="store-email"
                      value={form.storeEmail ?? ''}
                      onChange={(e) => handleChange('storeEmail', e.target.value)}
                      type="email"
                        placeholder="contact@tulsiindiangrocerystore.com"
                      className="pl-9"
                      disabled={isLoading || !isEditingStoreInfo}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="support-email" className="block text-sm font-medium text-foreground mb-2">Support Email</label>
                  <Input id="support-email"
                    value={form.supportEmail ?? ''}
                    onChange={(e) => handleChange('supportEmail', e.target.value)}
                    type="email"
                    placeholder="support@tulsiindiangrocerystore.com"
                    disabled={isLoading || !isEditingStoreInfo}
                  />
                </div>
                <div>
                  <label htmlFor="contact-number" className="block text-sm font-medium text-foreground mb-2">Contact Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input id="contact-number"
                      value={form.phone ?? ''}
                      onChange={(e) => handleChange('phone', e.target.value)}
                      placeholder="+91 98765 43210"
                      className="pl-9"
                      disabled={isLoading || !isEditingStoreInfo}
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="store-address" className="block text-sm font-medium text-foreground mb-2">Store Address</label>
                  <Textarea id="store-address"
                    value={form.address ?? ''}
                    onChange={(e) => handleChange('address', e.target.value)}
                    rows={3}
                    placeholder="Street, City, Country"
                    disabled={isLoading || !isEditingStoreInfo}
                  />
                </div>
              </CardContent>
            </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" />
                Tax & Currency
              </CardTitle>
              <CardDescription>Pricing defaults used across checkout and invoices.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="gst-tax-rate" className="block text-sm font-medium text-foreground mb-2">GST Tax Rate (%)</label>
                <Input id="gst-tax-rate"
                  value={form.taxRate}
                  onChange={(e) => handleChange('taxRate', e.target.value)}
                  type="number"
                  placeholder="5"
                  disabled={isLoading}
                />
              </div>
              <div>
                <label htmlFor="store-vat-number" className="block text-sm font-medium text-foreground mb-2">Store VAT Number</label>
                <Input id="store-vat-number"
                  value={form.vatNumber ?? ''}
                  onChange={(e) => handleChange('vatNumber', e.target.value)}
                  placeholder="BE1025098473"
                  disabled={isLoading}
                />
              </div>
              <div>
                <label htmlFor="default-currency" className="block text-sm font-medium text-foreground mb-2">Default Currency</label>
                <Select value={form.currency} onValueChange={(value) => handleChange('currency', value)}>
                  <SelectTrigger id="default-currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EUR">Euro (€)</SelectItem>
                    <SelectItem value="USD">US Dollar ($)</SelectItem>
                    <SelectItem value="GBP">British Pound (£)</SelectItem>
                    <SelectItem value="INR">Indian Rupee (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                Shipping Notes
              </CardTitle>
              <CardDescription>Displayed on the checkout confirmation and receipts.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={form.shippingNote}
                onChange={(e) => handleChange('shippingNote', e.target.value)}
                rows={3}
                placeholder="Add delivery expectations or internal notes..."
                disabled={isLoading}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" />
                Home Hero Text (H1)
              </CardTitle>
              <CardDescription>Optional headline shown above the homepage hero slider.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <p className="font-medium text-foreground">Show hero headline</p>
                  <p className="text-sm text-muted-foreground">Toggles the H1 text on the homepage.</p>
                </div>
                <Switch
                  aria-label="Show hero headline"
                  checked={form.homeHeroTextEnabled}
                  onCheckedChange={handleHomeHeroToggle}
                  disabled={isLoading}
                />
              </div>
              <div>
                <label htmlFor="headline-text" className="block text-sm font-medium text-foreground mb-2">Headline text</label>
                <Textarea id="headline-text"
                  value={form.homeHeroH1Text}
                  onChange={(e) => handleChange('homeHeroH1Text', e.target.value)}
                  rows={2}
                  placeholder="Type the homepage headline..."
                  disabled={isLoading || !form.homeHeroTextEnabled}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Maintenance Mode
              </CardTitle>
              <CardDescription>Temporarily take your storefront offline for updates.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <p className="font-medium text-foreground">Enable maintenance mode</p>
                  <p className="text-sm text-muted-foreground">Customers will see a maintenance message.</p>
                </div>
                <Switch
                  aria-label="Enable maintenance mode"
                  checked={form.maintenanceEnabled}
                  onCheckedChange={(checked) => handleMaintenanceToggle(checked)}
                  disabled={isLoading}
                />
              </div>
              <div>
                <label htmlFor="maintenance-message" className="block text-sm font-medium text-foreground mb-2">Maintenance message</label>
                <Textarea id="maintenance-message"
                  value={form.maintenanceMessage}
                  onChange={(e) => handleChange('maintenanceMessage', e.target.value)}
                  rows={3}
                  placeholder="Add a friendly message for customers"
                  disabled={isLoading}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Brand Assets</CardTitle>
              <CardDescription>Upload logo or adjust brand mark.</CardDescription>
            </CardHeader>
              <CardContent className="space-y-4">
              <div className="flex items-center gap-4 rounded-lg border border-border p-4">
                <div className="h-14 w-14 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-lg font-semibold overflow-hidden">
                  {form.logoUrl ? (
                    <img src={form.logoUrl} alt="Store logo" className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Current Logo</p>
                  <p className="text-xs text-muted-foreground">PNG or SVG, 512x512 recommended</p>
                </div>
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm font-medium text-foreground hover:bg-muted/50">
                <Upload className="h-4 w-4" />
                {isUploadingLogo ? 'Uploading...' : 'Upload new logo'}
                <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={isLoading || isUploadingLogo} onChange={handleLogoUpload} />
              </label>
              </CardContent>
            </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="h-5 w-5 text-primary" />
                    SMTP Settings
                  </CardTitle>
                  <CardDescription>Email delivery configuration for store notifications.</CardDescription>
                </div>
                <Button variant="outline" onClick={() => setShowSmtpDetails((prev) => !prev)}>
                  {showSmtpDetails ? 'Hide' : 'Show'}
                </Button>
              </div>
            </CardHeader>
            {showSmtpDetails && (
              <CardContent className="space-y-4">
                <div>
                  <label htmlFor="smtp-email" className="block text-sm font-medium text-foreground mb-2">SMTP Email</label>
                  <Input id="smtp-email"
                    value={form.smtpEmail}
                    onChange={(e) => handleChange('smtpEmail', e.target.value)}
                    type="email"
                    placeholder="info@tulsigrocery.be"
                    disabled={isLoading}
                  />
                </div>
                <div>
                  <label htmlFor="smtp-password" className="block text-sm font-medium text-foreground mb-2">SMTP Password</label>
                  <Input id="smtp-password"
                    value={form.smtpPassword}
                    onChange={(e) => handleChange('smtpPassword', e.target.value)}
                    type="password"
                    placeholder="Leave empty to keep the saved password"
                    disabled={isLoading}
                  />
                </div>
                <div>
                  <label htmlFor="smtp-host" className="block text-sm font-medium text-foreground mb-2">SMTP Host</label>
                  <Input id="smtp-host"
                    value={form.smtpHost}
                    onChange={(e) => handleChange('smtpHost', e.target.value)}
                    placeholder="smtpout.secureserver.net"
                    disabled={isLoading}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="smtp-port" className="block text-sm font-medium text-foreground mb-2">SMTP Port</label>
                    <Input id="smtp-port"
                      value={form.smtpPort}
                      onChange={(e) => handleChange('smtpPort', e.target.value)}
                      type="number"
                      placeholder="465"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-3 rounded-md border border-border px-4 py-3 w-full">
                      <Switch
                        aria-label="Use secure SMTP"
                        checked={Boolean(form.smtpSecure)}
                        onCheckedChange={(checked) => handleChange('smtpSecure', checked)}
                        disabled={isLoading}
                      />
                      <span className="text-sm font-medium text-foreground">Use secure SMTP (SSL/TLS)</span>
                    </label>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button onClick={handleSmtpSave} disabled={isLoading || isSavingSmtp || isTestingSmtp}>
                    {isSavingSmtp ? 'Saving SMTP...' : 'Save SMTP'}
                  </Button>
                  <Button variant="outline" onClick={handleSmtpTest} disabled={isLoading || isSavingSmtp || isTestingSmtp}>
                    {isTestingSmtp ? 'Sending Test...' : 'Test SMTP'}
                  </Button>
                </div>
              </CardContent>
            )}
          </Card>

          <MyLogin />
          <TwoStepLogin />
          <TeamLogins />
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
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <AlertTriangle className="h-5 w-5 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium">
                {pendingMaintenanceValue ? 'This will take the storefront offline.' : 'This will bring the storefront back online.'}
              </p>
              <p className="text-amber-800/90">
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
