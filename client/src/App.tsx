import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Skeleton } from '@/components/ui/DataTable';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AttendancePage } from '@/pages/attendance/AttendancePage';
import { AuditLogsPage } from '@/pages/audit/AuditLogsPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterGymPage } from '@/pages/auth/RegisterGymPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { EnquiriesPage } from '@/pages/enquiries/EnquiriesPage';
import { ExpensesPage } from '@/pages/expenses/ExpensesPage';
import { BodyProgressPage } from '@/pages/fitness/BodyProgressPage';
import { WorkoutsPage } from '@/pages/fitness/WorkoutsPage';
import { MemberFormPage } from '@/pages/members/MemberFormPage';
import { MemberProfilePage } from '@/pages/members/MemberProfilePage';
import { MembersListPage } from '@/pages/members/MembersListPage';
import { MembershipsPage } from '@/pages/memberships/MembershipsPage';
import { NotificationsPage } from '@/pages/notifications/NotificationsPage';
import { PaymentsPage } from '@/pages/payments/PaymentsPage';
import { PlansPage } from '@/pages/plans/PlansPage';
import { AboutPage } from '@/pages/public/AboutPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { FeaturesPage } from '@/pages/public/FeaturesPage';
import { HomePage } from '@/pages/public/HomePage';
import { PrivacyPage, RefundPolicyPage, TermsPage } from '@/pages/public/LegalPages';
import { PricingPage } from '@/pages/public/PricingPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { RolesPage } from '@/pages/staff/RolesPage';
import { StaffPage } from '@/pages/staff/StaffPage';
import { PlatformEnquiriesPage } from '@/pages/admin/PlatformEnquiriesPage';
import { SubscriptionPage } from '@/pages/subscription/SubscriptionPage';
import { TrainersPage } from '@/pages/trainers/TrainersPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
    },
  },
});

function ProtectedRoute({
  children,
  permission,
  requireSubscription = true,
}: {
  children: React.ReactNode;
  permission?: string;
  requireSubscription?: boolean;
}) {
  const { user, subscription, loading, hasPermission } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <Skeleton className="h-64 w-full max-w-md" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (requireSubscription && subscription && !subscription.hasActiveSubscription) {
    return <Navigate to="/dashboard/subscription" replace />;
  }
  if (permission && !hasPermission(permission)) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        You do not have permission (<code>{permission}</code>) to view this module.
      </div>
    );
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Commercial SaaS Website */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/features" element={<FeaturesPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/refund-policy" element={<RefundPolicyPage />} />
              </Route>

              {/* Auth Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<RegisterGymPage />} />
              <Route path="/register" element={<RegisterGymPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Authenticated Admin Dashboard */}
              <Route
                element={
                  <ProtectedRoute requireSubscription={false}>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                <Route path="/dashboard/subscription" element={<ProtectedRoute requireSubscription={false}><SubscriptionPage /></ProtectedRoute>} />
                <Route path="/dashboard/platform-enquiries" element={<ProtectedRoute requireSubscription={false}><PlatformEnquiriesPage /></ProtectedRoute>} />

                {/* Preserved existing routes + /dashboard/* aliases */}
                <Route path="/members" element={<ProtectedRoute permission="members:view"><MembersListPage /></ProtectedRoute>} />
                <Route path="/dashboard/members" element={<ProtectedRoute permission="members:view"><MembersListPage /></ProtectedRoute>} />
                <Route path="/members/new" element={<ProtectedRoute permission="members:create"><MemberFormPage /></ProtectedRoute>} />
                <Route path="/members/:id" element={<ProtectedRoute permission="members:view"><MemberProfilePage /></ProtectedRoute>} />
                <Route path="/dashboard/members/:id" element={<ProtectedRoute permission="members:view"><MemberProfilePage /></ProtectedRoute>} />
                <Route path="/members/:id/edit" element={<ProtectedRoute permission="members:edit"><MemberFormPage /></ProtectedRoute>} />

                <Route path="/plans" element={<ProtectedRoute permission="plans:view"><PlansPage /></ProtectedRoute>} />
                <Route path="/memberships" element={<ProtectedRoute permission="memberships:view"><MembershipsPage /></ProtectedRoute>} />
                <Route path="/dashboard/memberships" element={<ProtectedRoute permission="memberships:view"><MembershipsPage /></ProtectedRoute>} />
                <Route path="/attendance" element={<ProtectedRoute permission="attendance:view"><AttendancePage /></ProtectedRoute>} />
                <Route path="/dashboard/attendance" element={<ProtectedRoute permission="attendance:view"><AttendancePage /></ProtectedRoute>} />
                <Route path="/payments" element={<ProtectedRoute permission="payments:view"><PaymentsPage /></ProtectedRoute>} />
                <Route path="/dashboard/payments" element={<ProtectedRoute permission="payments:view"><PaymentsPage /></ProtectedRoute>} />
                <Route path="/expenses" element={<ProtectedRoute permission="expenses:view"><ExpensesPage /></ProtectedRoute>} />
                <Route path="/dashboard/expenses" element={<ProtectedRoute permission="expenses:view"><ExpensesPage /></ProtectedRoute>} />
                <Route path="/enquiries" element={<ProtectedRoute permission="enquiries:view"><EnquiriesPage /></ProtectedRoute>} />
                <Route path="/dashboard/enquiries" element={<ProtectedRoute permission="enquiries:view"><EnquiriesPage /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute permission="notifications:view"><NotificationsPage /></ProtectedRoute>} />
                <Route path="/dashboard/notifications" element={<ProtectedRoute permission="notifications:view"><NotificationsPage /></ProtectedRoute>} />
                <Route path="/staff" element={<ProtectedRoute permission="staff:view"><StaffPage /></ProtectedRoute>} />
                <Route path="/dashboard/staff" element={<ProtectedRoute permission="staff:view"><StaffPage /></ProtectedRoute>} />
                <Route path="/roles" element={<ProtectedRoute permission="staff:view"><RolesPage /></ProtectedRoute>} />
                <Route path="/trainers" element={<ProtectedRoute permission="trainers:view"><TrainersPage /></ProtectedRoute>} />
                <Route path="/workouts" element={<ProtectedRoute permission="workouts:view"><WorkoutsPage /></ProtectedRoute>} />
                <Route path="/body-progress" element={<ProtectedRoute permission="body_progress:view"><BodyProgressPage /></ProtectedRoute>} />
                <Route path="/reports" element={<ProtectedRoute permission="reports:view"><ReportsPage /></ProtectedRoute>} />
                <Route path="/dashboard/reports" element={<ProtectedRoute permission="reports:view"><ReportsPage /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute permission="settings:view" requireSubscription={false}><SettingsPage /></ProtectedRoute>} />
                <Route path="/dashboard/settings" element={<ProtectedRoute permission="settings:view" requireSubscription={false}><SettingsPage /></ProtectedRoute>} />
                <Route path="/audit-logs" element={<ProtectedRoute permission="audit:view"><AuditLogsPage /></ProtectedRoute>} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
