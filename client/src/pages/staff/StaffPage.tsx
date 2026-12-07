import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Plus, Power } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader, Skeleton } from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function StaffPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', roleId: '' });
  const [historyTarget, setHistoryTarget] = useState<{
    name: string;
    loginHistory: Array<{ ip?: string; userAgent?: string; loggedInAt: string }>;
  } | null>(null);

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff-list'],
    queryFn: async () => (await api.get('/staff')).data.data,
  });

  const { data: roles = [] } = useQuery({
    queryKey: ['roles-list'],
    queryFn: async () => (await api.get('/staff/roles')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async () => api.post('/staff', form),
    onSuccess: () => {
      toast({ type: 'success', title: 'Staff account created' });
      setAddOpen(false);
      setForm({ name: '', email: '', phone: '', password: '', roleId: '' });
      qc.invalidateQueries({ queryKey: ['staff-list'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.put(`/staff/${id}`, { isActive }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Staff status updated' });
      qc.invalidateQueries({ queryKey: ['staff-list'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Management"
        subtitle="Manage receptionists, trainers, accountants, managers, and login history"
        actions={
          hasPermission('staff:manage') && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Staff Account
            </Button>
          )
        }
      />

      <Card>
        {isLoading ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {staff.map((s: Record<string, unknown>) => {
                  const role = s.roleId as { name?: string } | null;
                  return (
                    <tr key={String(s._id)} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{String(s.name)}</p>
                        <p className="text-xs text-slate-500">{String(s.email)}</p>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="purple">{role?.name || String(s.roleSlug)}</Badge>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {s.lastLoginAt ? formatDateTime(String(s.lastLoginAt)) : 'Never'}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={s.isActive ? 'success' : 'danger'}>
                          {s.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setHistoryTarget({
                                name: String(s.name),
                                loginHistory: (s.loginHistory as []) || [],
                              })
                            }
                            title="Login History"
                          >
                            <History className="h-3.5 w-3.5" />
                          </Button>
                          {hasPermission('staff:manage') && !s.isOwner && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                toggleMutation.mutate({ id: String(s._id), isActive: !s.isActive })
                              }
                              title={s.isActive ? 'Deactivate' : 'Activate'}
                            >
                              <Power className={`h-3.5 w-3.5 ${s.isActive ? 'text-rose-600' : 'text-emerald-600'}`} />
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
        )}
      </Card>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Create Staff Account">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
          <Input label="Full Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Role" required value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
              <option value="">Select role...</option>
              {roles.filter((r: { slug: string }) => r.slug !== 'owner').map((r: { _id: string; name: string }) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </Select>
            <Input label="Initial Password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create Staff</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Login History — ${historyTarget?.name}`}
      >
        <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto text-xs">
          {(historyTarget?.loginHistory || []).length === 0 ? (
            <p className="text-slate-400">No login history recorded.</p>
          ) : (
            historyTarget?.loginHistory.map((h, i) => (
              <div key={i} className="py-2.5">
                <p className="font-semibold text-slate-800">{formatDateTime(h.loggedInAt)}</p>
                <p className="text-slate-500">IP: {h.ip || '—'} • {h.userAgent?.slice(0, 60) || ''}</p>
              </div>
            ))
          )}
        </div>
      </Dialog>
    </div>
  );
}
