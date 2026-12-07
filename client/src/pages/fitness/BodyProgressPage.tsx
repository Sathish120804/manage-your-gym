import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';

export function BodyProgressPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    memberId: '',
    heightCm: '175',
    weightKg: '75',
    bodyFatPercent: '',
    waistCm: '',
    chestCm: '',
    notes: '',
  });

  const { data: members = [] } = useQuery({
    queryKey: ['members-mini-bp'],
    queryFn: async () => (await api.get('/members?limit=100')).data.data,
  });

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['body-progress', selectedMemberId],
    queryFn: async () =>
      (await api.get('/fitness/body-progress', { params: { memberId: selectedMemberId || undefined } })).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post('/fitness/body-progress', {
        memberId: form.memberId,
        heightCm: Number(form.heightCm),
        weightKg: Number(form.weightKg),
        bodyFatPercent: form.bodyFatPercent ? Number(form.bodyFatPercent) : null,
        waistCm: form.waistCm ? Number(form.waistCm) : null,
        chestCm: form.chestCm ? Number(form.chestCm) : null,
        notes: form.notes,
      }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Measurement recorded' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['body-progress'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const chartData = [...records]
    .reverse()
    .map((r: Record<string, unknown>) => ({
      date: formatDate(String(r.measurementDate), 'DD MMM'),
      weight: Number(r.weightKg),
      bmi: Number(r.bmi),
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Body Progress & BMI Tracking"
        subtitle="Monitor member weight, BMI, and body measurements over time"
        actions={
          <div className="flex gap-2">
            <select
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs"
            >
              <option value="">All Members</option>
              {members.map((m: { _id: string; fullName: string; memberId: string }) => (
                <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>
              ))}
            </select>
            {hasPermission('body_progress:manage') && (
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Record Measurement
              </Button>
            )}
          </div>
        }
      />

      {selectedMemberId && chartData.length > 0 && (
        <Card>
          <CardHeader title="Weight & BMI Progression" />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#4F46E5" strokeWidth={2} />
                <Line type="monotone" dataKey="bmi" name="BMI" stroke="#10B981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="Measurement History" />
        {isLoading ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : records.length === 0 ? (
          <EmptyState title="No measurements recorded" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Height</th>
                  <th className="py-3 px-4">Weight</th>
                  <th className="py-3 px-4">BMI</th>
                  <th className="py-3 px-4">Body Fat %</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((r: Record<string, unknown>) => {
                  const m = r.memberId as { fullName?: string; memberId?: string } | null;
                  return (
                    <tr key={String(r._id)}>
                      <td className="py-3 px-4 text-xs">{formatDate(String(r.measurementDate))}</td>
                      <td className="py-3 px-4 font-semibold">{m?.fullName} ({m?.memberId})</td>
                      <td className="py-3 px-4 text-xs">{String(r.heightCm)} cm</td>
                      <td className="py-3 px-4 text-xs font-semibold">{String(r.weightKg)} kg</td>
                      <td className="py-3 px-4 text-xs font-bold text-brand-600">{String(r.bmi)}</td>
                      <td className="py-3 px-4 text-xs">{r.bodyFatPercent ? `${String(r.bodyFatPercent)}%` : '—'}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{String(r.notes || '—')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Record Body Measurement">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
          <Select label="Member" required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
            <option value="">Select member...</option>
            {members.map((m: { _id: string; fullName: string; memberId: string }) => (
              <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Height (cm)" type="number" required value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} />
            <Input label="Weight (kg)" type="number" step="0.1" required value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />
            <Input label="Body Fat %" type="number" step="0.1" value={form.bodyFatPercent} onChange={(e) => setForm({ ...form, bodyFatPercent: e.target.value })} />
            <Input label="Waist (cm)" type="number" step="0.1" value={form.waistCm} onChange={(e) => setForm({ ...form, waistCm: e.target.value })} />
          </div>
          <Input label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Save Measurement</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
