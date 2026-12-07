export interface PermissionDefinition {
  key: string;
  module: string;
  label: string;
  description: string;
}

export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard:view',
  MEMBERS_VIEW: 'members:view',
  MEMBERS_CREATE: 'members:create',
  MEMBERS_EDIT: 'members:edit',
  MEMBERS_ARCHIVE: 'members:archive',
  MEMBERS_EXPORT: 'members:export',
  PLANS_VIEW: 'plans:view',
  PLANS_MANAGE: 'plans:manage',
  MEMBERSHIPS_VIEW: 'memberships:view',
  MEMBERSHIPS_MANAGE: 'memberships:manage',
  ATTENDANCE_VIEW: 'attendance:view',
  ATTENDANCE_MANAGE: 'attendance:manage',
  PAYMENTS_VIEW: 'payments:view',
  PAYMENTS_RECORD: 'payments:record',
  PAYMENTS_REFUND: 'payments:refund',
  EXPENSES_VIEW: 'expenses:view',
  EXPENSES_MANAGE: 'expenses:manage',
  EXPENSES_DELETE: 'expenses:delete',
  REPORTS_VIEW: 'reports:view',
  REPORTS_REVENUE: 'reports:revenue',
  REPORTS_EXPORT: 'reports:export',
  ENQUIRIES_VIEW: 'enquiries:view',
  ENQUIRIES_MANAGE: 'enquiries:manage',
  NOTIFICATIONS_VIEW: 'notifications:view',
  NOTIFICATIONS_MANAGE: 'notifications:manage',
  STAFF_VIEW: 'staff:view',
  STAFF_MANAGE: 'staff:manage',
  ROLES_MANAGE: 'roles:manage',
  TRAINERS_VIEW: 'trainers:view',
  TRAINERS_MANAGE: 'trainers:manage',
  WORKOUTS_VIEW: 'workouts:view',
  WORKOUTS_MANAGE: 'workouts:manage',
  BODY_PROGRESS_VIEW: 'body_progress:view',
  BODY_PROGRESS_MANAGE: 'body_progress:manage',
  SETTINGS_VIEW: 'settings:view',
  SETTINGS_MANAGE: 'settings:manage',
  AUDIT_VIEW: 'audit:view',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionDefinition[] = [
  { key: PERMISSIONS.DASHBOARD_VIEW, module: 'Dashboard', label: 'View Dashboard', description: 'Access overview KPIs and charts' },
  { key: PERMISSIONS.MEMBERS_VIEW, module: 'Members', label: 'View Members', description: 'View member directory and profiles' },
  { key: PERMISSIONS.MEMBERS_CREATE, module: 'Members', label: 'Add Members', description: 'Register new gym members' },
  { key: PERMISSIONS.MEMBERS_EDIT, module: 'Members', label: 'Edit Members', description: 'Update member details and photos' },
  { key: PERMISSIONS.MEMBERS_ARCHIVE, module: 'Members', label: 'Archive/Restore Members', description: 'Archive or restore member records' },
  { key: PERMISSIONS.MEMBERS_EXPORT, module: 'Members', label: 'Export Members', description: 'Export member data to Excel/CSV/PDF' },
  { key: PERMISSIONS.PLANS_VIEW, module: 'Plans', label: 'View Plans', description: 'View membership plans' },
  { key: PERMISSIONS.PLANS_MANAGE, module: 'Plans', label: 'Manage Plans', description: 'Create, edit, and archive membership plans' },
  { key: PERMISSIONS.MEMBERSHIPS_VIEW, module: 'Memberships', label: 'View Memberships', description: 'View member subscriptions' },
  { key: PERMISSIONS.MEMBERSHIPS_MANAGE, module: 'Memberships', label: 'Manage Memberships', description: 'Assign, renew, upgrade, freeze, cancel memberships' },
  { key: PERMISSIONS.ATTENDANCE_VIEW, module: 'Attendance', label: 'View Attendance', description: 'View attendance logs and currently inside' },
  { key: PERMISSIONS.ATTENDANCE_MANAGE, module: 'Attendance', label: 'Record Check-In/Out', description: 'Check members in and out via search or QR' },
  { key: PERMISSIONS.PAYMENTS_VIEW, module: 'Payments', label: 'View Payments', description: 'View payment ledger and receipts' },
  { key: PERMISSIONS.PAYMENTS_RECORD, module: 'Payments', label: 'Record Payments', description: 'Collect full, partial, and advance payments' },
  { key: PERMISSIONS.PAYMENTS_REFUND, module: 'Payments', label: 'Issue Refunds', description: 'Record refund and adjustment entries' },
  { key: PERMISSIONS.EXPENSES_VIEW, module: 'Expenses', label: 'View Expenses', description: 'View gym expenses' },
  { key: PERMISSIONS.EXPENSES_MANAGE, module: 'Expenses', label: 'Manage Expenses', description: 'Add and edit expenses' },
  { key: PERMISSIONS.EXPENSES_DELETE, module: 'Expenses', label: 'Delete Expenses', description: 'Soft-delete expenses with audit trail' },
  { key: PERMISSIONS.REPORTS_VIEW, module: 'Reports', label: 'View Operational Reports', description: 'View attendance, growth, and trainer reports' },
  { key: PERMISSIONS.REPORTS_REVENUE, module: 'Reports', label: 'View Revenue Reports', description: 'View financial, revenue, and P&L reports' },
  { key: PERMISSIONS.REPORTS_EXPORT, module: 'Reports', label: 'Export Reports', description: 'Export reports as PDF, Excel, or CSV' },
  { key: PERMISSIONS.ENQUIRIES_VIEW, module: 'Enquiries', label: 'View Enquiries', description: 'View leads and enquiry pipeline' },
  { key: PERMISSIONS.ENQUIRIES_MANAGE, module: 'Enquiries', label: 'Manage Enquiries', description: 'Add, update, follow-up, and convert leads' },
  { key: PERMISSIONS.NOTIFICATIONS_VIEW, module: 'Notifications', label: 'View Notifications', description: 'View birthdays, expiry, and system alerts' },
  { key: PERMISSIONS.NOTIFICATIONS_MANAGE, module: 'Notifications', label: 'Manage Notifications', description: 'Mark read and trigger reminder jobs' },
  { key: PERMISSIONS.STAFF_VIEW, module: 'Staff', label: 'View Staff', description: 'View staff accounts and login history' },
  { key: PERMISSIONS.STAFF_MANAGE, module: 'Staff', label: 'Manage Staff', description: 'Create, edit, and deactivate staff' },
  { key: PERMISSIONS.ROLES_MANAGE, module: 'Staff', label: 'Manage Roles & Permissions', description: 'Configure roles and permission matrix' },
  { key: PERMISSIONS.TRAINERS_VIEW, module: 'Trainers', label: 'View Trainers', description: 'View trainer profiles and schedules' },
  { key: PERMISSIONS.TRAINERS_MANAGE, module: 'Trainers', label: 'Manage Trainers', description: 'Create and update trainer profiles' },
  { key: PERMISSIONS.WORKOUTS_VIEW, module: 'Fitness', label: 'View Workout Plans', description: 'View assigned member workout plans' },
  { key: PERMISSIONS.WORKOUTS_MANAGE, module: 'Fitness', label: 'Manage Workout Plans', description: 'Create and update workout plans' },
  { key: PERMISSIONS.BODY_PROGRESS_VIEW, module: 'Fitness', label: 'View Body Progress', description: 'View member body measurement records' },
  { key: PERMISSIONS.BODY_PROGRESS_MANAGE, module: 'Fitness', label: 'Record Body Progress', description: 'Add body progress and BMI measurements' },
  { key: PERMISSIONS.SETTINGS_VIEW, module: 'Settings', label: 'View Settings', description: 'View gym configuration' },
  { key: PERMISSIONS.SETTINGS_MANAGE, module: 'Settings', label: 'Manage Settings', description: 'Edit gym profile, templates, and defaults' },
  { key: PERMISSIONS.AUDIT_VIEW, module: 'Audit', label: 'View Audit Logs', description: 'View activity and audit history' },
];

export const ALL_PERMISSION_KEYS: string[] = ALL_PERMISSIONS.map((p) => p.key);

export const DEFAULT_ROLES: Array<{
  name: string;
  slug: string;
  description: string;
  permissions: string[];
}> = [
  {
    name: 'Gym Owner',
    slug: 'owner',
    description: 'Full unrestricted access to all gym operations, finances, staff, and settings.',
    permissions: ALL_PERMISSION_KEYS,
  },
  {
    name: 'Gym Manager',
    slug: 'manager',
    description: 'Manages daily operations, members, staff, enquiries, and operational reports.',
    permissions: ALL_PERMISSION_KEYS.filter(
      (p) => p !== PERMISSIONS.ROLES_MANAGE && p !== PERMISSIONS.EXPENSES_DELETE
    ),
  },
  {
    name: 'Receptionist',
    slug: 'receptionist',
    description: 'Front-desk check-in/out, member registration, renewals, enquiries, and payment collection.',
    permissions: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.MEMBERS_VIEW,
      PERMISSIONS.MEMBERS_CREATE,
      PERMISSIONS.MEMBERS_EDIT,
      PERMISSIONS.PLANS_VIEW,
      PERMISSIONS.MEMBERSHIPS_VIEW,
      PERMISSIONS.MEMBERSHIPS_MANAGE,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_MANAGE,
      PERMISSIONS.PAYMENTS_VIEW,
      PERMISSIONS.PAYMENTS_RECORD,
      PERMISSIONS.ENQUIRIES_VIEW,
      PERMISSIONS.ENQUIRIES_MANAGE,
      PERMISSIONS.NOTIFICATIONS_VIEW,
      PERMISSIONS.NOTIFICATIONS_MANAGE,
      PERMISSIONS.TRAINERS_VIEW,
    ],
  },
  {
    name: 'Trainer',
    slug: 'trainer',
    description: 'Manages assigned members, workout plans, body progress, and attendance visibility without financial access.',
    permissions: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.MEMBERS_VIEW,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.TRAINERS_VIEW,
      PERMISSIONS.WORKOUTS_VIEW,
      PERMISSIONS.WORKOUTS_MANAGE,
      PERMISSIONS.BODY_PROGRESS_VIEW,
      PERMISSIONS.BODY_PROGRESS_MANAGE,
      PERMISSIONS.NOTIFICATIONS_VIEW,
    ],
  },
  {
    name: 'Accountant',
    slug: 'accountant',
    description: 'Full access to payments, dues, expenses, financial reports, and audit logs.',
    permissions: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.MEMBERS_VIEW,
      PERMISSIONS.PLANS_VIEW,
      PERMISSIONS.MEMBERSHIPS_VIEW,
      PERMISSIONS.PAYMENTS_VIEW,
      PERMISSIONS.PAYMENTS_RECORD,
      PERMISSIONS.PAYMENTS_REFUND,
      PERMISSIONS.EXPENSES_VIEW,
      PERMISSIONS.EXPENSES_MANAGE,
      PERMISSIONS.EXPENSES_DELETE,
      PERMISSIONS.REPORTS_VIEW,
      PERMISSIONS.REPORTS_REVENUE,
      PERMISSIONS.REPORTS_EXPORT,
      PERMISSIONS.AUDIT_VIEW,
      PERMISSIONS.NOTIFICATIONS_VIEW,
    ],
  },
];
