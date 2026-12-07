import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { PageHeader, Skeleton } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';

export function RolesPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [draftPerms, setDraftPerms] = useState<string[] | null>(null);

  const { data: roles = [], isLoading: loadingRoles } = useQuery({
    queryKey: ['roles-list'],
    queryFn: async () => (await api.get('/staff/roles')).data.data,
  });

  const { data: permissions = [] } = useQuery({
    queryKey: ['permissions-catalog'],
    queryFn: async () => (await api.get('/staff/permissions')).data.data,
  });

  const activeRole =
    roles.find((r: { _id: string }) => r._id === selectedRoleId) || roles[0] || null;
  const currentPerms = draftPerms ?? (activeRole?.permissions || []);

  const saveMutation = useMutation({
    mutationFn: async () =>
      api.put(`/staff/roles/${activeRole._id}`, { permissions: currentPerms }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Role permissions updated' });
      setDraftPerms(null);
      qc.invalidateQueries({ queryKey: ['roles-list'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Error', description: getErrorMessage(err) }),
  });

  const grouped = permissions.reduce(
    (acc: Record<string, Array<{ key: string; label: string; description: string }>>, p: { module: string; key: string; label: string; description: string }) => {
      acc[p.module] = acc[p.module] || [];
      acc[p.module].push(p);
      return acc;
    },
    {}
  );

  const togglePerm = (key: string) => {
    if (!hasPermission('roles:manage') || activeRole?.slug === 'owner') return;
    const set = new Set<string>(currentPerms);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    setDraftPerms(Array.from(set));
  };

  if (loadingRoles) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roles & Permissions"
        subtitle="Backend-enforced Role-Based Access Control (RBAC) for your gym staff"
        actions={
          draftPerms &&
          hasPermission('roles:manage') && (
            <Button size="sm" loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              Save Permission Changes
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader title="Roles" />
          <div className="divide-y divide-slate-100">
            {roles.map((r: { _id: string; name: string; slug: string; permissions: string[] }) => (
              <button
                key={r._id}
                type="button"
                onClick={() => {
                  setSelectedRoleId(r._id);
                  setDraftPerms(null);
                }}
                className={`w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center justify-between ${
                  activeRole?._id === r._id ? 'bg-brand-50/60 border-l-2 border-brand-600' : ''
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{r.name}</p>
                  <p className="text-xs text-slate-500">{r.permissions.length} permissions</p>
                </div>
                <Shield className="h-4 w-4 text-slate-400" />
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader
            title={activeRole ? `${activeRole.name} Permissions` : 'Select a Role'}
            subtitle={activeRole?.description}
            action={
              activeRole?.slug === 'owner' && <Badge variant="purple">Immutable Full Access</Badge>
            }
          />
          <CardBody className="space-y-6">
            {Object.entries(grouped).map(([moduleName, perms]) => (
              <div key={moduleName}>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  {moduleName}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(perms as Array<{ key: string; label: string; description: string }>).map((p) => {
                    const checked = currentPerms.includes(p.key);
                    return (
                      <label
                        key={p.key}
                        className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer ${
                          checked ? 'border-brand-300 bg-brand-50/30' : 'border-slate-200'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!hasPermission('roles:manage') || activeRole?.slug === 'owner'}
                          onChange={() => togglePerm(p.key)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600"
                        />
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{p.label}</p>
                          <p className="text-[11px] text-slate-500">{p.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
