import mongoose from 'mongoose';
import { ALL_PERMISSIONS, DEFAULT_ROLES } from '../config/permissions';
import { Branch } from '../models/Branch';
import { MembershipPlan } from '../models/MembershipPlan';
import { Permission } from '../models/Permission';
import { Role } from '../models/Role';
import { Subscription } from '../models/Subscription';
import { SubscriptionPlan } from '../models/SubscriptionPlan';

export async function ensureSubscriptionPlansSeeded(): Promise<void> {
  const plans = [
    {
      name: 'Monthly',
      slug: 'monthly',
      price: 1000,
      durationInMonths: 1,
      equivalentMonthlyPrice: 1000,
      billingLabel: 'Per month',
      description: 'Flexible month-to-month access to the complete Manage Your Gym platform.',
      features: [
        'Full gym admin dashboard',
        'Member management & QR ID cards',
        'Membership plans & renewals',
        'Attendance tracking & check-in desk',
        'Payment & outstanding dues management',
        'Revenue & expense tracking',
        'Staff & trainer role-based access',
        'Notifications & WhatsApp templates',
        'Reports, PDF receipts & Excel exports',
        'Customer support',
      ],
      active: true,
      sortOrder: 1,
    },
    {
      name: 'Six Months',
      slug: 'six_months',
      price: 5000,
      durationInMonths: 6,
      equivalentMonthlyPrice: 833,
      billingLabel: 'Every 6 months (billed upfront)',
      badge: 'Popular',
      description: 'Save 17% compared to monthly billing with six months of uninterrupted access.',
      features: [
        'Everything in Monthly',
        'Six months of platform access',
        'All core management modules',
        'Business analytics & 14 reports',
        'Priority support',
      ],
      active: true,
      sortOrder: 2,
    },
    {
      name: 'Yearly',
      slug: 'yearly',
      price: 10000,
      durationInMonths: 12,
      equivalentMonthlyPrice: 833,
      billingLabel: 'Annually (billed upfront)',
      badge: 'Best Value',
      description: 'Long-term value for growing gyms with 2 months free compared to monthly billing.',
      features: [
        'Everything in Monthly',
        'Twelve months of platform access',
        'All core management modules',
        'Business analytics & 14 reports',
        'Priority support',
      ],
      active: true,
      sortOrder: 3,
    },
  ];

  for (const plan of plans) {
    await SubscriptionPlan.updateOne(
      { slug: plan.slug },
      { $setOnInsert: plan },
      { upsert: true }
    );
  }
}

export async function ensurePermissionsSeeded(): Promise<void> {
  const ops = ALL_PERMISSIONS.map((perm) => ({
    updateOne: {
      filter: { key: perm.key },
      update: { $set: perm },
      upsert: true,
    },
  }));
  if (ops.length > 0) {
    await Permission.bulkWrite(ops);
  }
}

export async function provisionGymDefaults(
  gymId: mongoose.Types.ObjectId,
  gymName: string
): Promise<{
  ownerRoleId: mongoose.Types.ObjectId;
  defaultBranchId: mongoose.Types.ObjectId;
  subscriptionId: mongoose.Types.ObjectId;
}> {
  await ensurePermissionsSeeded();
  await ensureSubscriptionPlansSeeded();

  // 1. Default roles
  const rolesToInsert = DEFAULT_ROLES.map((r) => ({
    gymId,
    name: r.name,
    slug: r.slug,
    description: r.description,
    permissions: r.permissions,
    isSystemDefault: true,
  }));
  const createdRoles = await Role.insertMany(rolesToInsert);
  const ownerRole = createdRoles.find((r) => r.slug === 'owner')!;

  // 2. Default main branch
  const defaultBranch = await Branch.create({
    gymId,
    name: `${gymName} - Main Branch`,
    code: 'MAIN',
    isDefault: true,
    isActive: true,
  });

  // 3. Trial subscription
  const subscription = await Subscription.create({
    gymId,
    planTier: 'trial',
    status: 'trialing',
    maxMembers: 500,
    maxBranches: 3,
    maxStaff: 15,
  });

  // 4. Default membership plans
  await MembershipPlan.insertMany([
    {
      gymId,
      name: 'Monthly Standard',
      code: 'MONTHLY',
      category: 'monthly',
      description: 'Full gym floor & cardio access for 30 days',
      durationDays: 30,
      price: 1500,
      joiningFee: 500,
      maxDiscountPercent: 20,
      benefits: ['Gym Floor Access', 'Cardio Zone', 'Locker Facility'],
    },
    {
      gymId,
      name: 'Quarterly Transformation',
      code: 'QUARTERLY',
      category: 'quarterly',
      description: '3 months gym access + initial fitness assessment',
      durationDays: 90,
      price: 4000,
      joiningFee: 300,
      maxDiscountPercent: 20,
      benefits: ['Gym Floor Access', 'Cardio Zone', '1 Fitness Assessment', 'Locker Facility'],
    },
    {
      gymId,
      name: 'Half-Yearly Pro',
      code: 'HALF-YEARLY',
      category: 'half_yearly',
      description: '6 months unlimited gym access with progress tracking',
      durationDays: 180,
      price: 7500,
      joiningFee: 0,
      maxDiscountPercent: 25,
      benefits: ['Gym Floor Access', 'Cardio & Functional Zone', 'Monthly Body Scan'],
    },
    {
      gymId,
      name: 'Annual Elite',
      code: 'ANNUAL',
      category: 'annual',
      description: '12 months best-value membership with freeze privilege',
      durationDays: 365,
      price: 13500,
      joiningFee: 0,
      maxDiscountPercent: 25,
      benefits: ['All-Area Access', 'Up to 30 Days Freeze', 'Monthly InBody Tracking', 'Diet Orientation'],
    },
    {
      gymId,
      name: 'Personal Training (Monthly)',
      code: 'PT-MONTHLY',
      category: 'personal_training',
      description: 'Dedicated 1-on-1 certified trainer sessions + gym access',
      durationDays: 30,
      price: 6000,
      joiningFee: 0,
      maxDiscountPercent: 15,
      benefits: ['1-on-1 Coaching', 'Custom Workout Plan', 'Weekly Progress Review'],
    },
    {
      gymId,
      name: 'Couple Membership (Quarterly)',
      code: 'COUPLE-QTR',
      category: 'couple',
      description: 'Partner fitness plan for two members',
      durationDays: 90,
      price: 7200,
      joiningFee: 0,
      maxDiscountPercent: 15,
      benefits: ['Dual Access', 'Shared Locker Option', 'Group Classes'],
    },
  ]);

  return {
    ownerRoleId: ownerRole._id as mongoose.Types.ObjectId,
    defaultBranchId: defaultBranch._id as mongoose.Types.ObjectId,
    subscriptionId: subscription._id as mongoose.Types.ObjectId,
  };
}
