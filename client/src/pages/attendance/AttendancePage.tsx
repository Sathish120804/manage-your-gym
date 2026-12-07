import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, Fingerprint, LogIn, LogOut, QrCode } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { PageHeader, Pagination, SearchInput, Skeleton } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function AttendancePage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [lookupQuery, setLookupQuery] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [scannerActive, setScannerActive] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const [recordSearch, setRecordSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['attendance-summary'],
    queryFn: async () => (await api.get('/attendance/summary')).data.data,
    refetchInterval: 15000,
  });

  const { data: lookupResults = [] } = useQuery({
    queryKey: ['attendance-lookup', lookupQuery],
    queryFn: async () => (await api.get('/attendance/lookup', { params: { q: lookupQuery } })).data.data,
    enabled: lookupQuery.trim().length >= 2 && hasPermission('attendance:manage'),
  });

  const { data: recordsData, isLoading: loadingRecords } = useQuery({
    queryKey: ['attendance-records', recordSearch, statusFilter, page],
    queryFn: async () =>
      (
        await api.get('/attendance', {
          params: { search: recordSearch, status: statusFilter, page, limit: 15 },
        })
      ).data,
  });

  const checkInMutation = useMutation({
    mutationFn: async (payload: { memberId?: string; qrPayload?: string; method?: string }) =>
      api.post('/attendance/check-in', payload),
    onSuccess: (res) => {
      toast({ type: 'success', title: res.data.message || 'Checked in!' });
      setLookupQuery('');
      setQrInput('');
      qc.invalidateQueries({ queryKey: ['attendance-summary'] });
      qc.invalidateQueries({ queryKey: ['attendance-records'] });
      qc.invalidateQueries({ queryKey: ['attendance-lookup'] });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Check-in blocked', description: getErrorMessage(err) });
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: async (payload: { attendanceId?: string; memberId?: string }) =>
      api.post('/attendance/check-out', payload),
    onSuccess: () => {
      toast({ type: 'success', title: 'Checked out successfully' });
      qc.invalidateQueries({ queryKey: ['attendance-summary'] });
      qc.invalidateQueries({ queryKey: ['attendance-records'] });
      qc.invalidateQueries({ queryKey: ['attendance-lookup'] });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Check-out failed', description: getErrorMessage(err) });
    },
  });

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setScannerActive(false);
  };

  const startScanner = async () => {
    try {
      setScannerActive(true);
      const scanner = new Html5Qrcode('qr-reader-container');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          stopScanner();
          checkInMutation.mutate({ qrPayload: decodedText, method: 'qr' });
        },
        () => {
          // ignore scan frame misses
        }
      );
    } catch (err) {
      setScannerActive(false);
      toast({
        type: 'error',
        title: 'Camera unavailable',
        description: 'Could not access camera. Use manual QR token input or member search.',
      });
    }
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const records = recordsData?.data || [];
  const meta = recordsData?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Reception Desk"
        subtitle="Fast member check-in, check-out, QR scanning, and live gym floor occupancy"
      />

      {/* Summary KPIs */}
      {loadingSummary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Currently Inside</p><p className="text-2xl font-bold text-indigo-600">{summary?.currentlyInsideCount ?? 0}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Total Visits Today</p><p className="text-2xl font-bold text-slate-900">{summary?.totalVisitsToday ?? 0}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Check-Ins Today</p><p className="text-2xl font-bold text-emerald-600">{summary?.totalCheckInsToday ?? 0}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Check-Outs Today</p><p className="text-2xl font-bold text-slate-700">{summary?.totalCheckOutsToday ?? 0}</p></CardBody></Card>
          <Card><CardBody className="p-4"><p className="text-xs text-slate-500">Avg Duration</p><p className="text-2xl font-bold text-sky-600">{summary?.averageDurationMinutes ?? 0}m</p></CardBody></Card>
        </div>
      )}

      {/* Biometric Abstraction Status */}
      {summary?.biometric && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <Fingerprint className="h-4 w-4 text-slate-500 shrink-0" />
          <span>
            <strong>Biometric Hardware:</strong> {summary.biometric.message}
          </span>
        </div>
      )}

      {/* Reception Desk: Search + QR + Currently Inside */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {hasPermission('attendance:manage') && (
          <Card className="lg:col-span-2">
            <CardHeader title="Reception Check-In / Check-Out" subtitle="Search by Member ID, name, mobile, or scan Member QR" />
            <CardBody className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <SearchInput
                    value={lookupQuery}
                    onChange={setLookupQuery}
                    placeholder="Type Member ID (GYM-0001), name, or mobile..."
                  />
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 max-h-60 overflow-y-auto">
                    {lookupQuery.trim().length < 2 ? (
                      <p className="p-4 text-xs text-slate-400">
                        Enter at least 2 characters to look up a member.
                      </p>
                    ) : lookupResults.length === 0 ? (
                      <p className="p-4 text-xs text-slate-400">No matching members found.</p>
                    ) : (
                      lookupResults.map((m: Record<string, unknown>) => (
                        <div key={String(m._id)} className="p-3 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{String(m.fullName)}</p>
                            <p className="text-xs text-slate-500">
                              {String(m.memberId)} • {String(m.mobile)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={String(m.membershipStatus)} />
                            {m.activeSession ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => checkOutMutation.mutate({ memberId: String(m._id) })}
                              >
                                <LogOut className="h-3.5 w-3.5" /> Out
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() =>
                                  checkInMutation.mutate({
                                    memberId: String(m._id),
                                    method: 'search_name',
                                  })
                                }
                              >
                                <LogIn className="h-3.5 w-3.5" /> In
                              </Button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* QR Scanner */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <QrCode className="h-4 w-4 text-brand-600" /> QR Code Scanner
                    </span>
                    {!scannerActive ? (
                      <Button size="sm" variant="outline" onClick={startScanner}>
                        <Camera className="h-3.5 w-3.5" /> Start Camera
                      </Button>
                    ) : (
                      <Button size="sm" variant="danger" onClick={stopScanner}>
                        <CameraOff className="h-3.5 w-3.5" /> Stop Camera
                      </Button>
                    )}
                  </div>
                  <div
                    id="qr-reader-container"
                    className="rounded-lg border border-dashed border-slate-300 bg-slate-50 min-h-[140px] flex items-center justify-center overflow-hidden text-xs text-slate-400"
                  >
                    {!scannerActive && 'Camera scanner idle'}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (qrInput.trim()) {
                        checkInMutation.mutate({ qrPayload: qrInput.trim(), method: 'qr' });
                      }
                    }}
                    className="flex gap-2"
                  >
                    <Input
                      placeholder="Or paste QR token / JSON..."
                      value={qrInput}
                      onChange={(e) => setQrInput(e.target.value)}
                    />
                    <Button type="submit" size="md" loading={checkInMutation.isPending}>
                      Verify QR
                    </Button>
                  </form>
                </div>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Currently Inside */}
        <Card>
          <CardHeader title={`Currently Inside (${summary?.currentlyInsideCount ?? 0})`} />
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {(summary?.currentlyInside || []).length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No members currently checked in.</p>
            ) : (
              summary.currentlyInside.map((a: Record<string, unknown>) => {
                const m = a.memberId as { fullName?: string; memberId?: string } | null;
                return (
                  <div key={String(a._id)} className="px-4 py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{m?.fullName}</p>
                      <p className="text-[11px] text-slate-500">
                        {m?.memberId} • In at {formatDateTime(String(a.checkInTime))}
                      </p>
                    </div>
                    {hasPermission('attendance:manage') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => checkOutMutation.mutate({ attendanceId: String(a._id) })}
                      >
                        Check Out
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Attendance Records Table */}
      <Card>
        <CardHeader
          title="Attendance Logs"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={recordSearch}
                onChange={(v) => {
                  setRecordSearch(v);
                  setPage(1);
                }}
                placeholder="Filter by member..."
                className="w-56"
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Status</option>
                <option value="checked_in">Checked In</option>
                <option value="checked_out">Checked Out</option>
              </select>
            </div>
          }
        />
        {loadingRecords ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Entry Date</th>
                    <th className="py-3 px-4">Check-In</th>
                    <th className="py-3 px-4">Check-Out</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {records.map((r: Record<string, unknown>) => {
                    const m = r.memberId as { fullName?: string; memberId?: string } | null;
                    return (
                      <tr key={String(r._id)} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{m?.fullName}</p>
                          <p className="text-xs text-slate-500">{m?.memberId}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">{String(r.entryDate)}</td>
                        <td className="py-3 px-4 text-xs">{formatDateTime(String(r.checkInTime))}</td>
                        <td className="py-3 px-4 text-xs">
                          {r.checkOutTime ? formatDateTime(String(r.checkOutTime)) : '—'}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {r.durationMinutes ? `${String(r.durationMinutes)} min` : '—'}
                        </td>
                        <td className="py-3 px-4 text-xs uppercase">{String(r.method)}</td>
                        <td className="py-3 px-4"><StatusBadge status={String(r.status)} /></td>
                      </tr>
                    );
                  })}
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
