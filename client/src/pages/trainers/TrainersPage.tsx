import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dumbbell, Plus, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';

export function TrainersPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    experienceYears: '2',
    qualificationsText: 'ACE Certified PT',
    specializationsText: 'Strength Training, Fat Loss',
    bio: '',
  });

  const { data: trainers = [], isLoading } = useQuery({
    queryKey: ['trainers'],
    queryFn: async () => (await api.get('/trainers')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post('/trainers', {
        name: form.name,
        phone: form.phone,
        email: form.email,
        experienceYears: Number(form.experienceYears || 0),
        qualifications: form.qualificationsText.split(',').map((s) => s.trim()).filter(Boolean),
        specializations: form.specializationsText.split(',').map((s) => s.trim()).filter(Boolean),
        bio: form.bio,
      }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Trainer profile created' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['trainers'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trainers & Coaches"
        subtitle="Manage trainer qualifications, specializations, and assigned members"
        actions={
          hasPermission('trainers:manage') && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Trainer
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : trainers.length === 0 ? (
        <EmptyState title="No trainers added yet" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {trainers.map((t: Record<string, unknown>) => (
            <Card key={String(t._id)}>
              <CardHeader
                title={String(t.name)}
                subtitle={`${String(t.phone)} • ${String(t.experienceYears)} yrs exp`}
                action={<Badge variant={t.isActive ? 'success' : 'default'}>{t.isActive ? 'Active' : 'Inactive'}</Badge>}
              />
              <CardBody className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {((t.specializations as string[]) || []).map((s, idx) => (
                    <Badge key={idx} variant="purple">{s}</Badge>
                  ))}
                </div>
                <p className="text-slate-600">
                  <strong>Certifications:</strong> {((t.qualifications as string[]) || []).join(', ') || '—'}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-slate-700 font-medium">
                  <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {String(t.assignedMembersCount || 0)} Members</span>
                  <span className="flex items-center gap-1"><Dumbbell className="h-3.5 w-3.5" /> {String(t.activeWorkoutPlansCount || 0)} Plans</span>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Add Trainer Profile">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Trainer Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Phone" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="Experience (Years)" type="number" min="0" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} />
          </div>
          <Input label="Qualifications (comma-separated)" value={form.qualificationsText} onChange={(e) => setForm({ ...form, qualificationsText: e.target.value })} />
          <Input label="Specializations (comma-separated)" value={form.specializationsText} onChange={(e) => setForm({ ...form, specializationsText: e.target.value })} />
          <Textarea label="Bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Save Trainer</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
