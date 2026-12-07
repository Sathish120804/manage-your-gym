import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Cake,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  FilePlus2,
  Receipt,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ErrorState, PageHeader, Skeleton } from '@/components/ui/DataTable';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';

const CHART_COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#0EA5E9', '#EC4899', '#8B5CF6'];

export function DashboardPage() {
  const { gym, hasPermission } = useAuth();
  const [revenuePeriod, setRevenuePeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [attendancePeriod, setAttendancePeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard-overview', revenuePeriod, attendancePeriod],
    queryFn: async () => {
      const res = await api.get(
        `/dashboard/overview?revenuePeriod=${revenuePeriod}&attendancePeriod=${attendancePeriod}`
      );
      return res.data.data;
    },
  });

  const currency = gym?.currency || 'INR';
  const symbol = gym?.currencySymbol || '₹';

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;
  }

  const { kpis, charts, sections, canViewFinance } = data;

  const kpiCards = [
    { label: 'Total Members', value: kpis.totalMembers, icon: Users, color: 'text-slate-900', link: '/members' },
    { label: 'Active Members', value: kpis.activeMembers, icon: UserCheck, color: 'text-emerald-600', link: '/members?status=active' },
    { label: 'New This Month', value: kpis.newMembersThisMonth, icon: UserPlus, color: 'text-brand-600', link: '/members' },
    { label: "Today's Attendance", value: kpis.todaysAttendance, icon: ClipboardCheck, color: 'text-sky-600', link: '/attendance' },
    { label: 'Currently Inside', value: kpis.currentlyInsideGym, icon: Users, color: 'text-indigo-600', link: '/attendance' },
    ...(canViewFinance
      ? [
          {
            label: "Today's Revenue",
            value: formatCurrency(kpis.todaysRevenue, currency, symbol),
            icon: TrendingUp,
            color: 'text-emerald-600',
            link: '/payments',
          },
          {
            label: 'Monthly Revenue',
            value: formatCurrency(kpis.monthlyRevenue, currency, symbol),
            icon: CreditCard,
            color: 'text-emerald-700',
            link: '/payments',
          },
          {
            label: 'Outstanding Dues',
            value: formatCurrency(kpis.outstandingPayments, currency, symbol),
            icon: AlertCircle,
            color: 'text-rose-600',
            link: '/payments',
          },
        ]
      : []),
    {
      label: 'Upcoming Expiries (7d)',
      value: kpis.upcomingExpiries,
      icon: CalendarClock,
      color: 'text-amber-600',
      link: '/memberships',
    },
    ...(canViewFinance
      ? [
          {
            label: 'Monthly Expenses',
            value: formatCurrency(kpis.monthlyExpenses, currency, symbol),
            icon: Receipt,
            color: 'text-slate-700',
            link: '/expenses',
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${gym?.name || 'Gym'} Overview`}
        subtitle="Real-time operations, membership health, attendance, and financial performance"
        actions={
          <div className="flex flex-wrap gap-2">
            {hasPermission('members:create') && (
              <Link to="/members/new">
                <Button size="sm">
                  <UserPlus className="h-3.5 w-3.5" /> Add Member
                </Button>
              </Link>
            )}
            {hasPermission('payments:record') && (
              <Link to="/payments?action=collect">
                <Button size="sm" variant="secondary">
                  <CreditCard className="h-3.5 w-3.5" /> Collect Payment
                </Button>
              </Link>
            )}
            {hasPermission('attendance:manage') && (
              <Link to="/attendance">
                <Button size="sm" variant="outline">
                  <ClipboardCheck className="h-3.5 w-3.5" /> Member Check-in
                </Button>
              </Link>
            )}
            {hasPermission('plans:manage') && (
              <Link to="/plans?action=new">
                <Button size="sm" variant="outline">
                  <FilePlus2 className="h-3.5 w-3.5" /> Add Plan
                </Button>
              </Link>
            )}
            {hasPermission('expenses:manage') && (
              <Link to="/expenses?action=new">
                <Button size="sm" variant="outline">
                  <Receipt className="h-3.5 w-3.5" /> Add Expense
                </Button>
              </Link>
            )}
            {hasPermission('enquiries:manage') && (
              <Link to="/enquiries?action=new">
                <Button size="sm" variant="outline">
                  <UserPlus className="h-3.5 w-3.5" /> Add Enquiry
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {/* 10 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} to={kpi.link}>
              <Card className="hover:border-brand-300 transition-colors h-full">
                <CardBody className="p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                    <Icon className="h-4 w-4 text-slate-400" />
                  </div>
                  <p className={`mt-2 text-2xl font-bold tabular-nums ${kpi.color}`}>
                    {kpi.value}
                  </p>
                </CardBody>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Charts Row 1: Revenue & Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {canViewFinance && (
          <Card>
            <CardHeader
              title="Revenue vs Expenses Analytics"
              subtitle="Actual collected payments vs recorded expenses"
              action={
                <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs">
                  {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setRevenuePeriod(p)}
                      className={`px-2.5 py-1 rounded-md capitalize font-medium ${
                        revenuePeriod === p ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              }
            />
            <CardBody className="h-72">
              {charts.revenueAnalytics.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No financial transactions recorded for this period yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.revenueAnalytics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Collections"
                      stroke="#4F46E5"
                      fill="#EEF2FF"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      name="Expenses"
                      stroke="#EF4444"
                      fill="#FEE2E2"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardBody>
          </Card>
        )}

        <Card>
          <CardHeader
            title="Attendance Analytics"
            subtitle="Member check-in volume over time"
            action={
              <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs">
                {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAttendancePeriod(p)}
                    className={`px-2.5 py-1 rounded-md capitalize font-medium ${
                      attendancePeriod === p ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            }
          />
          <CardBody className="h-72">
            {charts.attendanceAnalytics.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No attendance check-ins recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.attendanceAnalytics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="visits" name="Check-ins" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Charts Row 2: Distribution, Payment Methods, Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader title="Membership Distribution" subtitle="Active & frozen plans by category" />
          <CardBody className="h-64">
            {charts.membershipDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No active memberships yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.membershipDistribution}
                    dataKey="count"
                    nameKey="category"
                    innerRadius={45}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {charts.membershipDistribution.map((_: unknown, idx: number) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>

        {canViewFinance && (
          <Card>
            <CardHeader title="Payment Methods" subtitle="Collected revenue by channel" />
            <CardBody className="h-64">
              {charts.paymentMethods.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No payments recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.paymentMethods} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="method" type="category" width={90} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="total" name="Amount" fill="#10B981" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardBody>
          </Card>
        )}

        <Card>
          <CardHeader title="Peak Gym Hours" subtitle="Hourly check-in density" />
          <CardBody className="h-64">
            {charts.peakHours.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No attendance data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.peakHours}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="visits" name="Visits" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Recent Registrations"
            action={
              <Link to="/members" className="text-xs font-medium text-brand-600 hover:underline">
                View all
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {sections.recentRegistrations.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No members registered yet.</p>
            ) : (
              sections.recentRegistrations.map((m: Record<string, string>) => (
                <Link
                  key={m._id}
                  to={`/members/${m._id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{m.fullName}</p>
                    <p className="text-xs text-slate-500">
                      {m.memberId} • {m.mobile}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={m.membershipStatus} />
                    <p className="text-[11px] text-slate-400 mt-1">{formatDate(m.registrationDate)}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        {canViewFinance && (
          <Card>
            <CardHeader
              title="Recent Transactions"
              action={
                <Link to="/payments" className="text-xs font-medium text-brand-600 hover:underline">
                  View all
                </Link>
              }
            />
            <div className="divide-y divide-slate-100">
              {sections.recentTransactions.length === 0 ? (
                <p className="p-5 text-xs text-slate-400">No transactions recorded yet.</p>
              ) : (
                sections.recentTransactions.map((p: Record<string, unknown>) => {
                  const member = p.memberId as { fullName?: string; memberId?: string } | null;
                  return (
                    <div key={String(p._id)} className="flex items-center justify-between px-5 py-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {member?.fullName || 'Member'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {String(p.paymentId)} • {String(p.paymentMethod).toUpperCase()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold tabular-nums text-emerald-600">
                          {formatCurrency(Number(p.amount), currency, symbol)}
                        </p>
                        <StatusBadge status={String(p.status)} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        )}

        {canViewFinance && (
          <Card>
            <CardHeader
              title="Pending Payments"
              action={
                <Link to="/payments" className="text-xs font-medium text-brand-600 hover:underline">
                  Collect dues
                </Link>
              }
            />
            <div className="divide-y divide-slate-100">
              {sections.pendingPayments.length === 0 ? (
                <p className="p-5 text-xs text-slate-400">No pending dues.</p>
              ) : (
                sections.pendingPayments.map((d: Record<string, unknown>) => {
                  const member = d.memberId as { _id?: string; fullName?: string; memberId?: string } | null;
                  const snap = d.planSnapshot as { name?: string } | undefined;
                  return (
                    <div key={String(d._id)} className="flex items-center justify-between px-5 py-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{member?.fullName}</p>
                        <p className="text-xs text-slate-500">{snap?.name}</p>
                      </div>
                      <p className="text-sm font-bold tabular-nums text-rose-600">
                        {formatCurrency(Number(d.outstandingBalance), currency, symbol)}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        )}

        <Card>
          <CardHeader
            title="Expiring Memberships (Next 7 Days)"
            action={
              <Link to="/memberships" className="text-xs font-medium text-brand-600 hover:underline">
                Manage
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {sections.expiringMemberships.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No memberships expiring in the next 7 days.</p>
            ) : (
              sections.expiringMemberships.map((ms: Record<string, unknown>) => {
                const member = ms.memberId as { _id?: string; fullName?: string; mobile?: string } | null;
                const snap = ms.planSnapshot as { name?: string } | undefined;
                return (
                  <Link
                    key={String(ms._id)}
                    to={`/members/${member?._id}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{member?.fullName}</p>
                      <p className="text-xs text-slate-500">{snap?.name}</p>
                    </div>
                    <span className="text-xs font-semibold text-amber-600">
                      Expires {formatDate(String(ms.endDate))}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Today's Birthdays"
            action={
              <Link to="/notifications" className="text-xs font-medium text-brand-600 hover:underline">
                Send wishes
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {sections.todaysBirthdays.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No member birthdays today.</p>
            ) : (
              sections.todaysBirthdays.map((b: { _id: string; fullName: string; memberId: string; mobile: string }) => (
                <div key={b._id} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Cake className="h-4 w-4 text-pink-500" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{b.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {b.memberId} • {b.mobile}
                      </p>
                    </div>
                  </div>
                  <Link to="/notifications">
                    <Button size="sm" variant="outline">
                      Wish
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="New Enquiries & Recent Attendance"
            action={
              <Link to="/enquiries" className="text-xs font-medium text-brand-600 hover:underline">
                Pipeline
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {sections.newEnquiries.slice(0, 3).map((e: Record<string, string>) => (
              <div key={e._id} className="flex items-center justify-between px-5 py-2.5">
                <div>
                  <p className="text-sm font-medium text-slate-900">{e.customerName}</p>
                  <p className="text-xs text-slate-500">
                    Lead {e.leadId} • {e.source}
                  </p>
                </div>
                <StatusBadge status={e.status} />
              </div>
            ))}
            {sections.recentAttendance.slice(0, 3).map((a: Record<string, unknown>) => {
              const member = a.memberId as { fullName?: string; memberId?: string } | null;
              return (
                <div key={String(a._id)} className="flex items-center justify-between px-5 py-2.5 bg-slate-50/50">
                  <div>
                    <p className="text-xs font-medium text-slate-800">
                      Check-in: {member?.fullName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateTime(String(a.checkInTime))}
                    </p>
                  </div>
                  <StatusBadge status={String(a.status)} />
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
