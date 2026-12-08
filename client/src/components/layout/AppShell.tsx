import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Search,
  Settings,
  Shield,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/format';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
      { to: '/attendance', label: 'Attendance Desk', icon: ClipboardCheck, permission: 'attendance:view' },
    ],
  },
  {
    title: 'Members & Plans',
    items: [
      { to: '/members', label: 'Members', icon: Users, permission: 'members:view' },
      { to: '/plans', label: 'Membership Plans', icon: FileText, permission: 'plans:view' },
      { to: '/memberships', label: 'Memberships', icon: UserCheck, permission: 'memberships:view' },
    ],
  },
  {
    title: 'Finance & Growth',
    items: [
      { to: '/payments', label: 'Payments & Dues', icon: CreditCard, permission: 'payments:view' },
      { to: '/expenses', label: 'Expenses', icon: Receipt, permission: 'expenses:view' },
      { to: '/enquiries', label: 'Enquiries & Leads', icon: UserPlus, permission: 'enquiries:view' },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, permission: 'reports:view' },
    ],
  },
  {
    title: 'Fitness & Team',
    items: [
      { to: '/trainers', label: 'Trainers', icon: Dumbbell, permission: 'trainers:view' },
      { to: '/workouts', label: 'Workout Plans', icon: Activity, permission: 'workouts:view' },
      { to: '/body-progress', label: 'Body Progress', icon: Activity, permission: 'body_progress:view' },
      { to: '/staff', label: 'Staff Management', icon: Users, permission: 'staff:view' },
      { to: '/roles', label: 'Roles & Permissions', icon: Shield, permission: 'staff:view' },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/notifications', label: 'Notifications & Birthdays', icon: Bell, permission: 'notifications:view' },
      { to: '/audit-logs', label: 'Audit Logs', icon: History, permission: 'audit:view' },
      { to: '/dashboard/subscription', label: 'Subscription & Billing', icon: CreditCard },
      { to: '/dashboard/platform-enquiries', label: 'SaaS Enquiries (Admin)', icon: UserPlus },
      { to: '/settings', label: 'Gym Settings', icon: Settings, permission: 'settings:view' },
    ],
  },
];

export function AppShell() {
  const { user, gym, subscription, hasPermission, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ _id: string; memberId: string; fullName: string; mobile: string; membershipStatus: string }>
  >([]);
  const location = useLocation();
  const navigate = useNavigate();

  const { data: notifData } = useQuery({
    queryKey: ['notifications-badge'],
    queryFn: async () => {
      const res = await api.get('/notifications?limit=1&unreadOnly=true');
      return res.data.meta?.unreadCount ?? 0;
    },
    enabled: hasPermission('notifications:view'),
    refetchInterval: 30000,
  });

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const q = globalSearch.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/members?search=${encodeURIComponent(q)}&limit=5`);
        setSearchResults(res.data.data || []);
      } catch {
        setSearchResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [globalSearch]);

  const segments = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = segments.map((seg, idx) => ({
    label: seg.replace(/-/g, ' '),
    path: '/' + segments.slice(0, idx + 1).join('/'),
  }));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold shrink-0">
            M
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">Manage Your Gym</p>
              <p className="text-[11px] text-slate-400 truncate">{gym?.name || 'CRM SaaS'}</p>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.permission || hasPermission(item.permission)
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title}>
              {!collapsed && (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-brand-600 text-white shadow-sm'
                            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="border-t border-slate-800 p-3 text-[11px] text-slate-400">
          <p className="font-medium text-slate-200 truncate">{user?.name}</p>
          <p className="capitalize text-slate-400">{user?.roleSlug}</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 no-print',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div className="relative max-w-md w-full">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search members by name, ID or mobile..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-slate-200 bg-white shadow-lg py-1">
                  {searchResults.map((m) => (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() => {
                        setGlobalSearch('');
                        setSearchResults([]);
                        navigate(`/members/${m._id}`);
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{m.fullName}</p>
                        <p className="text-slate-500">
                          {m.memberId} • {m.mobile}
                        </p>
                      </div>
                      <span className="capitalize text-[11px] font-medium text-brand-600">
                        {m.membershipStatus}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasPermission('notifications:view') && (
              <Link
                to="/notifications"
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                title="Notifications"
              >
                <Bell className="h-5 w-5" />
                {typeof notifData === 'number' && notifData > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center">
                    {notifData > 99 ? '99+' : notifData}
                  </span>
                )}
              </Link>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50"
              >
                <div className="h-7 w-7 rounded-full bg-navy-900 text-white text-xs font-semibold flex items-center justify-center">
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="hidden sm:block">
                  <p className="text-xs font-semibold text-slate-900 leading-none">{user?.name}</p>
                  <p className="text-[11px] text-slate-500 capitalize mt-0.5">{user?.roleSlug}</p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-40">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-900">{gym?.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  {hasPermission('settings:view') && (
                    <Link
                      to="/settings"
                      className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <Settings className="h-3.5 w-3.5" /> Gym Settings
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 text-left"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Breadcrumb Bar */}
        <div className="border-b border-slate-200/70 bg-white px-4 lg:px-6 py-2 flex items-center gap-1.5 text-xs text-slate-500 no-print">
          <Link to="/dashboard" className="hover:text-slate-900">
            Home
          </Link>
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={b.path}>
              <span>/</span>
              {i === breadcrumbs.length - 1 ? (
                <span className="font-medium text-slate-800 capitalize">{b.label}</span>
              ) : (
                <Link to={b.path} className="hover:text-slate-900 capitalize">
                  {b.label}
                </Link>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Main Workspace */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {subscription?.isTrial && !subscription.isPaidActive && (
            <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs text-navy-900 flex flex-wrap items-center justify-between gap-2 no-print">
              <span>
                <strong>Welcome to Manage Your Gym!</strong> Your 14-day free trial is active.{' '}
                <strong>{subscription.daysRemaining ?? 0} days remaining.</strong>
              </span>
              <Link to="/dashboard/subscription">
                <button
                  type="button"
                  className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  View Subscription Plans
                </button>
              </Link>
            </div>
          )}

          {subscription && !subscription.hasActiveSubscription && !location.pathname.includes('subscription') && !location.pathname.includes('settings') && (
            <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2 no-print">
              <span>
                <strong>Your free trial has ended.</strong> Choose a subscription plan to continue managing your gym.
              </span>
              <Link to="/dashboard/subscription" className="font-semibold text-brand-700 hover:underline">
                Choose Subscription Plan →
              </Link>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
