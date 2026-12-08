import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
} from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api, getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function PlatformEnquiriesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [editStatus, setEditStatus] = useState('NEW');
  const [adminNotes, setAdminNotes] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['platform-enquiries', search, statusFilter, page],
    queryFn: async () =>
      (
        await api.get('/platform-enquiries', {
          params: { search, status: statusFilter, page, limit: 15 },
        })
      ).data,
  });

  const updateMutation = useMutation({
    mutationFn: async () =>
      api.patch(`/platform-enquiries/${selected?._id}`, {
        status: editStatus,
        adminNotes,
      }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Enquiry updated' });
      setSelected(null);
      qc.invalidateQueries({ queryKey: ['platform-enquiries'] });
    },
    onError: (err) => toast({ type: 'error', title: 'Update failed', description: getErrorMessage(err) }),
  });

  const items = data?.data || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform Customization Enquiries"
        subtitle="Review incoming SaaS customization and trial requests submitted on the public website"
      />

      <Card>
        <CardHeader
          title="Incoming Enquiries"
          action={
            <div className="flex flex-wrap gap-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search enquiry..." className="w-60" />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="IN_DISCUSSION">IN_DISCUSSION</option>
                <option value="QUOTED">QUOTED</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
          }
        />

        {isLoading ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : isError ? (
          <div className="p-5"><ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} /></div>
        ) : items.length === 0 ? (
          <EmptyState title="No platform enquiries found" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">ID & Date</th>
                    <th className="py-3 px-4">Contact & Gym</th>
                    <th className="py-3 px-4">Interest</th>
                    <th className="py-3 px-4">Preferred</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((eq: Record<string, unknown>) => (
                    <tr key={String(eq._id)} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 text-xs">
                        <p className="font-mono font-semibold">{String(eq.enquiryId)}</p>
                        <p className="text-slate-400">{formatDateTime(String(eq.createdAt))}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-semibold text-slate-900">{String(eq.name)} — {String(eq.gymName)}</p>
                        <p className="text-slate-500">{String(eq.email)} • {String(eq.phone)}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-medium">{String(eq.enquiryType)}</p>
                        <p className="text-slate-400">{String(eq.gymType)}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">{String(eq.preferredContactMethod)}</td>
                      <td className="py-3 px-4">
                        <Badge variant={eq.status === 'NEW' ? 'purple' : eq.status === 'CLOSED' ? 'default' : 'info'}>
                          {String(eq.status)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelected(eq);
                            setEditStatus(String(eq.status));
                            setAdminNotes(String(eq.adminNotes || ''));
                          }}
                        >
                          Review
                        </Button>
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

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Enquiry ${String(selected?.enquiryId || '')}`}
      >
        {selected && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
            className="space-y-4 text-xs"
          >
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
              <p><strong>From:</strong> {String(selected.name)} ({String(selected.gymName)})</p>
              <p><strong>Contact:</strong> {String(selected.email)} • {String(selected.phone)} ({String(selected.preferredContactMethod)})</p>
              <p><strong>Type:</strong> {String(selected.gymType)} • <strong>Interest:</strong> {String(selected.enquiryType)}</p>
              <p className="pt-1 border-t border-slate-200"><strong>Requirements:</strong> {String(selected.requirements)}</p>
            </div>

            <Select label="Status" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
              <option value="NEW">NEW</option>
              <option value="CONTACTED">CONTACTED</option>
              <option value="IN_DISCUSSION">IN_DISCUSSION</option>
              <option value="QUOTED">QUOTED</option>
              <option value="CLOSED">CLOSED</option>
            </Select>

            <Textarea
              label="Admin Notes"
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
              <Button type="submit" loading={updateMutation.isPending}>Save Status</Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
