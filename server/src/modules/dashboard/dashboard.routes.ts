import { Request, Response, Router } from 'express';
import mongoose from 'mongoose';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { Attendance } from '../../models/Attendance';
import { Enquiry } from '../../models/Enquiry';
import { Member } from '../../models/Member';
import { Membership } from '../../models/Membership';
import { Payment } from '../../models/Payment';
import { calculateFinancialSummary } from '../../services/finance.service';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { dayjs, getMonthBounds, getTodayBounds } from '../../utils/calculations';

const router = Router();
router.use(authenticate);

router.get(
  '/overview',
  requirePermission(PERMISSIONS.DASHBOARD_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = new mongoose.Types.ObjectId(req.auth!.gymId);
    const gym = req.gym!;
    const tz = gym.timezone || 'Asia/Kolkata';

    const canViewFinance =
      req.auth!.isOwner ||
      req.auth!.permissions.includes(PERMISSIONS.PAYMENTS_VIEW) ||
      req.auth!.permissions.includes(PERMISSIONS.REPORTS_REVENUE);

    const today = getTodayBounds(tz);
    const month = getMonthBounds(tz);
    const now = dayjs().tz(tz);
    const expiryLimit = now.add(7, 'day').endOf('day').toDate();

    const revenuePeriod =
      typeof req.query.revenuePeriod === 'string' ? req.query.revenuePeriod : 'monthly';
    const attendancePeriod =
      typeof req.query.attendancePeriod === 'string' ? req.query.attendancePeriod : 'daily';

    // KPIs + Sections in parallel
    const [
      totalMembers,
      activeMembers,
      newMembersThisMonth,
      todaysAttendance,
      currentlyInsideGym,
      upcomingExpiriesCount,
      todayFinancial,
      monthFinancial,
      recentRegistrations,
      recentTransactions,
      pendingPayments,
      expiringMemberships,
      newEnquiries,
      recentAttendance,
      membersWithDob,
      membershipDistAgg,
      paymentMethodsAgg,
      peakHoursAgg,
    ] = await Promise.all([
      Member.countDocuments({ gymId, isArchived: false }),
      Member.countDocuments({ gymId, isArchived: false, membershipStatus: 'active' }),
      Member.countDocuments({
        gymId,
        isArchived: false,
        registrationDate: { $gte: month.start, $lte: month.end },
      }),
      Attendance.countDocuments({ gymId, entryDate: today.dateStr }),
      Attendance.countDocuments({ gymId, status: 'checked_in' }),
      Membership.countDocuments({
        gymId,
        status: 'active',
        endDate: { $gte: today.start, $lte: expiryLimit },
      }),
      canViewFinance
        ? calculateFinancialSummary(gymId, today.start, today.end)
        : Promise.resolve(null),
      canViewFinance
        ? calculateFinancialSummary(gymId, month.start, month.end)
        : Promise.resolve(null),
      Member.find({ gymId, isArchived: false })
        .select('memberId fullName mobile membershipStatus registrationDate photoUrl')
        .sort({ registrationDate: -1 })
        .limit(6)
        .lean(),
      canViewFinance
        ? Payment.find({ gymId })
            .populate('memberId', 'memberId fullName')
            .sort({ paymentDate: -1 })
            .limit(6)
            .lean()
        : Promise.resolve([]),
      canViewFinance
        ? Membership.find({
            gymId,
            outstandingBalance: { $gt: 0 },
            status: { $in: ['active', 'expired', 'frozen'] },
          })
            .populate('memberId', 'memberId fullName mobile')
            .sort({ outstandingBalance: -1 })
            .limit(6)
            .lean()
        : Promise.resolve([]),
      Membership.find({
        gymId,
        status: 'active',
        endDate: { $gte: today.start, $lte: expiryLimit },
      })
        .populate('memberId', 'memberId fullName mobile')
        .sort({ endDate: 1 })
        .limit(6)
        .lean(),
      Enquiry.find({ gymId, status: { $in: ['new', 'contacted', 'interested', 'trial'] } })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Attendance.find({ gymId })
        .populate('memberId', 'memberId fullName')
        .sort({ checkInTime: -1 })
        .limit(6)
        .lean(),
      Member.find({
        gymId,
        isArchived: false,
        dateOfBirth: { $exists: true, $ne: null },
      })
        .select('memberId fullName mobile dateOfBirth')
        .lean(),
      Membership.aggregate([
        { $match: { gymId, status: { $in: ['active', 'frozen'] } } },
        { $group: { _id: '$planSnapshot.category', count: { $sum: 1 } } },
      ]),
      canViewFinance
        ? Payment.aggregate([
            {
              $match: {
                gymId,
                type: { $in: ['payment', 'advance'] },
                status: { $in: ['paid', 'partially_paid'] },
              },
            },
            { $group: { _id: '$paymentMethod', total: { $sum: '$amount' }, count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
      Attendance.aggregate([
        { $match: { gymId } },
        { $project: { hour: { $hour: { date: '$checkInTime', timezone: tz } } } },
        { $group: { _id: '$hour', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Today's birthdays
    const todaysBirthdays = membersWithDob
      .filter((m) => {
        if (!m.dateOfBirth) return false;
        const dob = dayjs(m.dateOfBirth).tz(tz);
        return dob.month() === now.month() && dob.date() === now.date();
      })
      .map((m) => ({
        _id: m._id,
        memberId: m.memberId,
        fullName: m.fullName,
        mobile: m.mobile,
      }));

    // Revenue Chart series
    let revenueSeries: Array<{ label: string; revenue: number; expenses: number }> = [];
    if (canViewFinance) {
      let rangeStart: Date;
      let dateFormat: string;
      if (revenuePeriod === 'daily') {
        rangeStart = now.subtract(13, 'day').startOf('day').toDate();
        dateFormat = '%Y-%m-%d';
      } else if (revenuePeriod === 'weekly') {
        rangeStart = now.subtract(11, 'week').startOf('week').toDate();
        dateFormat = '%Y-W%V';
      } else if (revenuePeriod === 'yearly') {
        rangeStart = now.subtract(4, 'year').startOf('year').toDate();
        dateFormat = '%Y';
      } else {
        rangeStart = now.subtract(11, 'month').startOf('month').toDate();
        dateFormat = '%Y-%m';
      }

      const [revAgg, expAgg] = await Promise.all([
        Payment.aggregate([
          {
            $match: {
              gymId,
              paymentDate: { $gte: rangeStart },
              type: { $in: ['payment', 'advance'] },
              status: { $in: ['paid', 'partially_paid'] },
            },
          },
          {
            $group: {
              _id: { $dateToString: { format: dateFormat, date: '$paymentDate', timezone: tz } },
              total: { $sum: '$amount' },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        // Expenses aggregated on same period
        mongoose.model('Expense').aggregate([
          {
            $match: {
              gymId,
              isDeleted: false,
              transactionDate: { $gte: rangeStart },
            },
          },
          {
            $group: {
              _id: {
                $dateToString: { format: dateFormat, date: '$transactionDate', timezone: tz },
              },
              total: { $sum: '$amount' },
            },
          },
          { $sort: { _id: 1 } },
        ]),
      ]);

      const labelsSet = new Set<string>([
        ...revAgg.map((r) => r._id as string),
        ...expAgg.map((e) => e._id as string),
      ]);
      const revMap = new Map(revAgg.map((r) => [r._id as string, r.total as number]));
      const expMap = new Map(expAgg.map((e) => [e._id as string, e.total as number]));
      revenueSeries = Array.from(labelsSet)
        .sort()
        .map((label) => ({
          label,
          revenue: revMap.get(label) || 0,
          expenses: expMap.get(label) || 0,
        }));
    }

    // Attendance Chart series
    let attRangeStart: Date;
    let attFormat: string;
    if (attendancePeriod === 'monthly') {
      attRangeStart = now.subtract(11, 'month').startOf('month').toDate();
      attFormat = '%Y-%m';
    } else if (attendancePeriod === 'weekly') {
      attRangeStart = now.subtract(11, 'week').startOf('week').toDate();
      attFormat = '%Y-W%V';
    } else {
      attRangeStart = now.subtract(13, 'day').startOf('day').toDate();
      attFormat = '%Y-%m-%d';
    }

    const attAgg = await Attendance.aggregate([
      { $match: { gymId, checkInTime: { $gte: attRangeStart } } },
      {
        $group: {
          _id: { $dateToString: { format: attFormat, date: '$checkInTime', timezone: tz } },
          visits: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return sendSuccess(res, {
      canViewFinance,
      kpis: {
        totalMembers,
        activeMembers,
        newMembersThisMonth,
        todaysAttendance,
        currentlyInsideGym,
        todaysRevenue: todayFinancial ? todayFinancial.netCollections : null,
        monthlyRevenue: monthFinancial ? monthFinancial.netCollections : null,
        outstandingPayments: monthFinancial ? monthFinancial.outstandingDues : null,
        upcomingExpiries: upcomingExpiriesCount,
        monthlyExpenses: monthFinancial ? monthFinancial.totalExpenses : null,
        monthlyNetOperatingResult: monthFinancial ? monthFinancial.netOperatingResult : null,
      },
      charts: {
        revenueAnalytics: revenueSeries,
        attendanceAnalytics: attAgg.map((a) => ({ label: a._id, visits: a.visits })),
        peakHours: peakHoursAgg.map((h) => ({
          hour: `${String(h._id).padStart(2, '0')}:00`,
          visits: h.count,
        })),
        membershipDistribution: membershipDistAgg.map((m) => ({
          category: m._id || 'custom',
          count: m.count,
        })),
        paymentMethods: paymentMethodsAgg.map((p) => ({
          method: p._id,
          total: p.total,
          count: p.count,
        })),
      },
      sections: {
        recentRegistrations,
        recentTransactions,
        pendingPayments,
        expiringMemberships,
        todaysBirthdays,
        newEnquiries,
        recentAttendance,
      },
    });
  })
);

export default router;
