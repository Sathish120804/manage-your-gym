import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Check, Edit2, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/DataTable';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface PlanForm {
  name: string;
  code: string;
  category: string;
  description: string;
  durationDays: string;
  price: string;
  joiningFee: string;
  maxDiscountPercent: string;
  benefitsText: string;
  isActive: boolean;
}

const emptyForm: PlanForm = {
  name: '',
  code: '',
  category: 'monthly',
  description: '',
  durationDays: '30',
  price: '1500',
  joiningFee: '0',
  maxDiscountPercent: '20',
  benefitsText: 'Gym Floor Access, Cardio Zone',
  isActive: true,
};

export function PlansPage() {
  const { gym, hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PlanForm>(emptyForm);
  const [archiveTarget, setArchiveTarget] = useState<{ _id: string; name: string } | null>(null);

  const { data: plans = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['plans'],
    queryFn: async () => (await api.get('/plans')).data.data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name,
        code: form.code,
        category: form.category,
        description: form.description,
        durationDays: Number(form.durationDays),
        price: Number(form.price),
        joiningFee: Number(form.joiningFee || 0),
        maxDiscountPercent: Number(form.maxDiscountPercent || 0),
        benefits: form.benefitsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        isActive: form.isActive,
      };
      return editingId ? api.put(`/plans/${editingId}`, payload) : api.post('/plans', payload);
    },
    onSuccess: () => {
      toast({ type: 'success', title: editingId ? 'Plan updated' : 'Plan created' });
      setModalOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      qc.invalidateQueries({ queryKey: ['plans'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/plans/${id}/archive`),
    onSuccess: () => {
      toast({ type: 'success', title: 'Plan archived' });
      setArchiveTarget(null);
      qc.invalidateQueries({ queryKey: ['plans'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (p: Record<string, unknown>) => {
    setEditingId(String(p._id));
    setForm({
      name: String(p.name || ''),
      code: String(p.code || ''),
      category: String(p.category || 'custom'),
      description: String(p.description || ''),
      durationDays: String(p.durationDays || 30),
      price: String(p.price || 0),
      joiningFee: String(p.joiningFee || 0),
      maxDiscountPercent: String(p.maxDiscountPercent || 20),
      benefitsText: ((p.benefits as string[]) || []).join(', '),
      isActive: Boolean(p.isActive),
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Membership Plans"
        subtitle="Configure pricing, durations, joining fees, and member benefits"
        actions={
          hasPermission('plans:manage') && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Create Plan
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : plans.length === 0 ? (
        <EmptyState title="No membership plans" description="Create your first gym membership plan." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {plans.map((p: Record<string, unknown>) => (
            <Card key={String(p._id)} className="flex flex-col">
              <CardHeader
                title={String(p.name)}
                subtitle={`${String(p.code)} • ${String(p.durationDays)} Days`}
                action={
                  <Badge variant={p.isActive ? 'success' : 'default'}>
                    {p.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                }
              />
              <CardBody className="flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-slate-900 tabular-nums">
                      {formatCurrency(Number(p.price), gym?.currency, gym?.currencySymbol)}
                    </span>
                    {Number(p.joiningFee) > 0 && (
                      <span className="text-xs text-slate-500">
                        + {formatCurrency(Number(p.joiningFee), gym?.currency, gym?.currencySymbol)} joining
                      </span>
                    )}
                  </div>
                  {p.description ? (
                    <p className="text-xs text-slate-500 mt-2">{String(p.description)}</p>
                  ) : null}
                  <ul className="mt-3 space-y-1.5">
                    {((p.benefits as string[]) || []).map((b, idx) => (
                      <li key={idx} className="flex items-center gap-1.5 text-xs text-slate-700">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {hasPermission('plans:manage') && (
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <Button variant="outline" size="sm" onClick={() => openEdit(p)}>
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setArchiveTarget({ _id: String(p._id), name: String(p.name) })}
                    >
                      <Archive className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Membership Plan' : 'Create Membership Plan'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Plan Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label="Plan Code"
              required
              placeholder="e.g. PRO-90"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            />
            <Select
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half_yearly">Half-Yearly</option>
              <option value="annual">Annual</option>
              <option value="personal_training">Personal Training</option>
              <option value="couple">Couple</option>
              <option value="custom">Custom</option>
            </Select>
            <Input
              label="Duration (Days)"
              type="number"
              min="1"
              required
              value={form.durationDays}
              onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
            />
            <Input
              label="Price"
              type="number"
              min="0"
              required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <Input
              label="Joining Fee"
              type="number"
              min="0"
              value={form.joiningFee}
              onChange={(e) => setForm({ ...form, joiningFee: e.target.value })}
            />
          </div>
          <Input
            label="Benefits (comma-separated)"
            value={form.benefitsText}
            onChange={(e) => setForm({ ...form, benefitsText: e.target.value })}
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editingId ? 'Save Plan' : 'Create Plan'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && archiveMutation.mutate(archiveTarget._id)}
        loading={archiveMutation.isPending}
        title="Archive Membership Plan?"
        confirmLabel="Archive Plan"
        message={`Archive "${archiveTarget?.name}"? Existing member subscriptions using this plan will remain unaffected.`}
      />
    </div>
  );
}
