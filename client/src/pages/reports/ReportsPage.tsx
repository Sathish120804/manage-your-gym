import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { EmptyState, ErrorState, PageHeader, SearchInput, Skeleton } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';

const REPORT_LIST = [
  { key: 'member-growth', label: '1. Member Growth Report', financial: false },
  { key: 'daily-revenue', label: '2. Daily Revenue Report', financial: true },
  { key: 'monthly-revenue', label: '3. Monthly Revenue Report', financial: true },
  { key: 'yearly-revenue', label: '4. Yearly Revenue Report', financial: true },
  { key: 'payment-collection', label: '5. Payment Collection Report', financial: true },
  { key: 'pending-dues', label: '6. Pending Dues Report', financial: true },
  { key: 'expenses', label: '7. Expense Report', financial: true },
  { key: 'membership-expiry', label: '8. Membership Expiry Report', financial: false },
  { key: 'membership-renewal', label: '9. Membership Renewal Report', financial: false },
  { key: 'attendance', label: '10. Attendance Report', financial: false },
  { key: 'peak-hours', label: '11. Peak Hours Report', financial: false },
  { key: 'lead-conversion', label: '12. Lead Conversion Report', financial: false },
  { key: 'trainer-performance', label: '13. Trainer Performance Report', financial: false },
  { key: 'member-retention', label: '14. Member Retention Report', financial: false },
];

export function ReportsPage() {
  const { hasPermission } = useAuth();
  const canViewRevenue = hasPermission('reports:revenue');
  const availableReports = REPORT_LIST.filter((r) => !r.financial || canViewRevenue);

  const [reportType, setReportType] = useState(availableReports[0]?.key || 'member-growth');
  const [startDate, setStartDate] = useState(dayjs().subtract(90, 'day').format('YYYY-MM-DD'));
  const [endDate, setEndDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['report', reportType, startDate, endDate],
    queryFn: async () =>
      (await api.get(`/reports/${reportType}`, { params: { startDate, endDate } })).data.data,
  });

  const handleExport = (format: 'pdf' | 'xlsx' | 'csv') => {
    window.open(
      `/api/reports/${reportType}?startDate=${startDate}&endDate=${endDate}&export=${format}`,
      '_blank'
    );
  };

  const rows = (data?.rows || []).filter((row: Record<string, unknown>) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Business Analytics"
        subtitle="Generate, filter, print, and export operational and financial reports"
        actions={
          <div className="flex flex-wrap gap-2 no-print">
            {hasPermission('reports:export') && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
                  <Download className="h-3.5 w-3.5" /> PDF
                </Button>
              </>
            )}
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        }
      />

      <Card className="no-print">
        <CardBody className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Select Report</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              {availableReports.map((r) => (
                <option key={r.key} value={r.key}>{r.label}</option>
              ))}
            </select>
          </div>
          <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="End Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <SearchInput value={search} onChange={setSearch} placeholder="Filter rows..." />
        </CardBody>
      </Card>

      {isLoading ? (
        <Skeleton className="h-72" />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : (
        <Card>
          <CardHeader
            title={data?.title || 'Report'}
            subtitle={`${rows.length} rows (${startDate} to ${endDate})`}
          />
          {rows.length === 0 ? (
            <EmptyState title="No data in selected date range" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {data.columns.map((col: { key: string; header: string }) => (
                      <th key={col.key} className="py-3 px-4">{col.header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row: Record<string, unknown>, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/80">
                      {data.columns.map((col: { key: string }) => (
                        <td key={col.key} className="py-2.5 px-4 text-xs tabular-nums">
                          {String(row[col.key] ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
