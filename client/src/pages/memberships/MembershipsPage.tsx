import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { PauseCircle, PlayCircle, Plus, RefreshCw, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Skeleton,
  Tabs,
} from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';

export function MembershipsPage() {
  const { gym, hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    memberId: '',
    planId: '',
    mode: 'assign',
    startDate: dayjs().format('YYYY-MM-DD'),
    discount: '0',
    amountPaid: '0',
    paymentMethod: 'cash',
  });

  const [freezeTarget, setFreezeTarget] = useState<string | null>(null);
  const [freezeForm, setFreezeForm] = useState({
    startDate: dayjs().format('YYYY-MM-DD'),
    endDate: dayjs().add(14, 'day').format('YYYY-MM-DD'),
    reason: '',
    approvedExtensionDays: '14',
  });

  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['memberships', tab, page],
    queryFn: async () => {
      const params: Record<string, unknown> = { page, limit: 15 };
      if (tab === 'expiring') params.expiringSoon = true;
      else if (tab !== 'all') params.status = tab;
      return (await api.get('/memberships', { params })).data;
    },
  });

  const { data: members = [] } = useQuery({
    queryKey: ['members-mini'],
    queryFn: async () => (await api.get('/members?limit=100')).data.data,
    enabled: assignOpen,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['plans-mini'],
    queryFn: async () => (await api.get('/plans')).data.data,
    enabled: assignOpen,
  });

  const assignMutation = useMutation({
    mutationFn: async () =>
      api.post('/memberships/assign', {
        ...assignForm,
        discount: Number(assignForm.discount || 0),
        amountPaid: Number(assignForm.amountPaid || 0),
      }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Membership processed' });
      setAssignOpen(false);
      qc.invalidateQueries({ queryKey: ['memberships'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const freezeMutation = useMutation({
    mutationFn: async () =>
      api.post(`/memberships/${freezeTarget}/freeze`, {
        ...freezeForm,
        approvedExtensionDays: Number(freezeForm.approvedExtensionDays || 0),
      }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Membership frozen' });
      setFreezeTarget(null);
      qc.invalidateQueries({ queryKey: ['memberships'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const resumeMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/memberships/${id}/resume`),
    onSuccess: () => {
      toast({ type: 'success', title: 'Membership resumed' });
      qc.invalidateQueries({ queryKey: ['memberships'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const cancelMutation = useMutation({
    mutationFn: async () => api.post(`/memberships/${cancelTarget}/cancel`, { reason: cancelReason }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Membership cancelled' });
      setCancelTarget(null);
      setCancelReason('');
      qc.invalidateQueries({ queryKey: ['memberships'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const items = data?.data || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Memberships & Subscriptions"
        subtitle="Assign, renew, upgrade, freeze, resume, and track expiry schedules"
        actions={
          hasPermission('memberships:manage') && (
            <Button size="sm" onClick={() => setAssignOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Assign / Renew Plan
            </Button>
          )
        }
      />

      <Card>
        <div className="px-5 pt-2">
          <Tabs
            tabs={[
              { key: 'all', label: 'All' },
              { key: 'active', label: 'Active' },
              { key: 'expiring', label: 'Expiring Soon (7d)' },
              { key: 'frozen', label: 'Frozen' },
              { key: 'expired', label: 'Expired' },
              { key: 'cancelled', label: 'Cancelled' },
            ]}
            active={tab}
            onChange={(t) => {
              setTab(t);
              setPage(1);
            }}
          />
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-5">
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState title="No memberships found" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Plan</th>
                    <th className="py-3 px-4">Validity</th>
                    <th className="py-3 px-4">Paid / Total</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((ms: Record<string, unknown>) => {
                    const member = ms.memberId as { _id?: string; fullName?: string; memberId?: string } | null;
                    const snap = ms.planSnapshot as { name?: string };
                    return (
                      <tr key={String(ms._id)} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{member?.fullName}</p>
                          <p className="text-xs text-slate-500">{member?.memberId}</p>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-800">
                          {snap?.name}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {formatDate(String(ms.startDate))} → {formatDate(String(ms.endDate))}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(Number(ms.amountPaid), gym?.currency, gym?.currencySymbol)}
                          </span>{' '}
                          /{' '}
                          <span className="text-slate-500">
                            {formatCurrency(Number(ms.finalPrice), gym?.currency, gym?.currencySymbol)}
                          </span>
                          {Number(ms.outstandingBalance) > 0 && (
                            <p className="text-rose-600 font-semibold">
                              Due: {formatCurrency(Number(ms.outstandingBalance), gym?.currency, gym?.currencySymbol)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={String(ms.status)} />
                        </td>
                        <td className="py-3 px-4">
                          {hasPermission('memberships:manage') && (
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Renew"
                                onClick={() => {
                                  setAssignForm({
                                    ...assignForm,
                                    memberId: member?._id || '',
                                    mode: 'renew',
                                  });
                                  setAssignOpen(true);
                                }}
                              >
                                <RefreshCw className="h-3.5 w-3.5 text-brand-600" />
                              </Button>
                              {ms.status === 'active' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="Freeze"
                                  onClick={() => setFreezeTarget(String(ms._id))}
                                >
                                  <PauseCircle className="h-3.5 w-3.5 text-sky-600" />
                                </Button>
                              )}
                              {ms.status === 'frozen' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="Resume"
                                  onClick={() => resumeMutation.mutate(String(ms._id))}
                                >
                                  <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                                </Button>
                              )}
                              {(ms.status === 'active' || ms.status === 'frozen') && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="Cancel"
                                  onClick={() => setCancelTarget(String(ms._id))}
                                >
                                  <XCircle className="h-3.5 w-3.5 text-rose-600" />
                                </Button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Assign / Renew Modal */}
      <Dialog open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign / Renew Membership">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            assignMutation.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Member"
            required
            value={assignForm.memberId}
            onChange={(e) => setAssignForm({ ...assignForm, memberId: e.target.value })}
          >
            <option value="">Select member...</option>
            {members.map((m: { _id: string; fullName: string; memberId: string }) => (
              <option key={m._id} value={m._id}>
                {m.fullName} ({m.memberId})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Operation"
              value={assignForm.mode}
              onChange={(e) => setAssignForm({ ...assignForm, mode: e.target.value })}
            >
              <option value="assign">New Assignment</option>
              <option value="renew">Renewal</option>
              <option value="upgrade">Upgrade</option>
              <option value="downgrade">Downgrade</option>
            </Select>
            <Input
              label="Start Date"
              type="date"
              value={assignForm.startDate}
              onChange={(e) => setAssignForm({ ...assignForm, startDate: e.target.value })}
            />
          </div>

          <Select
            label="Membership Plan"
            required
            value={assignForm.planId}
            onChange={(e) => {
              const p = plans.find((x: { _id: string }) => x._id === e.target.value);
              setAssignForm({
                ...assignForm,
                planId: e.target.value,
                amountPaid: p ? String(p.price) : '0',
              });
            }}
          >
            <option value="">Select plan...</option>
            {plans.map((p: { _id: string; name: string; price: number }) => (
              <option key={p._id} value={p._id}>
                {p.name} ({formatCurrency(p.price, gym?.currency, gym?.currencySymbol)})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Discount"
              type="number"
              min="0"
              value={assignForm.discount}
              onChange={(e) => setAssignForm({ ...assignForm, discount: e.target.value })}
            />
            <Input
              label="Amount Paid"
              type="number"
              min="0"
              value={assignForm.amountPaid}
              onChange={(e) => setAssignForm({ ...assignForm, amountPaid: e.target.value })}
            />
            <Select
              label="Method"
              value={assignForm.paymentMethod}
              onChange={(e) => setAssignForm({ ...assignForm, paymentMethod: e.target.value })}
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={assignMutation.isPending}>
              Confirm
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Freeze Modal */}
      <Dialog open={Boolean(freezeTarget)} onClose={() => setFreezeTarget(null)} title="Freeze Membership">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            freezeMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Freeze Start"
              type="date"
              required
              value={freezeForm.startDate}
              onChange={(e) => setFreezeForm({ ...freezeForm, startDate: e.target.value })}
            />
            <Input
              label="Freeze End"
              type="date"
              required
              value={freezeForm.endDate}
              onChange={(e) => setFreezeForm({ ...freezeForm, endDate: e.target.value })}
            />
          </div>
          <Input
            label="Approved Extension (Days)"
            type="number"
            min="0"
            value={freezeForm.approvedExtensionDays}
            onChange={(e) => setFreezeForm({ ...freezeForm, approvedExtensionDays: e.target.value })}
          />
          <Input
            label="Reason"
            required
            placeholder="Medical / Travel / Personal"
            value={freezeForm.reason}
            onChange={(e) => setFreezeForm({ ...freezeForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFreezeTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={freezeMutation.isPending}>
              Freeze Membership
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Cancel Modal */}
      <Dialog open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} title="Cancel Membership">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cancelMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Cancellation Reason"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
              Back
            </Button>
            <Button type="submit" variant="danger" loading={cancelMutation.isPending}>
              Cancel Membership
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
