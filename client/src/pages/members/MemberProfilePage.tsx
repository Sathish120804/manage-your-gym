import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Edit2, QrCode } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ErrorState, PageHeader, Skeleton, Tabs } from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';

export function MemberProfilePage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('overview');
  const [qrOpen, setQrOpen] = useState(false);
  const { gym, hasPermission } = useAuth();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['member-profile', id],
    queryFn: async () => (await api.get(`/members/${id}`)).data.data,
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const { member, memberships, payments, attendance, bodyProgress, workoutPlans, activityHistory, qrDataUrl } = data;
  const currency = gym?.currency || 'INR';
  const symbol = gym?.currencySymbol || '₹';

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'personal', label: 'Personal Details' },
    { key: 'memberships', label: 'Membership', count: memberships.length },
    { key: 'payments', label: 'Payments', count: payments.length },
    { key: 'attendance', label: 'Attendance', count: attendance.length },
    { key: 'progress', label: 'Body Progress', count: bodyProgress.length },
    { key: 'workouts', label: 'Workout Plans', count: workoutPlans.length },
    { key: 'activity', label: 'Activity History', count: activityHistory.length },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${member.fullName} (${member.memberId})`}
        subtitle={`${member.mobile} • Joined ${formatDate(member.registrationDate)}`}
        actions={
          <>
            <StatusBadge status={member.membershipStatus} />
            <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
              <QrCode className="h-3.5 w-3.5" /> QR ID Card
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/api/members/${member._id}/pdf`, '_blank')}
            >
              <Download className="h-3.5 w-3.5" /> PDF Profile
            </Button>
            {hasPermission('members:edit') && (
              <Link to={`/members/${member._id}/edit`}>
                <Button size="sm">
                  <Edit2 className="h-3.5 w-3.5" /> Edit
                </Button>
              </Link>
            )}
          </>
        }
      />

      <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card>
            <CardHeader title="Current Membership" />
            <CardBody className="space-y-2 text-sm">
              {member.currentMembershipId ? (
                <>
                  <p className="font-semibold text-slate-900">
                    {member.currentMembershipId.planSnapshot?.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Valid: {formatDate(member.currentMembershipId.startDate)} –{' '}
                    {formatDate(member.currentMembershipId.endDate)}
                  </p>
                  <p className="text-xs">
                    Balance Due:{' '}
                    <strong className="text-rose-600">
                      {formatCurrency(member.currentMembershipId.outstandingBalance, currency, symbol)}
                    </strong>
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-400">No active membership assigned.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Body Metrics" />
            <CardBody className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-[11px] text-slate-500">Height</p>
                <p className="text-base font-bold">{member.heightCm ? `${member.heightCm} cm` : '—'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Weight</p>
                <p className="text-base font-bold">{member.weightKg ? `${member.weightKg} kg` : '—'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">BMI</p>
                <p className="text-base font-bold text-brand-600">{member.bmi ?? '—'}</p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Trainer & Source" />
            <CardBody className="space-y-1.5 text-xs">
              <p>
                <span className="text-slate-500">Assigned Trainer:</span>{' '}
                <strong>{member.assignedTrainerId?.name || 'Unassigned'}</strong>
              </p>
              <p>
                <span className="text-slate-500">Source:</span>{' '}
                <strong>{member.joiningSource}</strong>
              </p>
              <p>
                <span className="text-slate-500">Age:</span>{' '}
                <strong>{member.age !== null ? `${member.age} yrs` : '—'}</strong>
              </p>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'personal' && (
        <Card>
          <CardHeader title="Personal & Emergency Details" />
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div><span className="text-xs text-slate-500 block">Full Name</span>{member.fullName}</div>
            <div><span className="text-xs text-slate-500 block">Gender</span><span className="capitalize">{member.gender}</span></div>
            <div><span className="text-xs text-slate-500 block">DOB / Age</span>{formatDate(member.dateOfBirth)} ({member.age ?? '—'} yrs)</div>
            <div><span className="text-xs text-slate-500 block">Mobile</span>{member.mobile}</div>
            <div><span className="text-xs text-slate-500 block">Email</span>{member.email || '—'}</div>
            <div><span className="text-xs text-slate-500 block">Address</span>{[member.address, member.city].filter(Boolean).join(', ') || '—'}</div>
            <div><span className="text-xs text-slate-500 block">Emergency Contact</span>{member.emergencyContact?.name ? `${member.emergencyContact.name} (${member.emergencyContact.relationship}) - ${member.emergencyContact.phone}` : '—'}</div>
            <div><span className="text-xs text-slate-500 block">Medical Notes</span>{member.medicalNotes || '—'}</div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'memberships' && (
        <Card>
          <CardHeader title="Membership History" />
          <div className="divide-y divide-slate-100">
            {memberships.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No memberships recorded.</p>
            ) : (
              memberships.map((ms: Record<string, unknown>) => {
                const snap = ms.planSnapshot as { name: string };
                return (
                  <div key={String(ms._id)} className="px-5 py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{snap.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatDate(String(ms.startDate))} – {formatDate(String(ms.endDate))}
                      </p>
                    </div>
                    <div className="text-right">
                      <StatusBadge status={String(ms.status)} />
                      <p className="text-xs text-slate-500 mt-1">
                        Paid {formatCurrency(Number(ms.amountPaid), currency, symbol)} /{' '}
                        {formatCurrency(Number(ms.finalPrice), currency, symbol)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      )}

      {activeTab === 'payments' && (
        <Card>
          <CardHeader title="Payment History" />
          <div className="divide-y divide-slate-100">
            {payments.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No payments recorded or restricted.</p>
            ) : (
              payments.map((p: Record<string, unknown>) => (
                <div key={String(p._id)} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{String(p.paymentId)}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(String(p.paymentDate))} • {String(p.paymentMethod).toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">
                      {formatCurrency(Number(p.amount), currency, symbol)}
                    </span>
                    <StatusBadge status={String(p.status)} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.open(`/api/payments/${p._id}/receipt`, '_blank')}
                    >
                      Receipt
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {activeTab === 'attendance' && (
        <Card>
          <CardHeader title="Recent Attendance" />
          <div className="divide-y divide-slate-100">
            {attendance.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No attendance records.</p>
            ) : (
              attendance.map((a: Record<string, unknown>) => (
                <div key={String(a._id)} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{String(a.entryDate)}</p>
                    <p className="text-xs text-slate-500">
                      In: {formatDateTime(String(a.checkInTime))}
                      {a.checkOutTime ? ` • Out: ${formatDateTime(String(a.checkOutTime))}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.durationMinutes ? (
                      <span className="text-xs text-slate-500">{String(a.durationMinutes)} min</span>
                    ) : null}
                    <StatusBadge status={String(a.status)} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {activeTab === 'progress' && (
        <Card>
          <CardHeader title="Body Progress History" />
          <div className="divide-y divide-slate-100">
            {bodyProgress.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No body measurements recorded.</p>
            ) : (
              bodyProgress.map((b: Record<string, unknown>) => (
                <div key={String(b._id)} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">{formatDate(String(b.measurementDate))}</p>
                    <p className="text-xs text-slate-500">{String(b.notes || '')}</p>
                  </div>
                  <div className="text-xs font-semibold">
                    {String(b.weightKg)} kg • {String(b.heightCm)} cm • BMI {String(b.bmi)}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {activeTab === 'workouts' && (
        <Card>
          <CardHeader title="Assigned Workout Plans" />
          <div className="divide-y divide-slate-100">
            {workoutPlans.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No workout plans assigned.</p>
            ) : (
              workoutPlans.map((w: Record<string, unknown>) => (
                <div key={String(w._id)} className="px-5 py-3">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-slate-900">{String(w.title)}</p>
                    <StatusBadge status={String(w.status)} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Goal: {String(w.goal || 'General')} • {(w.exercises as unknown[])?.length || 0} exercises
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {activeTab === 'activity' && (
        <Card>
          <CardHeader title="Activity & Audit History" />
          <div className="divide-y divide-slate-100">
            {activityHistory.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No activity recorded.</p>
            ) : (
              activityHistory.map((log: Record<string, unknown>) => (
                <div key={String(log._id)} className="px-5 py-3 text-xs flex justify-between gap-4">
                  <div>
                    <p className="font-medium text-slate-800">{String(log.description)}</p>
                    <p className="text-slate-400">
                      By {String(log.userName)} ({String(log.userRole)})
                    </p>
                  </div>
                  <span className="text-slate-400 whitespace-nowrap">
                    {formatDateTime(String(log.createdAt))}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      <Dialog open={qrOpen} onClose={() => setQrOpen(false)} title="Member QR ID Card" maxWidth="max-w-sm">
        <div className="text-center space-y-3">
          <p className="text-sm font-bold text-slate-900">{gym?.name}</p>
          <img src={qrDataUrl} alt="Member QR" className="mx-auto h-48 w-48 rounded-lg border border-slate-200 p-2" />
          <div>
            <p className="text-base font-bold text-slate-900">{member.fullName}</p>
            <p className="text-xs text-slate-500">{member.memberId}</p>
          </div>
          <p className="text-[11px] text-slate-400">
            Scan this QR code at reception for instant check-in/check-out.
          </p>
        </div>
      </Dialog>
    </div>
  );
}
