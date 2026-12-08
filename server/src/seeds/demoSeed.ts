import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { connectDB, disconnectDB } from '../config/db';
import { Attendance } from '../models/Attendance';
import { BodyProgress } from '../models/BodyProgress';
import { getNextSequence } from '../models/Counter';
import { Enquiry } from '../models/Enquiry';
import { Expense } from '../models/Expense';
import { Gym } from '../models/Gym';
import { GymSubscription } from '../models/GymSubscription';
import { Member } from '../models/Member';
import { Membership } from '../models/Membership';
import { MembershipPlan } from '../models/MembershipPlan';
import { Payment } from '../models/Payment';
import { Role } from '../models/Role';
import { SubscriptionPlan } from '../models/SubscriptionPlan';
import { Trainer } from '../models/Trainer';
import { User } from '../models/User';
import { WorkoutPlan } from '../models/WorkoutPlan';
import { provisionGymDefaults } from '../services/bootstrap.service';
import { runDailyAutomationForGym } from '../services/scheduler.service';
import { calculateBMI, dayjs } from '../utils/calculations';

async function seedDemo() {
  await connectDB();
  console.log('Connected to MongoDB. Seeding demo gyms...');

  const existing = await Gym.findOne({ slug: 'ironforge-fitness-demo' });
  if (existing) {
    console.log('Demo gym already exists. Skipping duplicate seed.');
    await disconnectDB();
    return;
  }

  // Create Gym A: IronForge Fitness
  const gymA = await Gym.create({
    name: 'IronForge Fitness Club',
    slug: 'ironforge-fitness-demo',
    email: 'owner@ironforge.demo',
    phone: '+91 9876543210',
    address: '42 Indiranagar 100 Feet Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    currency: 'INR',
    currencySymbol: '₹',
    timezone: 'Asia/Kolkata',
  });

  const { ownerRoleId, defaultBranchId, subscriptionId } = await provisionGymDefaults(
    gymA._id as never,
    gymA.name
  );
  gymA.subscriptionId = subscriptionId;
  await gymA.save();

  const yearlyPlan = await SubscriptionPlan.findOne({ slug: 'yearly' });
  if (yearlyPlan) {
    await GymSubscription.create({
      gymId: gymA._id,
      planId: yearlyPlan._id,
      planSnapshot: {
        name: yearlyPlan.name,
        slug: yearlyPlan.slug,
        price: yearlyPlan.price,
        durationInMonths: yearlyPlan.durationInMonths,
      },
      amount: yearlyPlan.price,
      taxAmount: 0,
      totalAmount: yearlyPlan.price,
      startDate: new Date(),
      endDate: dayjs().add(12, 'month').toDate(),
      status: 'active',
      paymentStatus: 'paid',
      paymentMode: 'system',
      transactionId: 'DEMO-SEED-YEARLY',
    });
  }

  const passHash = await bcrypt.hash('Password@123', 10);
  const ownerA = await User.create({
    gymId: gymA._id,
    branchId: defaultBranchId,
    name: 'Vikramaditya Rao',
    email: 'owner@ironforge.demo',
    phone: '9876543210',
    passwordHash: passHash,
    roleId: ownerRoleId,
    roleSlug: 'owner',
    isOwner: true,
    isActive: true,
  });

  const trainerRole = await Role.findOne({ gymId: gymA._id, slug: 'trainer' });
  const receptionRole = await Role.findOne({ gymId: gymA._id, slug: 'receptionist' });

  await User.create([
    {
      gymId: gymA._id,
      branchId: defaultBranchId,
      name: 'Priya Sharma (Reception)',
      email: 'reception@ironforge.demo',
      phone: '9876500001',
      passwordHash: passHash,
      roleId: receptionRole!._id,
      roleSlug: 'receptionist',
      isOwner: false,
      isActive: true,
    },
    {
      gymId: gymA._id,
      branchId: defaultBranchId,
      name: 'Coach Arjun Mehta',
      email: 'trainer@ironforge.demo',
      phone: '9876500002',
      passwordHash: passHash,
      roleId: trainerRole!._id,
      roleSlug: 'trainer',
      isOwner: false,
      isActive: true,
    },
  ]);

  const trainers = await Trainer.insertMany([
    {
      gymId: gymA._id,
      branchId: defaultBranchId,
      name: 'Arjun Mehta',
      email: 'arjun@ironforge.demo',
      phone: '9876500002',
      qualifications: ['ACE Certified PT', 'CSCS'],
      specializations: ['Strength Training', 'Hypertrophy', 'Athletic Conditioning'],
      experienceYears: 7,
      availability: [
        { day: 'Monday', startTime: '06:00', endTime: '14:00' },
        { day: 'Wednesday', startTime: '06:00', endTime: '14:00' },
        { day: 'Friday', startTime: '06:00', endTime: '14:00' },
      ],
    },
    {
      gymId: gymA._id,
      branchId: defaultBranchId,
      name: 'Kavya Nair',
      email: 'kavya@ironforge.demo',
      phone: '9876500003',
      qualifications: ['NASM-CPT', 'Certified Nutrition Coach'],
      specializations: ['Fat Loss', 'Functional Mobility', 'HIIT'],
      experienceYears: 5,
      availability: [
        { day: 'Tuesday', startTime: '07:00', endTime: '16:00' },
        { day: 'Thursday', startTime: '07:00', endTime: '16:00' },
        { day: 'Saturday', startTime: '07:00', endTime: '13:00' },
      ],
    },
  ]);

  const plans = await MembershipPlan.find({ gymId: gymA._id });
  const now = dayjs().tz('Asia/Kolkata');

  const sampleMembers = [
    { name: 'Rohan Kulkarni', mobile: '9811112201', gender: 'male', dob: now.subtract(27, 'year').format('YYYY-MM-DD'), h: 176, w: 78, daysOffset: 45, paidRatio: 1, planIdx: 1 },
    { name: 'Ananya Verma', mobile: '9811112202', gender: 'female', dob: now.subtract(24, 'year').format('YYYY-MM-DD'), h: 164, w: 58, daysOffset: 4, paidRatio: 0.6, planIdx: 0 },
    { name: 'Siddharth Joshi', mobile: '9811112203', gender: 'male', dob: now.subtract(31, 'year').toDate(), h: 180, w: 86, daysOffset: 120, paidRatio: 1, planIdx: 2 },
    { name: 'Meera Iyer', mobile: '9811112204', gender: 'female', dob: '1997-06-18', h: 161, w: 54, daysOffset: -5, paidRatio: 1, planIdx: 0 },
    { name: 'Kabir Malhotra', mobile: '9811112205', gender: 'male', dob: '1993-11-02', h: 174, w: 82, daysOffset: 260, paidRatio: 0.7, planIdx: 3 },
    { name: 'Neha Deshmukh', mobile: '9811112206', gender: 'female', dob: '1999-03-14', h: 168, w: 61, daysOffset: 22, paidRatio: 1, planIdx: 4 },
  ];

  for (let i = 0; i < sampleMembers.length; i++) {
    const sm = sampleMembers[i];
    const seq = await getNextSequence(`member:${gymA._id}`);
    const plan = plans[sm.planIdx % plans.length];
    const member = await Member.create({
      gymId: gymA._id,
      branchId: defaultBranchId,
      memberId: `GYM-${String(seq).padStart(4, '0')}`,
      qrToken: `MYG-${crypto.randomBytes(16).toString('hex')}`,
      fullName: sm.name,
      gender: sm.gender,
      dateOfBirth: new Date(sm.dob),
      mobile: sm.mobile,
      email: `${sm.name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
      city: 'Bengaluru',
      heightCm: sm.h,
      weightKg: sm.w,
      assignedTrainerId: trainers[i % trainers.length]._id,
      joiningSource: i % 2 === 0 ? 'Instagram' : 'Walk-in',
      membershipStatus: sm.daysOffset < 0 ? 'expired' : 'active',
      registrationDate: now.subtract(20 - i * 2, 'day').toDate(),
      createdBy: ownerA._id,
    });

    const totalPrice = plan.price + (plan.joiningFee || 0);
    const paid = Math.round(totalPrice * sm.paidRatio);
    const outstanding = totalPrice - paid;
    const endDate = now.add(sm.daysOffset, 'day').endOf('day').toDate();
    const startDate = dayjs(endDate).subtract(plan.durationDays, 'day').startOf('day').toDate();

    const ms = await Membership.create({
      gymId: gymA._id,
      branchId: defaultBranchId,
      memberId: member._id,
      planId: plan._id,
      planSnapshot: {
        name: plan.name,
        category: plan.category,
        durationDays: plan.durationDays,
        price: plan.price,
        joiningFee: plan.joiningFee || 0,
      },
      startDate,
      endDate,
      originalEndDate: endDate,
      status: sm.daysOffset < 0 ? 'expired' : 'active',
      totalPrice,
      discount: 0,
      finalPrice: totalPrice,
      amountPaid: paid,
      outstandingBalance: outstanding,
      paymentStatus: outstanding === 0 ? 'paid' : 'partially_paid',
      createdBy: ownerA._id,
    });

    member.currentMembershipId = ms._id as never;
    await member.save();

    if (paid > 0) {
      const pSeq = await getNextSequence('platform:payment');
      await Payment.create({
        gymId: gymA._id,
        branchId: defaultBranchId,
        paymentId: `PAY-${now.format('YYYYMMDD')}-${String(pSeq).padStart(5, '0')}`,
        memberId: member._id,
        membershipId: ms._id,
        type: 'payment',
        amount: paid,
        paymentMethod: i % 3 === 0 ? 'upi' : i % 3 === 1 ? 'card' : 'cash',
        paymentDate: now.subtract(i * 2, 'day').toDate(),
        status: outstanding === 0 ? 'paid' : 'partially_paid',
        recordedBy: ownerA._id,
      });
    }

    await BodyProgress.create({
      gymId: gymA._id,
      memberId: member._id,
      recordedBy: ownerA._id,
      measurementDate: now.subtract(5, 'day').toDate(),
      heightCm: sm.h,
      weightKg: sm.w,
      bmi: calculateBMI(sm.h, sm.w) || 22,
      notes: 'Baseline assessment',
    });

    if (i < 2) {
      await Attendance.create({
        gymId: gymA._id,
        branchId: defaultBranchId,
        memberId: member._id,
        membershipId: ms._id,
        entryDate: now.format('YYYY-MM-DD'),
        checkInTime: now.subtract(40 + i * 15, 'minute').toDate(),
        status: 'checked_in',
        method: 'qr',
        recordedBy: ownerA._id,
      });
    }
  }

  // Expenses
  await Expense.insertMany([
    {
      gymId: gymA._id,
      category: 'Rent',
      title: 'Monthly Gym Floor Lease',
      amount: 45000,
      paymentMethod: 'bank_transfer',
      transactionDate: now.startOf('month').add(2, 'day').toDate(),
      vendorName: 'Indiranagar Commercial Estates',
      recordedBy: ownerA._id,
    },
    {
      gymId: gymA._id,
      category: 'Electricity',
      title: 'BESCOM Commercial Power Bill',
      amount: 12400,
      paymentMethod: 'upi',
      transactionDate: now.startOf('month').add(4, 'day').toDate(),
      vendorName: 'BESCOM',
      recordedBy: ownerA._id,
    },
    {
      gymId: gymA._id,
      category: 'Maintenance',
      title: 'Treadmill Belt & Cable Servicing',
      amount: 4200,
      paymentMethod: 'cash',
      transactionDate: now.subtract(1, 'day').toDate(),
      vendorName: 'FitFix Services',
      recordedBy: ownerA._id,
    },
  ]);

  // Enquiries
  await Enquiry.insertMany([
    {
      gymId: gymA._id,
      leadId: 'LEAD-0001',
      customerName: 'Aarav Bansal',
      mobile: '9900112233',
      email: 'aarav@example.com',
      interestedPlanId: plans[1]._id,
      source: 'Google Maps',
      assignedStaffId: ownerA._id,
      followUpDate: now.toDate(),
      status: 'interested',
      notes: 'Looking for morning strength batch',
      createdBy: ownerA._id,
    },
    {
      gymId: gymA._id,
      leadId: 'LEAD-0002',
      customerName: 'Divya Menon',
      mobile: '9900112244',
      interestedPlanId: plans[4]._id,
      source: 'Referral',
      assignedStaffId: ownerA._id,
      followUpDate: now.add(1, 'day').toDate(),
      status: 'trial',
      notes: 'Completed 1 trial PT session',
      createdBy: ownerA._id,
    },
  ]);

  // Workout Plan for Member 1
  const firstMember = await Member.findOne({ gymId: gymA._id });
  if (firstMember) {
    await WorkoutPlan.create({
      gymId: gymA._id,
      memberId: firstMember._id,
      trainerId: trainers[0]._id,
      title: '4-Day Hypertrophy Split',
      goal: 'Lean Muscle Gain',
      startDate: now.toDate(),
      exercises: [
        { dayOfWeek: 'Monday', name: 'Barbell Bench Press', sets: 4, reps: '8-10', restSeconds: 90 },
        { dayOfWeek: 'Monday', name: 'Incline Dumbbell Press', sets: 3, reps: '10-12', restSeconds: 75 },
        { dayOfWeek: 'Tuesday', name: 'Barbell Back Squat', sets: 4, reps: '6-8', restSeconds: 120 },
      ],
      trainerNotes: 'Increase weight by 2.5kg once top rep range is hit cleanly.',
      createdBy: ownerA._id,
    });
  }

  await runDailyAutomationForGym(gymA);

  console.log('Demo seed complete!');
  console.log('Login credentials: owner@ironforge.demo / Password@123');
  console.log('Receptionist: reception@ironforge.demo / Password@123');
  console.log('Trainer: trainer@ironforge.demo / Password@123');
  await disconnectDB();
}

seedDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
