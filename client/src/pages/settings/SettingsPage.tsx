import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, Save } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { PageHeader, Skeleton, Tabs } from '@/components/ui/DataTable';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';

export function SettingsPage() {
  const { hasPermission, refreshAuth } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState('general');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['gym-settings'],
    queryFn: async () => (await api.get('/settings')).data.data,
  });

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    currency: 'INR',
    currencySymbol: '₹',
    timezone: 'Asia/Kolkata',
    openTime: '05:30',
    closeTime: '22:30',
    memberIdPrefix: 'GYM',
    gracePeriodDays: '3',
    autoExpire: true,
    receiptPrefix: 'REC',
    gstNumber: '',
    footerNote: '',
    birthdayTemplate: '',
    expiryTemplate: '',
    paymentReminderTemplate: '',
    whatsappProviderConfigured: false,
    whatsappApiUrl: '',
    whatsappPhoneNumberId: '',
    requireActiveMembership: true,
    allowManualFallback: true,
  });

  useEffect(() => {
    if (data?.gym) {
      const g = data.gym;
      setForm({
        name: g.name || '',
        email: g.email || '',
        phone: g.phone || '',
        address: g.address || '',
        city: g.city || '',
        currency: g.currency || 'INR',
        currencySymbol: g.currencySymbol || '₹',
        timezone: g.timezone || 'Asia/Kolkata',
        openTime: g.businessHours?.openTime || '05:30',
        closeTime: g.businessHours?.closeTime || '22:30',
        memberIdPrefix: g.membershipDefaults?.memberIdPrefix || 'GYM',
        gracePeriodDays: String(g.membershipDefaults?.gracePeriodDays ?? 3),
        autoExpire: g.membershipDefaults?.autoExpire ?? true,
        receiptPrefix: g.receiptSettings?.prefix || 'REC',
        gstNumber: g.receiptSettings?.gstNumber || '',
        footerNote: g.receiptSettings?.footerNote || '',
        birthdayTemplate: g.notificationPreferences?.birthdayTemplate || '',
        expiryTemplate: g.notificationPreferences?.expiryTemplate || '',
        paymentReminderTemplate: g.notificationPreferences?.paymentReminderTemplate || '',
        whatsappProviderConfigured: g.notificationPreferences?.whatsappProviderConfigured ?? false,
        whatsappApiUrl: g.notificationPreferences?.whatsappApiUrl || '',
        whatsappPhoneNumberId: g.notificationPreferences?.whatsappPhoneNumberId || '',
        requireActiveMembership: g.qrSettings?.requireActiveMembership ?? true,
        allowManualFallback: g.qrSettings?.allowManualFallback ?? true,
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () =>
      api.put('/settings', {
        name: form.name,
        email: form.email,
        phone: form.phone,
        address: form.address,
        city: form.city,
        currency: form.currency,
        currencySymbol: form.currencySymbol,
        timezone: form.timezone,
        businessHours: {
          openTime: form.openTime,
          closeTime: form.closeTime,
          workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        },
        membershipDefaults: {
          gracePeriodDays: Number(form.gracePeriodDays || 0),
          autoExpire: form.autoExpire,
          expiryReminderDays: [7, 3, 1, 0],
          memberIdPrefix: form.memberIdPrefix,
        },
        receiptSettings: {
          prefix: form.receiptPrefix,
          gstNumber: form.gstNumber,
          footerNote: form.footerNote,
        },
        notificationPreferences: {
          whatsappProviderConfigured: form.whatsappProviderConfigured,
          whatsappApiUrl: form.whatsappApiUrl,
          whatsappPhoneNumberId: form.whatsappPhoneNumberId,
          birthdayTemplate: form.birthdayTemplate,
          expiryTemplate: form.expiryTemplate,
          paymentReminderTemplate: form.paymentReminderTemplate,
        },
        qrSettings: {
          requireActiveMembership: form.requireActiveMembership,
          allowManualFallback: form.allowManualFallback,
        },
      }),
    onSuccess: async () => {
      toast({ type: 'success', title: 'Gym settings saved' });
      await refreshAuth();
      refetch();
    },
    onError: (err) => toast({ type: 'error', title: 'Save failed', description: getErrorMessage(err) }),
  });

  if (isLoading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="Gym Settings"
        subtitle="Configure workspace profile, currency, timezone, templates, receipts, and exports"
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open('/api/settings/export-all', '_blank')}
            >
              <Download className="h-3.5 w-3.5" /> Export Data JSON
            </Button>
            {hasPermission('settings:manage') && (
              <Button size="sm" loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                <Save className="h-3.5 w-3.5" /> Save Settings
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        tabs={[
          { key: 'general', label: 'General & Locale' },
          { key: 'membership', label: 'Membership & QR' },
          { key: 'notifications', label: 'Templates & WhatsApp' },
          { key: 'receipts', label: 'Receipt & Biometric' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'general' && (
        <Card>
          <CardHeader title="Gym Profile & Localization" />
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Gym Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Contact Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <div className="sm:col-span-2">
              <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <Select
              label="Currency"
              value={form.currency}
              onChange={(e) => {
                const c = e.target.value;
                const symbols: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
                setForm({ ...form, currency: c, currencySymbol: symbols[c] || '₹' });
              }}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </Select>
            <Select label="Timezone" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Europe/London">Europe/London</option>
              <option value="Asia/Dubai">Asia/Dubai</option>
            </Select>
            <Input label="Opening Time" type="time" value={form.openTime} onChange={(e) => setForm({ ...form, openTime: e.target.value })} />
            <Input label="Closing Time" type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} />
          </CardBody>
        </Card>
      )}

      {tab === 'membership' && (
        <Card>
          <CardHeader title="Membership & QR Check-In Defaults" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Member ID Prefix" value={form.memberIdPrefix} onChange={(e) => setForm({ ...form, memberIdPrefix: e.target.value.toUpperCase() })} />
              <Input label="Grace Period (Days)" type="number" min="0" value={form.gracePeriodDays} onChange={(e) => setForm({ ...form, gracePeriodDays: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={form.autoExpire} onChange={(e) => setForm({ ...form, autoExpire: e.target.checked })} />
              Automatically mark memberships as expired after end date
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={form.requireActiveMembership} onChange={(e) => setForm({ ...form, requireActiveMembership: e.target.checked })} />
              Require active membership for QR & reception check-in
            </label>
          </CardBody>
        </Card>
      )}

      {tab === 'notifications' && (
        <Card>
          <CardHeader
            title="Notification Templates & WhatsApp Business API"
            action={
              <Badge variant={form.whatsappProviderConfigured ? 'success' : 'warning'}>
                {form.whatsappProviderConfigured ? 'API Configured' : 'Manual Handoff Mode'}
              </Badge>
            }
          />
          <CardBody className="space-y-4">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.whatsappProviderConfigured}
                onChange={(e) => setForm({ ...form, whatsappProviderConfigured: e.target.checked })}
              />
              Enable Official WhatsApp Business Cloud API Dispatch
            </label>
            {form.whatsappProviderConfigured && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="WhatsApp Graph API URL" value={form.whatsappApiUrl} onChange={(e) => setForm({ ...form, whatsappApiUrl: e.target.value })} />
                <Input label="Phone Number ID" value={form.whatsappPhoneNumberId} onChange={(e) => setForm({ ...form, whatsappPhoneNumberId: e.target.value })} />
              </div>
            )}
            <Textarea label="Birthday Wish Template" rows={4} value={form.birthdayTemplate} onChange={(e) => setForm({ ...form, birthdayTemplate: e.target.value })} />
            <Textarea label="Expiry Reminder Template" rows={3} value={form.expiryTemplate} onChange={(e) => setForm({ ...form, expiryTemplate: e.target.value })} />
            <Textarea label="Payment Reminder Template" rows={3} value={form.paymentReminderTemplate} onChange={(e) => setForm({ ...form, paymentReminderTemplate: e.target.value })} />
          </CardBody>
        </Card>
      )}

      {tab === 'receipts' && (
        <Card>
          <CardHeader title="Receipt Customization & Biometric Hardware" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Receipt Prefix" value={form.receiptPrefix} onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value })} />
              <Input label="GST / Tax Number (Optional)" value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} />
            </div>
            <Textarea label="Receipt Footer Note" value={form.footerNote} onChange={(e) => setForm({ ...form, footerNote: e.target.value })} />
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <p className="font-semibold text-slate-900 mb-1">Biometric Terminal Integration</p>
              <p>{data?.biometric?.message}</p>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
