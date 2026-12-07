import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
} from '@/components/ui/DataTable';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';

const CATEGORIES = [
  'Rent',
  'Electricity',
  'Water',
  'Staff Salary',
  'Gym Equipment',
  'Maintenance',
  'Marketing',
  'Cleaning',
  'Internet',
  'Miscellaneous',
];

export function ExpensesPage() {
  const { gym, hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const currency = gym?.currency || 'INR';
  const symbol = gym?.currencySymbol || '₹';

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ _id: string; title: string } | null>(null);

  const [form, setForm] = useState({
    category: 'Rent',
    title: '',
    amount: '',
    paymentMethod: 'bank_transfer',
    transactionDate: dayjs().format('YYYY-MM-DD'),
    vendorName: '',
    description: '',
    editNote: '',
  });

  const { data: summary } = useQuery({
    queryKey: ['expenses-summary'],
    queryFn: async () => (await api.get('/expenses/summary')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['expenses-list', search, category, page],
    queryFn: async () =>
      (await api.get('/expenses', { params: { search, category, page, limit: 15 } })).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { ...form, amount: Number(form.amount) };
      return editingId ? api.put(`/expenses/${editingId}`, payload) : api.post('/expenses', payload);
    },
    onSuccess: () => {
      toast({ type: 'success', title: editingId ? 'Expense updated' : 'Expense recorded' });
      setModalOpen(false);
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ['expenses-list'] });
      qc.invalidateQueries({ queryKey: ['expenses-summary'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/expenses/${id}`),
    onSuccess: () => {
      toast({ type: 'success', title: 'Expense removed (audit preserved)' });
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['expenses-list'] });
      qc.invalidateQueries({ queryKey: ['expenses-summary'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const items = data?.data || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense Management"
        subtitle="Track operational costs, vendor bills, and Net Operating Result"
        actions={
          hasPermission('expenses:manage') && (
            <Button
              size="sm"
              onClick={() => {
                setEditingId(null);
                setForm({
                  category: 'Rent',
                  title: '',
                  amount: '',
                  paymentMethod: 'bank_transfer',
                  transactionDate: dayjs().format('YYYY-MM-DD'),
                  vendorName: '',
                  description: '',
                  editNote: '',
                });
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Expense
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Monthly Collections</p><p className="text-xl font-bold text-emerald-600 tabular-nums">{formatCurrency(summary?.monthlyCollections, currency, symbol)}</p></CardBody></Card>
        <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Monthly Expenses</p><p className="text-xl font-bold text-rose-600 tabular-nums">{formatCurrency(summary?.monthlyTotalExpenses, currency, symbol)}</p></CardBody></Card>
        <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Net Operating Result</p><p className={`text-xl font-bold tabular-nums ${(summary?.netOperatingResult ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatCurrency(summary?.netOperatingResult, currency, symbol)}</p></CardBody></Card>
      </div>

      <Card>
        <CardHeader
          title="Expense Ledger"
          action={
            <div className="flex flex-wrap gap-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search title, vendor..." className="w-60" />
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Categories</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          }
        />

        {isLoading ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : items.length === 0 ? (
          <EmptyState title="No expenses recorded" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Title & Vendor</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((ex: Record<string, unknown>) => (
                    <tr key={String(ex._id)} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 text-xs">{formatDate(String(ex.transactionDate))}</td>
                      <td className="py-3 px-4 text-xs font-medium">{String(ex.category)}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{String(ex.title)}</p>
                        {ex.vendorName ? <p className="text-xs text-slate-500">{String(ex.vendorName)}</p> : null}
                      </td>
                      <td className="py-3 px-4 text-xs uppercase">{String(ex.paymentMethod)}</td>
                      <td className="py-3 px-4 font-bold text-rose-600 tabular-nums">
                        {formatCurrency(Number(ex.amount), currency, symbol)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-1">
                          {hasPermission('expenses:manage') && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingId(String(ex._id));
                                setForm({
                                  category: String(ex.category),
                                  title: String(ex.title),
                                  amount: String(ex.amount),
                                  paymentMethod: String(ex.paymentMethod),
                                  transactionDate: dayjs(String(ex.transactionDate)).format('YYYY-MM-DD'),
                                  vendorName: String(ex.vendorName || ''),
                                  description: String(ex.description || ''),
                                  editNote: '',
                                });
                                setModalOpen(true);
                              }}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {hasPermission('expenses:delete') && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteTarget({ _id: String(ex._id), title: String(ex.title) })}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Expense' : 'Add Expense'}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Input label="Transaction Date" type="date" required value={form.transactionDate} onChange={(e) => setForm({ ...form, transactionDate: e.target.value })} />
          </div>
          <Input label="Expense Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Amount" type="number" min="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <Select label="Payment Method" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <Input label="Vendor Name" value={form.vendorName} onChange={(e) => setForm({ ...form, vendorName: e.target.value })} />
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          {editingId && (
            <Input label="Edit Audit Note" placeholder="Reason for editing" value={form.editNote} onChange={(e) => setForm({ ...form, editNote: e.target.value })} />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saveMutation.isPending}>{editingId ? 'Save Changes' : 'Record Expense'}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        loading={deleteMutation.isPending}
        title="Delete Expense?"
        confirmLabel="Delete"
        message={`Soft-delete "${deleteTarget?.title}"? An audit log entry will be retained.`}
      />
    </div>
  );
}
