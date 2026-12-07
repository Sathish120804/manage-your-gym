import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Cake, CheckCheck, Copy, ExternalLink, RefreshCw, Send } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageHeader, Skeleton, Tabs } from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function NotificationsPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [tab, setTab] = useState('all');
  const [waModal, setWaModal] = useState<{
    memberId: string;
    fullName: string;
    message: string;
    result?: { mode: string; sent: boolean; messageText: string; handoffUrl?: string; reason?: string };
  } | null>(null);

  const { data: notifData, isLoading: loadingNotifs } = useQuery({
    queryKey: ['notifications-page', tab],
    queryFn: async () =>
      (await api.get('/notifications', { params: { unreadOnly: tab === 'unread', limit: 50 } })).data,
    enabled: tab !== 'birthdays',
  });

  const { data: bdayData, isLoading: loadingBdays } = useQuery({
    queryKey: ['birthdays-page'],
    queryFn: async () => (await api.get('/notifications/birthdays')).data.data,
    enabled: tab === 'birthdays',
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications-page'] });
      qc.invalidateQueries({ queryKey: ['notifications-badge'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => api.post('/notifications/read-all'),
    onSuccess: () => {
      toast({ type: 'success', title: 'All notifications marked read' });
      qc.invalidateQueries({ queryKey: ['notifications-page'] });
      qc.invalidateQueries({ queryKey: ['notifications-badge'] });
    },
  });

  const runChecksMutation = useMutation({
    mutationFn: async () => api.post('/notifications/run-checks'),
    onSuccess: (res) => {
      const s = res.data.data;
      toast({
        type: 'success',
        title: 'Daily checks completed',
        description: `Expired: ${s.expiredMembershipsUpdated}, New notifications: ${s.notificationsCreated}`,
      });
      qc.invalidateQueries({ queryKey: ['notifications-page'] });
      qc.invalidateQueries({ queryKey: ['notifications-badge'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const whatsappMutation = useMutation({
    mutationFn: async (payload: { memberId: string; customMessage: string }) =>
      (await api.post('/notifications/whatsapp-dispatch', { ...payload, templateType: 'birthday' })).data.data,
    onSuccess: (result) => {
      setWaModal((prev) => (prev ? { ...prev, result } : null));
    },
    onError: (err) => toast({ type: 'error', title: 'Dispatch failed', description: getErrorMessage(err) }),
  });

  const notifications = notifData?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications & Birthdays"
        subtitle="Automated expiry alerts, pending dues, birthdays, and WhatsApp message handoff"
        actions={
          <div className="flex gap-2">
            {hasPermission('notifications:manage') && (
              <Button
                variant="outline"
                size="sm"
                loading={runChecksMutation.isPending}
                onClick={() => runChecksMutation.mutate()}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Run Daily Checks
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              loading={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </Button>
          </div>
        }
      />

      <Card>
        <div className="px-5 pt-2">
          <Tabs
            tabs={[
              { key: 'all', label: 'All Notifications' },
              { key: 'unread', label: 'Unread' },
              { key: 'birthdays', label: 'Birthdays & Wishes' },
            ]}
            active={tab}
            onChange={setTab}
          />
        </div>

        {tab !== 'birthdays' ? (
          loadingNotifs ? (
            <div className="p-5"><Skeleton className="h-40" /></div>
          ) : notifications.length === 0 ? (
            <EmptyState title="You're all caught up" description="No notifications in this view." />
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.map((n: Record<string, unknown>) => (
                <div
                  key={String(n._id)}
                  className={`px-5 py-4 flex items-start justify-between gap-4 ${
                    !n.isRead ? 'bg-brand-50/30' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Bell className={`h-4 w-4 mt-1 ${!n.isRead ? 'text-brand-600' : 'text-slate-400'}`} />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{String(n.title)}</p>
                        {!n.isRead && <Badge variant="purple">New</Badge>}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{String(n.description)}</p>
                      <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(String(n.createdAt))}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {n.actionLink ? (
                      <Link to={String(n.actionLink)}>
                        <Button size="sm" variant="outline">View</Button>
                      </Link>
                    ) : null}
                    {!n.isRead && (
                      <Button size="sm" variant="ghost" onClick={() => markReadMutation.mutate(String(n._id))}>
                        Mark Read
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : loadingBdays ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : (
          <CardBody className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Cake className="h-4 w-4 text-pink-500" /> Today's Birthdays ({bdayData?.todayBirthdays?.length || 0})
              </h3>
              {(bdayData?.todayBirthdays || []).length === 0 ? (
                <p className="text-xs text-slate-400">No member birthdays today.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {bdayData.todayBirthdays.map((b: { _id: string; fullName: string; memberId: string; mobile: string; wishMessage: string }) => (
                    <div key={b._id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">{b.fullName}</p>
                        <p className="text-xs text-slate-500">{b.memberId} • {b.mobile}</p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => setWaModal({ memberId: b._id, fullName: b.fullName, message: b.wishMessage })}
                      >
                        <Send className="h-3.5 w-3.5" /> Prepare Wish
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Upcoming Birthdays (Next 14 Days)
              </h3>
              {(bdayData?.upcomingBirthdays || []).length === 0 ? (
                <p className="text-xs text-slate-400">No upcoming birthdays in the next 14 days.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {bdayData.upcomingBirthdays.map((b: { _id: string; fullName: string; memberId: string; daysUntil: number }) => (
                    <div key={b._id} className="px-4 py-3 flex items-center justify-between text-sm">
                      <span>{b.fullName} ({b.memberId})</span>
                      <Badge variant="info">In {b.daysUntil} day(s)</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardBody>
        )}
      </Card>

      <Dialog
        open={Boolean(waModal)}
        onClose={() => setWaModal(null)}
        title={`Birthday Wish — ${waModal?.fullName}`}
      >
        {waModal && (
          <div className="space-y-4">
            <Textarea
              label="Editable WhatsApp Message"
              rows={5}
              value={waModal.message}
              onChange={(e) => setWaModal({ ...waModal, message: e.target.value })}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(waModal.message);
                  toast({ type: 'success', title: 'Message copied to clipboard' });
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy Message
              </Button>
              <Button
                size="sm"
                loading={whatsappMutation.isPending}
                onClick={() =>
                  whatsappMutation.mutate({
                    memberId: waModal.memberId,
                    customMessage: waModal.message,
                  })
                }
              >
                <Send className="h-3.5 w-3.5" /> Dispatch / Generate Link
              </Button>
            </div>

            {waModal.result && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
                <p className="font-semibold text-slate-800">
                  Status: {waModal.result.sent ? 'Sent via WhatsApp Cloud API' : 'Manual Handoff Required'}
                </p>
                {waModal.result.reason && <p className="text-slate-600">{waModal.result.reason}</p>}
                {waModal.result.handoffUrl && (
                  <a
                    href={waModal.result.handoffUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
                  >
                    Open in WhatsApp Web <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
