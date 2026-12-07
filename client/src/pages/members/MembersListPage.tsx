import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Download, Edit2, Eye, RotateCcw, UserPlus } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
  Tabs,
} from '@/components/ui/DataTable';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';

export function MembersListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || 'all';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [archiveTarget, setArchiveTarget] = useState<{ _id: string; fullName: string; isArchived: boolean } | null>(null);

  const { gym, hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['members', status, search, page, sortBy, sortOrder],
    queryFn: async () => {
      const res = await api.get('/members', {
        params: { status, search, page, limit: 15, sortBy, sortOrder },
      });
      return res.data;
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (target: { _id: string; isArchived: boolean }) => {
      const endpoint = target.isArchived
        ? `/members/${target._id}/restore`
        : `/members/${target._id}/archive`;
      return api.post(endpoint);
    },
    onSuccess: (_, target) => {
      toast({
        type: 'success',
        title: target.isArchived ? 'Member restored' : 'Member archived (history preserved)',
      });
      setArchiveTarget(null);
      qc.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Action failed', description: getErrorMessage(err) });
    },
  });

  const statusCounts = data?.meta?.statusCounts || {};
  const members = data?.data || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  const tabs = [
    { key: 'all', label: 'All Members', count: statusCounts.all },
    { key: 'active', label: 'Active', count: statusCounts.active },
    { key: 'inactive', label: 'Inactive', count: statusCounts.inactive },
    { key: 'expired', label: 'Expired', count: statusCounts.expired },
    { key: 'suspended', label: 'Suspended', count: statusCounts.suspended },
    { key: 'frozen', label: 'Frozen', count: statusCounts.frozen },
    { key: 'archived', label: 'Archived', count: statusCounts.archived },
  ];

  const handleExport = (format: 'xlsx' | 'csv') => {
    window.open(`/api/members/export?format=${format}&status=${status}`, '_blank');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Member Directory"
        subtitle="Manage gym members, profiles, body metrics, and membership statuses"
        actions={
          <>
            {hasPermission('members:export') && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {hasPermission('members:create') && (
              <Link to="/members/new">
                <Button size="sm">
                  <UserPlus className="h-3.5 w-3.5" /> Add Member
                </Button>
              </Link>
            )}
          </>
        }
      />

      <Card>
        <div className="px-5 pt-2">
          <Tabs
            tabs={tabs}
            active={status}
            onChange={(next) => {
              setPage(1);
              setSearchParams({ status: next });
            }}
          />
        </div>

        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by name, Member ID, mobile, email..."
            className="w-full sm:w-80"
          />
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Sort by:</span>
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [f, o] = e.target.value.split(':') as [string, 'asc' | 'desc'];
                setSortBy(f);
                setSortOrder(o);
              }}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="fullName:asc">Name (A-Z)</option>
              <option value="memberId:asc">Member ID</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-5">
            <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
          </div>
        ) : members.length === 0 ? (
          <EmptyState
            title="No members found"
            description="Try adjusting your search or filter, or register a new gym member."
            action={
              hasPermission('members:create') && (
                <Link to="/members/new">
                  <Button size="sm">Add Member</Button>
                </Link>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Plan & Expiry</th>
                    <th className="py-3 px-4">Balance Due</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {members.map((m: Record<string, unknown>) => {
                    const ms = m.currentMembershipId as {
                      planSnapshot?: { name?: string };
                      endDate?: string;
                      outstandingBalance?: number;
                    } | null;
                    return (
                      <tr key={String(m._id)} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <Link
                            to={`/members/${m._id}`}
                            className="font-semibold text-slate-900 hover:text-brand-600"
                          >
                            {String(m.fullName)}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {String(m.memberId)} •{' '}
                            {m.age !== null && m.age !== undefined ? `${m.age} yrs` : 'Age —'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="text-slate-800">{String(m.mobile)}</p>
                          <p className="text-slate-400">{String(m.email || '—')}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-medium text-slate-800">
                            {ms?.planSnapshot?.name || 'No active plan'}
                          </p>
                          <p className="text-slate-400">
                            {ms?.endDate ? `Exp: ${formatDate(ms.endDate)}` : '—'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold tabular-nums">
                          {ms?.outstandingBalance ? (
                            <span className="text-rose-600">
                              {formatCurrency(ms.outstandingBalance, gym?.currency, gym?.currencySymbol)}
                            </span>
                          ) : (
                            <span className="text-emerald-600">Cleared</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={String(m.membershipStatus)} />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <Link to={`/members/${m._id}`}>
                              <Button variant="ghost" size="sm" title="View Profile">
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                            {hasPermission('members:edit') && !m.isArchived && (
                              <Link to={`/members/${m._id}/edit`}>
                                <Button variant="ghost" size="sm" title="Edit">
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            )}
                            {hasPermission('members:archive') && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title={m.isArchived ? 'Restore' : 'Archive'}
                                onClick={() =>
                                  setArchiveTarget({
                                    _id: String(m._id),
                                    fullName: String(m.fullName),
                                    isArchived: Boolean(m.isArchived),
                                  })
                                }
                              >
                                {m.isArchived ? (
                                  <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Archive className="h-3.5 w-3.5 text-slate-500" />
                                )}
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
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && archiveMutation.mutate(archiveTarget)}
        loading={archiveMutation.isPending}
        variant={archiveTarget?.isArchived ? 'primary' : 'danger'}
        title={archiveTarget?.isArchived ? 'Restore Member?' : 'Archive Member?'}
        confirmLabel={archiveTarget?.isArchived ? 'Restore' : 'Archive'}
        message={
          archiveTarget?.isArchived
            ? `Restore ${archiveTarget.fullName} back to the active directory?`
            : `Archive ${archiveTarget?.fullName}? Their financial and attendance history will be safely preserved.`
        }
      />
    </div>
  );
}
