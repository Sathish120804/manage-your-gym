import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Download, Plus, Printer, RotateCcw } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
  Tabs,
} from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';

export function PaymentsPage() {
  const { gym, hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const currency = gym?.currency || 'INR';
  const symbol = gym?.currencySymbol || '₹';

  const [tab, setTab] = useState('transactions');
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [collectOpen, setCollectOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const [recentReceipt, setRecentReceipt] = useState<{ _id: string; paymentId: string; amount: number; memberName?: string } | null>(null);
  const [collectForm, setCollectForm] = useState({
    memberId: '',
    membershipId: '',
    amount: '',
    type: 'payment',
    paymentMethod: 'upi',
    paymentDate: dayjs().format('YYYY-MM-DD'),
    transactionReference: '',
    notes: '',
  });

  const [refundTarget, setRefundTarget] = useState<{ _id: string; paymentId: string; amount: number } | null>(null);
  const [refundForm, setRefundForm] = useState({ amount: '', paymentMethod: 'bank_transfer', notes: '' });

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['payments-summary'],
    queryFn: async () => (await api.get('/payments/summary')).data.data,
  });

  const { data: paymentsData, isLoading: loadingPayments } = useQuery({
    queryKey: ['payments-list', search, methodFilter, page],
    queryFn: async () =>
      (
        await api.get('/payments', {
          params: { search, paymentMethod: methodFilter, page, limit: 15 },
        })
      ).data,
    enabled: tab === 'transactions',
  });

  const { data: duesData, isLoading: loadingDues } = useQuery({
    queryKey: ['payments-dues', page],
    queryFn: async () => (await api.get('/payments/dues', { params: { page, limit: 15 } })).data,
    enabled: tab === 'dues',
  });

  const { data: members = [] } = useQuery({
    queryKey: ['members-mini-pay'],
    queryFn: async () => (await api.get('/members?limit=100')).data.data,
    enabled: collectOpen,
  });

  const selectedMember = useMemo(
    () => members.find((m: { _id: string }) => m._id === collectForm.memberId) || null,
    [members, collectForm.memberId]
  );

  const selectedMembership = selectedMember?.currentMembershipId || null;
  const outstandingBalance = Number(selectedMembership?.outstandingBalance ?? 0);
  const currentPayNum = Number(collectForm.amount || 0);
  const newBalance =
    collectForm.type === 'payment'
      ? Math.max(0, outstandingBalance - currentPayNum)
      : outstandingBalance;

  const collectMutation = useMutation({
    mutationFn: async () =>
      api.post('/payments', {
        ...collectForm,
        amount: Number(collectForm.amount),
        membershipId: collectForm.membershipId || selectedMembership?._id || undefined,
        idempotencyKey,
      }),
    onSuccess: (res) => {
      const saved = res.data.data;
      toast({ type: 'success', title: 'Payment recorded successfully' });
      setCollectOpen(false);
      setRecentReceipt({
        _id: saved._id,
        paymentId: saved.paymentId,
        amount: saved.amount,
        memberName: saved.memberId?.fullName || selectedMember?.fullName,
      });
      setIdempotencyKey(`pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      setCollectForm({
        memberId: '',
        membershipId: '',
        amount: '',
        type: 'payment',
        paymentMethod: 'upi',
        paymentDate: dayjs().format('YYYY-MM-DD'),
        transactionReference: '',
        notes: '',
      });
      qc.invalidateQueries({ queryKey: ['payments-summary'] });
      qc.invalidateQueries({ queryKey: ['payments-list'] });
      qc.invalidateQueries({ queryKey: ['payments-dues'] });
      qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
      qc.invalidateQueries({ queryKey: ['members'] });
      qc.invalidateQueries({ queryKey: ['members-mini-pay'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Payment failed', description: getErrorMessage(err) }),
  });

  const refundMutation = useMutation({
    mutationFn: async () =>
      api.post(`/payments/${refundTarget?._id}/refund`, {
        amount: Number(refundForm.amount),
        paymentMethod: refundForm.paymentMethod,
        notes: refundForm.notes,
      }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Refund recorded in ledger' });
      setRefundTarget(null);
      qc.invalidateQueries({ queryKey: ['payments-summary'] });
      qc.invalidateQueries({ queryKey: ['payments-list'] });
      qc.invalidateQueries({ queryKey: ['payments-dues'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Refund failed', description: getErrorMessage(err) }),
  });

  const payments = paymentsData?.data || [];
  const payMeta = paymentsData?.meta || { page: 1, totalPages: 1, total: 0 };
  const dues = duesData?.data || [];
  const duesMeta = duesData?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Financial Ledger"
        subtitle="Track actual collections, pending dues, refunds, and PDF receipts"
        actions={
          hasPermission('payments:record') && (
            <Button size="sm" onClick={() => setCollectOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Collect Payment
            </Button>
          )
        }
      />

      {loadingSummary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Today's Collections</p><p className="text-xl font-bold text-emerald-600 tabular-nums">{formatCurrency(summary?.todayCollections, currency, symbol)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">This Week</p><p className="text-xl font-bold text-slate-900 tabular-nums">{formatCurrency(summary?.weekCollections, currency, symbol)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Monthly Collections</p><p className="text-xl font-bold text-emerald-700 tabular-nums">{formatCurrency(summary?.monthlyCollections, currency, symbol)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Yearly Collections</p><p className="text-xl font-bold text-slate-900 tabular-nums">{formatCurrency(summary?.yearlyCollections, currency, symbol)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Outstanding Dues</p><p className="text-xl font-bold text-rose-600 tabular-nums">{formatCurrency(summary?.outstandingDues, currency, symbol)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Monthly Refunds</p><p className="text-xl font-bold text-amber-600 tabular-nums">{formatCurrency(summary?.monthlyRefunds, currency, symbol)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Monthly Expenses</p><p className="text-xl font-bold text-slate-700 tabular-nums">{formatCurrency(summary?.monthlyExpenses, currency, symbol)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Net Operating Result</p><p className={`text-xl font-bold tabular-nums ${(summary?.monthlyNetOperatingResult ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatCurrency(summary?.monthlyNetOperatingResult, currency, symbol)}</p></CardBody></Card>
        </div>
      )}

      <Card>
        <div className="px-5 pt-2">
          <Tabs
            tabs={[
              { key: 'transactions', label: 'Payment Ledger' },
              { key: 'dues', label: 'Pending Dues' },
            ]}
            active={tab}
            onChange={(t) => {
              setTab(t);
              setPage(1);
            }}
          />
        </div>

        {tab === 'transactions' && (
          <>
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <SearchInput
                value={search}
                onChange={(v) => {
                  setSearch(v);
                  setPage(1);
                }}
                placeholder="Search Payment ID, member, ref..."
                className="w-72"
              />
              <select
                value={methodFilter}
                onChange={(e) => {
                  setMethodFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Methods</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>

            {loadingPayments ? (
              <div className="p-5"><Skeleton className="h-40" /></div>
            ) : payments.length === 0 ? (
              <EmptyState title="No payments recorded" />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Payment ID</th>
                        <th className="py-3 px-4">Member</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Method / Ref</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {payments.map((p: Record<string, unknown>) => {
                        const m = p.memberId as { fullName?: string; memberId?: string } | null;
                        return (
                          <tr key={String(p._id)} className="hover:bg-slate-50/80">
                            <td className="py-3 px-4 font-mono text-xs font-semibold">{String(p.paymentId)}</td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{m?.fullName}</p>
                              <p className="text-xs text-slate-500">{m?.memberId}</p>
                            </td>
                            <td className="py-3 px-4 text-xs">{formatDateTime(String(p.paymentDate))}</td>
                            <td className="py-3 px-4 text-xs">
                              <span className="uppercase font-medium">{String(p.paymentMethod)}</span>
                              {p.transactionReference ? (
                                <p className="text-slate-400">Ref: {String(p.transactionReference)}</p>
                              ) : null}
                            </td>
                            <td className="py-3 px-4 font-bold tabular-nums">
                              <span className={p.type === 'refund' ? 'text-rose-600' : 'text-emerald-700'}>
                                {p.type === 'refund' ? '-' : ''}
                                {formatCurrency(Number(p.amount), currency, symbol)}
                              </span>
                            </td>
                            <td className="py-3 px-4"><StatusBadge status={String(p.status)} /></td>
                            <td className="py-3 px-4">
                              <div className="flex justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => window.open(`/api/payments/${p._id}/receipt`, '_blank')}
                                  title="Download PDF Receipt"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </Button>
                                {hasPermission('payments:refund') && p.type !== 'refund' && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    title="Issue Refund"
                                    onClick={() => {
                                      setRefundTarget({
                                        _id: String(p._id),
                                        paymentId: String(p.paymentId),
                                        amount: Number(p.amount),
                                      });
                                      setRefundForm({
                                        amount: String(p.amount),
                                        paymentMethod: 'bank_transfer',
                                        notes: '',
                                      });
                                    }}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination page={payMeta.page} totalPages={payMeta.totalPages} total={payMeta.total} onPageChange={setPage} />
              </>
            )}
          </>
        )}

        {tab === 'dues' && (
          <>
            {loadingDues ? (
              <div className="p-5"><Skeleton className="h-40" /></div>
            ) : dues.length === 0 ? (
              <EmptyState title="No pending dues" description="All active memberships are fully paid." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Member</th>
                        <th className="py-3 px-4">Plan</th>
                        <th className="py-3 px-4">Final Price</th>
                        <th className="py-3 px-4">Paid</th>
                        <th className="py-3 px-4">Balance Due</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {dues.map((d: Record<string, unknown>) => {
                        const m = d.memberId as { _id: string; fullName: string; memberId: string; mobile: string } | null;
                        const snap = d.planSnapshot as { name: string };
                        return (
                          <tr key={String(d._id)} className="hover:bg-slate-50/80">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">{m?.fullName}</p>
                              <p className="text-xs text-slate-500">{m?.memberId} • {m?.mobile}</p>
                            </td>
                            <td className="py-3 px-4 text-xs">{snap?.name}</td>
                            <td className="py-3 px-4 text-xs tabular-nums">{formatCurrency(Number(d.finalPrice), currency, symbol)}</td>
                            <td className="py-3 px-4 text-xs tabular-nums">{formatCurrency(Number(d.amountPaid), currency, symbol)}</td>
                            <td className="py-3 px-4 font-bold text-rose-600 tabular-nums">{formatCurrency(Number(d.outstandingBalance), currency, symbol)}</td>
                            <td className="py-3 px-4 text-right">
                              {hasPermission('payments:record') && m && (
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setIdempotencyKey(`pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
                                    setCollectForm({
                                      memberId: m._id,
                                      membershipId: String(d._id),
                                      amount: String(d.outstandingBalance),
                                      type: 'payment',
                                      paymentMethod: 'upi',
                                      paymentDate: dayjs().format('YYYY-MM-DD'),
                                      transactionReference: '',
                                      notes: `Balance clearance for ${snap?.name}`,
                                    });
                                    setCollectOpen(true);
                                  }}
                                >
                                  Collect
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination page={duesMeta.page} totalPages={duesMeta.totalPages} total={duesMeta.total} onPageChange={setPage} />
              </>
            )}
          </>
        )}
      </Card>

      {/* Collect Payment Modal */}
      <Dialog
        open={collectOpen}
        onClose={() => setCollectOpen(false)}
        title="Collect Member Payment"
        description="Record Cash, UPI, Card, or Bank Transfer payments received from a gym member"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (currentPayNum <= 0) {
              toast({ type: 'error', title: 'Invalid amount', description: 'Payment amount must be greater than zero.' });
              return;
            }
            if (collectForm.type === 'payment' && selectedMembership && currentPayNum > outstandingBalance) {
              toast({
                type: 'error',
                title: 'Exceeds balance',
                description: 'Payment amount cannot exceed outstanding balance. Switch to Advance Payment if intentional.',
              });
              return;
            }
            collectMutation.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Select Member"
            required
            value={collectForm.memberId}
            onChange={(e) => {
              const m = members.find((x: { _id: string }) => x._id === e.target.value);
              const due = m?.currentMembershipId?.outstandingBalance ?? 0;
              setCollectForm({
                ...collectForm,
                memberId: e.target.value,
                membershipId: m?.currentMembershipId?._id || '',
                amount: due > 0 ? String(due) : '',
                type: due > 0 ? 'payment' : 'advance',
              });
            }}
          >
            <option value="">Select member...</option>
            {members.map((m: { _id: string; fullName: string; memberId: string; currentMembershipId?: { outstandingBalance?: number } }) => (
              <option key={m._id} value={m._id}>
                {m.fullName} ({m.memberId})
                {m.currentMembershipId?.outstandingBalance
                  ? ` — Due: ${formatCurrency(m.currentMembershipId.outstandingBalance, currency, symbol)}`
                  : ''}
              </option>
            ))}
          </Select>

          {selectedMember && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">
                  {selectedMember.fullName} ({selectedMember.memberId})
                </span>
                <StatusBadge status={selectedMember.membershipStatus} />
              </div>
              {selectedMembership ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200/80">
                  <div>
                    <span className="text-slate-500 block">Membership</span>
                    <strong className="text-slate-800">{selectedMembership.planSnapshot?.name || 'Plan'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Total Payable</span>
                    <strong className="tabular-nums">{formatCurrency(selectedMembership.finalPrice, currency, symbol)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Previously Paid</span>
                    <strong className="text-emerald-700 tabular-nums">{formatCurrency(selectedMembership.amountPaid, currency, symbol)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Outstanding</span>
                    <strong className="text-rose-600 tabular-nums">{formatCurrency(outstandingBalance, currency, symbol)}</strong>
                  </div>
                </div>
              ) : (
                <p className="text-amber-700">No active membership found. Recording as Advance Payment.</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Current Payment Amount"
              type="number"
              min="1"
              step="0.01"
              required
              hint={
                selectedMembership && collectForm.type === 'payment'
                  ? `New Balance: ${formatCurrency(newBalance, currency, symbol)}`
                  : undefined
              }
              value={collectForm.amount}
              onChange={(e) => setCollectForm({ ...collectForm, amount: e.target.value })}
            />
            <Select
              label="Payment Type"
              value={collectForm.type}
              onChange={(e) => setCollectForm({ ...collectForm, type: e.target.value })}
            >
              <option value="payment" disabled={Boolean(selectedMembership && outstandingBalance <= 0)}>
                Membership Payment
              </option>
              <option value="advance">Advance Payment</option>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Payment Method"
              value={collectForm.paymentMethod}
              onChange={(e) => setCollectForm({ ...collectForm, paymentMethod: e.target.value })}
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Debit/Credit Card</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="other">Other</option>
            </Select>
            <Input
              label="Payment Date"
              type="date"
              required
              value={collectForm.paymentDate}
              onChange={(e) => setCollectForm({ ...collectForm, paymentDate: e.target.value })}
            />
            <Input
              label="Transaction Ref"
              placeholder="UPI / UTR / Ref"
              value={collectForm.transactionReference}
              onChange={(e) => setCollectForm({ ...collectForm, transactionReference: e.target.value })}
            />
          </div>

          <Input
            label="Notes"
            placeholder="Optional payment remarks"
            value={collectForm.notes}
            onChange={(e) => setCollectForm({ ...collectForm, notes: e.target.value })}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCollectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={collectMutation.isPending} disabled={collectMutation.isPending}>
              Collect Payment
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Receipt Confirmation Modal */}
      <Dialog
        open={Boolean(recentReceipt)}
        onClose={() => setRecentReceipt(null)}
        title="Payment Recorded"
        maxWidth="max-w-sm"
      >
        {recentReceipt && (
          <div className="space-y-4 text-center">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
              <p className="text-xs text-emerald-700 font-medium">Receipt #{recentReceipt.paymentId}</p>
              <p className="text-2xl font-bold text-emerald-800 mt-1 tabular-nums">
                {formatCurrency(recentReceipt.amount, currency, symbol)}
              </p>
              {recentReceipt.memberName && (
                <p className="text-xs text-emerald-700 mt-1">Received from {recentReceipt.memberName}</p>
              )}
            </div>
            <div className="flex justify-center gap-2">
              <Button
                variant="outline"
                onClick={() => window.open(`/api/payments/${recentReceipt._id}/receipt`, '_blank')}
              >
                <Printer className="h-4 w-4" /> Download / Print PDF Receipt
              </Button>
              <Button onClick={() => setRecentReceipt(null)}>Done</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Refund Modal */}
      <Dialog
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Issue Refund (${refundTarget?.paymentId})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            refundMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Refund Amount"
              type="number"
              min="1"
              max={refundTarget?.amount}
              required
              value={refundForm.amount}
              onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })}
            />
            <Select
              label="Refund Method"
              value={refundForm.paymentMethod}
              onChange={(e) => setRefundForm({ ...refundForm, paymentMethod: e.target.value })}
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </Select>
          </div>
          <Input
            label="Reason / Audit Note"
            required
            value={refundForm.notes}
            onChange={(e) => setRefundForm({ ...refundForm, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={refundMutation.isPending}>
              Record Refund
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
