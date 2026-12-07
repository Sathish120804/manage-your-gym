import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageHeader, Pagination, SearchInput, Skeleton } from '@/components/ui/DataTable';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function AuditLogsPage() {
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('all');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', search, module, page],
    queryFn: async () =>
      (await api.get('/audit-logs', { params: { search, module, page, limit: 20 } })).data,
  });

  const logs = data?.data || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity & Audit Logs"
        subtitle="Immutable record of administrative, financial, and operational actions"
      />

      <Card>
        <CardHeader
          title="Audit Trail"
          action={
            <div className="flex flex-wrap gap-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search action or user..." className="w-64" />
              <select
                value={module}
                onChange={(e) => {
                  setModule(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Modules</option>
                <option value="auth">Auth</option>
                <option value="members">Members</option>
                <option value="memberships">Memberships</option>
                <option value="attendance">Attendance</option>
                <option value="payments">Payments</option>
                <option value="expenses">Expenses</option>
                <option value="enquiries">Enquiries</option>
                <option value="staff">Staff & Roles</option>
                <option value="settings">Settings</option>
              </select>
            </div>
          }
        />

        {isLoading ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : logs.length === 0 ? (
          <EmptyState title="No audit logs found" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {logs.map((log: Record<string, unknown>) => (
                    <tr key={String(log._id)} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 text-xs whitespace-nowrap text-slate-500">
                        {formatDateTime(String(log.createdAt))}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-semibold text-slate-900">{String(log.userName)}</p>
                        <p className="text-slate-400 capitalize">{String(log.userRole)}</p>
                      </td>
                      <td className="py-3 px-4"><Badge>{String(log.module)}</Badge></td>
                      <td className="py-3 px-4 font-mono text-xs text-brand-700">{String(log.action)}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{String(log.description)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
