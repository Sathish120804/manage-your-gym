import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { MessageSquarePlus, Plus, UserCheck } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
} from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';

export function EnquiriesPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    mobile: '',
    email: '',
    gender: 'male',
    interestedPlanId: '',
    source: 'Walk-in',
    followUpDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    notes: '',
    status: 'new',
  });

  const [interactionTarget, setInteractionTarget] = useState<string | null>(null);
  const [interactionForm, setInteractionForm] = useState({
    note: '',
    outcome: '',
    nextFollowUpDate: '',
    status: 'contacted',
  });

  const [convertTarget, setConvertTarget] = useState<{ _id: string; customerName: string; interestedPlanId?: string } | null>(null);
  const [convertForm, setConvertForm] = useState({ planId: '', amountPaid: '0', paymentMethod: 'cash' });

  const { data: analytics } = useQuery({
    queryKey: ['enquiries-analytics'],
    queryFn: async () => (await api.get('/enquiries/analytics')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['enquiries', search, status, page],
    queryFn: async () => (await api.get('/enquiries', { params: { search, status, page, limit: 15 } })).data,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['plans-mini-enq'],
    queryFn: async () => (await api.get('/plans')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async () => api.post('/enquiries', form),
    onSuccess: () => {
      toast({ type: 'success', title: 'Enquiry added' });
      setAddOpen(false);
      qc.invalidateQueries({ queryKey: ['enquiries'] });
      qc.invalidateQueries({ queryKey: ['enquiries-analytics'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const interactionMutation = useMutation({
    mutationFn: async () => api.post(`/enquiries/${interactionTarget}/interactions`, interactionForm),
    onSuccess: () => {
      toast({ type: 'success', title: 'Follow-up logged' });
      setInteractionTarget(null);
      qc.invalidateQueries({ queryKey: ['enquiries'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const convertMutation = useMutation({
    mutationFn: async () =>
      api.post(`/enquiries/${convertTarget?._id}/convert`, {
        planId: convertForm.planId || undefined,
        amountPaid: Number(convertForm.amountPaid || 0),
        paymentMethod: convertForm.paymentMethod,
      }),
    onSuccess: (res) => {
      toast({ type: 'success', title: 'Lead converted to member!' });
      setConvertTarget(null);
      qc.invalidateQueries({ queryKey: ['enquiries'] });
      qc.invalidateQueries({ queryKey: ['enquiries-analytics'] });
      navigate(`/members/${res.data.data.member._id}`);
    },
    onError: (err) => toast({ type: 'error', title: 'Conversion failed', description: getErrorMessage(err) }),
  });

  const items = data?.data || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enquiries & Lead Pipeline"
        subtitle="Capture walk-ins, schedule follow-ups, and convert leads into members"
        actions={
          hasPermission('enquiries:manage') && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Enquiry
            </Button>
          )
        }
      />

      {analytics && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Total Leads</p><p className="text-2xl font-bold">{analytics.total}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">New / Contacted</p><p className="text-2xl font-bold text-indigo-600">{(analytics.counts.new || 0) + (analytics.counts.contacted || 0)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Interested / Trial</p><p className="text-2xl font-bold text-amber-600">{(analytics.counts.interested || 0) + (analytics.counts.trial || 0)}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Converted</p><p className="text-2xl font-bold text-emerald-600">{analytics.counts.converted || 0}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Conversion Rate</p><p className="text-2xl font-bold text-slate-900">{analytics.conversionRate}%</p></CardBody></Card>
        </div>
      )}

      <Card>
        <CardHeader
          title="Leads"
          action={
            <div className="flex flex-wrap gap-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search lead..." className="w-60" />
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="interested">Interested</option>
                <option value="trial">Trial</option>
                <option value="converted">Converted</option>
                <option value="lost">Lost</option>
              </select>
            </div>
          }
        />

        {isLoading ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : items.length === 0 ? (
          <EmptyState title="No enquiries found" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Lead</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Source & Plan</th>
                    <th className="py-3 px-4">Follow-Up</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((eq: Record<string, unknown>) => {
                    const plan = eq.interestedPlanId as { _id?: string; name?: string } | null;
                    return (
                      <tr key={String(eq._id)} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{String(eq.customerName)}</p>
                          <p className="text-xs text-slate-500">{String(eq.leadId)}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p>{String(eq.mobile)}</p>
                          <p className="text-slate-400">{String(eq.email || '—')}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-medium">{String(eq.source)}</p>
                          <p className="text-slate-400">{plan?.name || 'Undecided'}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">{formatDate(String(eq.followUpDate || ''))}</td>
                        <td className="py-3 px-4"><StatusBadge status={String(eq.status)} /></td>
                        <td className="py-3 px-4">
                          {hasPermission('enquiries:manage') && eq.status !== 'converted' && (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setInteractionTarget(String(eq._id));
                                  setInteractionForm({ note: '', outcome: '', nextFollowUpDate: '', status: 'contacted' });
                                }}
                                title="Log Interaction"
                              >
                                <MessageSquarePlus className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setConvertTarget({
                                    _id: String(eq._id),
                                    customerName: String(eq.customerName),
                                    interestedPlanId: plan?._id,
                                  });
                                  setConvertForm({
                                    planId: plan?._id || '',
                                    amountPaid: '0',
                                    paymentMethod: 'cash',
                                  });
                                }}
                              >
                                <UserCheck className="h-3.5 w-3.5" /> Convert
                              </Button>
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

      {/* Add Enquiry Modal */}
      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add New Enquiry">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Customer Name" required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
            <Input label="Mobile Number" required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Select label="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              <option value="Walk-in">Walk-in</option>
              <option value="Instagram">Instagram</option>
              <option value="Google Maps">Google Maps</option>
              <option value="Referral">Referral</option>
              <option value="Phone Call">Phone Call</option>
            </Select>
            <Select label="Interested Plan" value={form.interestedPlanId} onChange={(e) => setForm({ ...form, interestedPlanId: e.target.value })}>
              <option value="">-- Undecided --</option>
              {plans.map((p: { _id: string; name: string }) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </Select>
            <Input label="Follow-Up Date" type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} />
          </div>
          <Textarea label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Save Enquiry</Button>
          </div>
        </form>
      </Dialog>

      {/* Interaction Modal */}
      <Dialog open={Boolean(interactionTarget)} onClose={() => setInteractionTarget(null)} title="Log Follow-Up Interaction">
        <form onSubmit={(e) => { e.preventDefault(); interactionMutation.mutate(); }} className="space-y-4">
          <Textarea label="Interaction Note" required value={interactionForm.note} onChange={(e) => setInteractionForm({ ...interactionForm, note: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Updated Status" value={interactionForm.status} onChange={(e) => setInteractionForm({ ...interactionForm, status: e.target.value })}>
              <option value="contacted">Contacted</option>
              <option value="interested">Interested</option>
              <option value="trial">Trial</option>
              <option value="lost">Lost</option>
            </Select>
            <Input label="Next Follow-Up" type="date" value={interactionForm.nextFollowUpDate} onChange={(e) => setInteractionForm({ ...interactionForm, nextFollowUpDate: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInteractionTarget(null)}>Cancel</Button>
            <Button type="submit" loading={interactionMutation.isPending}>Log Follow-Up</Button>
          </div>
        </form>
      </Dialog>

      {/* Convert Modal */}
      <Dialog open={Boolean(convertTarget)} onClose={() => setConvertTarget(null)} title={`Convert ${convertTarget?.customerName} to Member`}>
        <form onSubmit={(e) => { e.preventDefault(); convertMutation.mutate(); }} className="space-y-4">
          <Select label="Assign Membership Plan (Optional)" value={convertForm.planId} onChange={(e) => setConvertForm({ ...convertForm, planId: e.target.value })}>
            <option value="">-- Register as Inactive Member --</option>
            {plans.map((p: { _id: string; name: string }) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </Select>
          {convertForm.planId && (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Amount Paid Now" type="number" min="0" value={convertForm.amountPaid} onChange={(e) => setConvertForm({ ...convertForm, amountPaid: e.target.value })} />
              <Select label="Payment Method" value={convertForm.paymentMethod} onChange={(e) => setConvertForm({ ...convertForm, paymentMethod: e.target.value })}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </Select>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConvertTarget(null)}>Cancel</Button>
            <Button type="submit" loading={convertMutation.isPending}>Convert to Member</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
