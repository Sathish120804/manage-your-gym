import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';

export function WorkoutsPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    memberId: '',
    trainerId: '',
    title: '',
    goal: 'Hypertrophy',
    trainerNotes: '',
    exercises: [{ dayOfWeek: 'Day 1', name: 'Barbell Squat', sets: 4, reps: '8-10', restSeconds: 90 }],
  });

  const { data: workouts = [], isLoading } = useQuery({
    queryKey: ['workouts'],
    queryFn: async () => (await api.get('/fitness/workouts')).data.data,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['members-mini-wk'],
    queryFn: async () => (await api.get('/members?limit=100')).data.data,
    enabled: open,
  });

  const { data: trainers = [] } = useQuery({
    queryKey: ['trainers-mini-wk'],
    queryFn: async () => (await api.get('/trainers')).data.data,
    enabled: open,
  });

  const createMutation = useMutation({
    mutationFn: async () => api.post('/fitness/workouts', form),
    onSuccess: () => {
      toast({ type: 'success', title: 'Workout plan assigned' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['workouts'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workout Plans"
        subtitle="Create structured exercise routines and assign them to members"
        actions={
          hasPermission('workouts:manage') && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Create Workout Plan
            </Button>
          )
        }
      />

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : workouts.length === 0 ? (
        <EmptyState title="No workout plans created yet" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {workouts.map((w: Record<string, unknown>) => {
            const member = w.memberId as { fullName?: string; memberId?: string } | null;
            const trainer = w.trainerId as { name?: string } | null;
            const exercises = (w.exercises as Array<Record<string, unknown>>) || [];
            return (
              <Card key={String(w._id)}>
                <CardHeader
                  title={String(w.title)}
                  subtitle={`${member?.fullName} (${member?.memberId}) • Coach: ${trainer?.name || '—'}`}
                  action={<StatusBadge status={String(w.status)} />}
                />
                <CardBody className="space-y-3 text-xs">
                  <p className="text-slate-600">
                    <strong>Goal:</strong> {String(w.goal || 'General Fitness')} •{' '}
                    <strong>Start:</strong> {formatDate(String(w.startDate))}
                  </p>
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
                    {exercises.map((ex, i) => (
                      <div key={i} className="px-3 py-2 flex items-center justify-between">
                        <div>
                          <span className="font-semibold text-slate-900">{String(ex.name)}</span>
                          <span className="text-slate-400 ml-2">({String(ex.dayOfWeek)})</span>
                        </div>
                        <span className="font-medium text-brand-700">
                          {String(ex.sets)} × {String(ex.reps)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Create Workout Plan" maxWidth="max-w-2xl">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Member" required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
              <option value="">Select member...</option>
              {members.map((m: { _id: string; fullName: string; memberId: string }) => (
                <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>
              ))}
            </Select>
            <Select label="Trainer" value={form.trainerId} onChange={(e) => setForm({ ...form, trainerId: e.target.value })}>
              <option value="">-- Select Trainer --</option>
              {trainers.map((t: { _id: string; name: string }) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </Select>
            <Input label="Plan Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Input label="Goal" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Exercises</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm({
                    ...form,
                    exercises: [
                      ...form.exercises,
                      { dayOfWeek: 'Day 1', name: '', sets: 3, reps: '10-12', restSeconds: 60 },
                    ],
                  })
                }
              >
                + Add Exercise
              </Button>
            </div>
            {form.exercises.map((ex, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-2">
                  <Input
                    placeholder="Day"
                    value={ex.dayOfWeek}
                    onChange={(e) => {
                      const next = [...form.exercises];
                      next[idx].dayOfWeek = e.target.value;
                      setForm({ ...form, exercises: next });
                    }}
                  />
                </div>
                <div className="col-span-5">
                  <Input
                    placeholder="Exercise name"
                    required
                    value={ex.name}
                    onChange={(e) => {
                      const next = [...form.exercises];
                      next[idx].name = e.target.value;
                      setForm({ ...form, exercises: next });
                    }}
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    type="number"
                    min="1"
                    placeholder="Sets"
                    value={ex.sets}
                    onChange={(e) => {
                      const next = [...form.exercises];
                      next[idx].sets = Number(e.target.value);
                      setForm({ ...form, exercises: next });
                    }}
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    placeholder="Reps"
                    value={ex.reps}
                    onChange={(e) => {
                      const next = [...form.exercises];
                      next[idx].reps = e.target.value;
                      setForm({ ...form, exercises: next });
                    }}
                  />
                </div>
                <div className="col-span-1">
                  {form.exercises.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setForm({
                          ...form,
                          exercises: form.exercises.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Textarea label="Trainer Notes" value={form.trainerNotes} onChange={(e) => setForm({ ...form, trainerNotes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Assign Plan</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
