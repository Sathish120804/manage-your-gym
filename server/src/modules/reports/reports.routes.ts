import { Request, Response, Router } from 'express';
import mongoose from 'mongoose';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { Attendance } from '../../models/Attendance';
import { Enquiry } from '../../models/Enquiry';
import { Expense } from '../../models/Expense';
import { Member } from '../../models/Member';
import { Membership } from '../../models/Membership';
import { Payment } from '../../models/Payment';
import { Trainer } from '../../models/Trainer';
import { generateCsvString, generateExcelBuffer } from '../../services/excel.service';
import { calculateFinancialSummary } from '../../services/finance.service';
import { generateTableReportPdf } from '../../services/pdf.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { dayjs } from '../../utils/calculations';

const router = Router();
router.use(authenticate);

const FINANCIAL_REPORTS = new Set([
  'daily-revenue',
  'monthly-revenue',
  'yearly-revenue',
  'payment-collection',
  'pending-dues',
  'expenses',
]);

async function buildReportData(
  reportType: string,
  gymId: mongoose.Types.ObjectId,
  tz: string,
  start: Date,
  end: Date
): Promise<{
  title: string;
  columns: Array<{ header: string; key: string; width: number }>;
  rows: Array<Record<string, string | number>>;
  summary?: Record<string, unknown>;
}> {
  switch (reportType) {
    case 'member-growth': {
      const members = await Member.find({
        gymId,
        isArchived: false,
        registrationDate: { $gte: start, $lte: end },
      })
        .sort({ registrationDate: -1 })
        .lean();
      return {
        title: 'Member Growth Report',
        columns: [
          { header: 'Member ID', key: 'memberId', width: 80 },
          { header: 'Full Name', key: 'fullName', width: 150 },
          { header: 'Mobile', key: 'mobile', width: 100 },
          { header: 'Source', key: 'source', width: 100 },
          { header: 'Status', key: 'status', width: 90 },
          { header: 'Joined Date', key: 'joinedDate', width: 110 },
        ],
        rows: members.map((m) => ({
          memberId: m.memberId,
          fullName: m.fullName,
          mobile: m.mobile,
          source: m.joiningSource,
          status: m.membershipStatus,
          joinedDate: dayjs(m.registrationDate).tz(tz).format('YYYY-MM-DD'),
        })),
        summary: { totalNewMembers: members.length },
      };
    }

    case 'daily-revenue':
    case 'monthly-revenue':
    case 'yearly-revenue': {
      const fmt =
        reportType === 'daily-revenue'
          ? '%Y-%m-%d'
          : reportType === 'monthly-revenue'
            ? '%Y-%m'
            : '%Y';
      const [rev, exp, fin] = await Promise.all([
        Payment.aggregate([
          {
            $match: {
              gymId,
              paymentDate: { $gte: start, $lte: end },
              type: { $in: ['payment', 'advance'] },
              status: { $in: ['paid', 'partially_paid'] },
            },
          },
          {
            $group: {
              _id: { $dateToString: { format: fmt, date: '$paymentDate', timezone: tz } },
              collections: { $sum: '$amount' },
              transactions: { $sum: 1 },
            },
          },
          { $sort: { _id: -1 } },
        ]),
        Expense.aggregate([
          {
            $match: {
              gymId,
              isDeleted: false,
              transactionDate: { $gte: start, $lte: end },
            },
          },
          {
            $group: {
              _id: { $dateToString: { format: fmt, date: '$transactionDate', timezone: tz } },
              expenses: { $sum: '$amount' },
            },
          },
        ]),
        calculateFinancialSummary(gymId, start, end),
      ]);
      const expMap = new Map(exp.map((e) => [e._id as string, e.expenses as number]));
      const periods = Array.from(
        new Set([...rev.map((r) => r._id as string), ...exp.map((e) => e._id as string)])
      )
        .sort()
        .reverse();
      const revMap = new Map(rev.map((r) => [r._id as string, r]));

      return {
        title: `${reportType.replace('-', ' ').toUpperCase()} REPORT`,
        columns: [
          { header: 'Period', key: 'period', width: 120 },
          { header: 'Transactions', key: 'transactions', width: 100 },
          { header: 'Collections', key: 'collections', width: 120 },
          { header: 'Expenses', key: 'expenses', width: 120 },
          { header: 'Net Result', key: 'netResult', width: 120 },
        ],
        rows: periods.map((p) => {
          const c = (revMap.get(p)?.collections as number) || 0;
          const e = expMap.get(p) || 0;
          return {
            period: p,
            transactions: (revMap.get(p)?.transactions as number) || 0,
            collections: c,
            expenses: e,
            netResult: c - e,
          };
        }),
        summary: { ...fin },
      };
    }

    case 'payment-collection': {
      const payments = await Payment.find({
        gymId,
        paymentDate: { $gte: start, $lte: end },
      })
        .populate('memberId', 'memberId fullName')
        .sort({ paymentDate: -1 })
        .lean();
      return {
        title: 'Payment Collection Report',
        columns: [
          { header: 'Payment ID', key: 'paymentId', width: 130 },
          { header: 'Member', key: 'memberName', width: 140 },
          { header: 'Type', key: 'type', width: 80 },
          { header: 'Method', key: 'method', width: 90 },
          { header: 'Amount', key: 'amount', width: 90 },
          { header: 'Status', key: 'status', width: 90 },
          { header: 'Date', key: 'date', width: 110 },
        ],
        rows: payments.map((p) => {
          const m = p.memberId as unknown as { memberId?: string; fullName?: string } | null;
          return {
            paymentId: p.paymentId,
            memberName: m ? `${m.fullName} (${m.memberId})` : '—',
            type: p.type,
            method: p.paymentMethod,
            amount: p.amount,
            status: p.status,
            date: dayjs(p.paymentDate).tz(tz).format('YYYY-MM-DD'),
          };
        }),
        summary: { count: payments.length },
      };
    }

    case 'pending-dues': {
      const dues = await Membership.find({
        gymId,
        outstandingBalance: { $gt: 0 },
        status: { $in: ['active', 'expired', 'frozen'] },
      })
        .populate('memberId', 'memberId fullName mobile')
        .sort({ outstandingBalance: -1 })
        .lean();
      return {
        title: 'Pending Dues Report',
        columns: [
          { header: 'Member ID', key: 'memberId', width: 90 },
          { header: 'Member Name', key: 'fullName', width: 140 },
          { header: 'Mobile', key: 'mobile', width: 100 },
          { header: 'Plan', key: 'plan', width: 130 },
          { header: 'Final Price', key: 'finalPrice', width: 90 },
          { header: 'Paid', key: 'paid', width: 80 },
          { header: 'Balance Due', key: 'balance', width: 90 },
        ],
        rows: dues.map((d) => {
          const m = d.memberId as unknown as {
            memberId?: string;
            fullName?: string;
            mobile?: string;
          } | null;
          return {
            memberId: m?.memberId || '—',
            fullName: m?.fullName || '—',
            mobile: m?.mobile || '—',
            plan: d.planSnapshot.name,
            finalPrice: d.finalPrice,
            paid: d.amountPaid,
            balance: d.outstandingBalance,
          };
        }),
        summary: {
          totalPendingAccounts: dues.length,
          totalOutstanding: dues.reduce((acc, d) => acc + d.outstandingBalance, 0),
        },
      };
    }

    case 'expenses': {
      const expenses = await Expense.find({
        gymId,
        isDeleted: false,
        transactionDate: { $gte: start, $lte: end },
      })
        .sort({ transactionDate: -1 })
        .lean();
      return {
        title: 'Expense Report',
        columns: [
          { header: 'Date', key: 'date', width: 100 },
          { header: 'Category', key: 'category', width: 110 },
          { header: 'Title', key: 'title', width: 160 },
          { header: 'Vendor', key: 'vendor', width: 110 },
          { header: 'Method', key: 'method', width: 90 },
          { header: 'Amount', key: 'amount', width: 100 },
        ],
        rows: expenses.map((e) => ({
          date: dayjs(e.transactionDate).tz(tz).format('YYYY-MM-DD'),
          category: e.category,
          title: e.title,
          vendor: e.vendorName || '—',
          method: e.paymentMethod,
          amount: e.amount,
        })),
        summary: {
          count: expenses.length,
          totalExpenses: expenses.reduce((acc, e) => acc + e.amount, 0),
        },
      };
    }

    case 'membership-expiry': {
      const memberships = await Membership.find({
        gymId,
        endDate: { $gte: start, $lte: end },
        status: { $in: ['active', 'expired'] },
      })
        .populate('memberId', 'memberId fullName mobile')
        .sort({ endDate: 1 })
        .lean();
      return {
        title: 'Membership Expiry Report',
        columns: [
          { header: 'Member ID', key: 'memberId', width: 90 },
          { header: 'Member Name', key: 'fullName', width: 150 },
          { header: 'Mobile', key: 'mobile', width: 100 },
          { header: 'Plan', key: 'plan', width: 130 },
          { header: 'Expiry Date', key: 'endDate', width: 110 },
          { header: 'Status', key: 'status', width: 90 },
        ],
        rows: memberships.map((ms) => {
          const m = ms.memberId as unknown as {
            memberId?: string;
            fullName?: string;
            mobile?: string;
          } | null;
          return {
            memberId: m?.memberId || '—',
            fullName: m?.fullName || '—',
            mobile: m?.mobile || '—',
            plan: ms.planSnapshot.name,
            endDate: dayjs(ms.endDate).tz(tz).format('YYYY-MM-DD'),
            status: ms.status,
          };
        }),
        summary: { count: memberships.length },
      };
    }

    case 'membership-renewal': {
      const renewals = await Membership.find({
        gymId,
        previousMembershipId: { $ne: null },
        createdAt: { $gte: start, $lte: end },
      })
        .populate('memberId', 'memberId fullName')
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: 'Membership Renewal Report',
        columns: [
          { header: 'Member ID', key: 'memberId', width: 90 },
          { header: 'Member Name', key: 'fullName', width: 150 },
          { header: 'Plan', key: 'plan', width: 140 },
          { header: 'Final Price', key: 'finalPrice', width: 90 },
          { header: 'Paid', key: 'paid', width: 90 },
          { header: 'Renewed On', key: 'createdAt', width: 110 },
        ],
        rows: renewals.map((r) => {
          const m = r.memberId as unknown as { memberId?: string; fullName?: string } | null;
          return {
            memberId: m?.memberId || '—',
            fullName: m?.fullName || '—',
            plan: r.planSnapshot.name,
            finalPrice: r.finalPrice,
            paid: r.amountPaid,
            createdAt: dayjs(r.createdAt).tz(tz).format('YYYY-MM-DD'),
          };
        }),
        summary: { totalRenewals: renewals.length },
      };
    }

    case 'attendance': {
      const records = await Attendance.find({
        gymId,
        checkInTime: { $gte: start, $lte: end },
      })
        .populate('memberId', 'memberId fullName')
        .sort({ checkInTime: -1 })
        .limit(500)
        .lean();
      return {
        title: 'Attendance Report',
        columns: [
          { header: 'Date', key: 'entryDate', width: 95 },
          { header: 'Member ID', key: 'memberId', width: 90 },
          { header: 'Member Name', key: 'fullName', width: 150 },
          { header: 'Check-In', key: 'checkIn', width: 95 },
          { header: 'Check-Out', key: 'checkOut', width: 95 },
          { header: 'Duration (m)', key: 'duration', width: 85 },
          { header: 'Method', key: 'method', width: 80 },
        ],
        rows: records.map((a) => {
          const m = a.memberId as unknown as { memberId?: string; fullName?: string } | null;
          return {
            entryDate: a.entryDate,
            memberId: m?.memberId || '—',
            fullName: m?.fullName || '—',
            checkIn: dayjs(a.checkInTime).tz(tz).format('hh:mm A'),
            checkOut: a.checkOutTime ? dayjs(a.checkOutTime).tz(tz).format('hh:mm A') : 'Inside',
            duration: a.durationMinutes ?? '—',
            method: a.method,
          };
        }),
        summary: { totalVisits: records.length },
      };
    }

    case 'peak-hours': {
      const agg = await Attendance.aggregate([
        { $match: { gymId, checkInTime: { $gte: start, $lte: end } } },
        { $project: { hour: { $hour: { date: '$checkInTime', timezone: tz } } } },
        { $group: { _id: '$hour', visits: { $sum: 1 } } },
        { $sort: { visits: -1 } },
      ]);
      return {
        title: 'Peak Hours Report',
        columns: [
          { header: 'Hour Slot', key: 'slot', width: 160 },
          { header: 'Total Check-Ins', key: 'visits', width: 140 },
        ],
        rows: agg.map((r) => ({
          slot: `${String(r._id).padStart(2, '0')}:00 - ${String(r._id).padStart(2, '0')}:59`,
          visits: r.visits,
        })),
      };
    }

    case 'lead-conversion': {
      const enquiries = await Enquiry.find({
        gymId,
        enquiryDate: { $gte: start, $lte: end },
      })
        .sort({ enquiryDate: -1 })
        .lean();
      const converted = enquiries.filter((e) => e.status === 'converted').length;
      return {
        title: 'Lead Conversion Report',
        columns: [
          { header: 'Lead ID', key: 'leadId', width: 95 },
          { header: 'Customer Name', key: 'name', width: 150 },
          { header: 'Mobile', key: 'mobile', width: 100 },
          { header: 'Source', key: 'source', width: 100 },
          { header: 'Status', key: 'status', width: 95 },
          { header: 'Enquiry Date', key: 'date', width: 110 },
        ],
        rows: enquiries.map((e) => ({
          leadId: e.leadId,
          name: e.customerName,
          mobile: e.mobile,
          source: e.source,
          status: e.status,
          date: dayjs(e.enquiryDate).tz(tz).format('YYYY-MM-DD'),
        })),
        summary: {
          totalLeads: enquiries.length,
          converted,
          conversionRate:
            enquiries.length > 0 ? Math.round((converted / enquiries.length) * 1000) / 10 : 0,
        },
      };
    }

    case 'trainer-performance': {
      const trainers = await Trainer.find({ gymId }).lean();
      const memberCounts = await Member.aggregate([
        { $match: { gymId, isArchived: false, assignedTrainerId: { $ne: null } } },
        { $group: { _id: '$assignedTrainerId', count: { $sum: 1 } } },
      ]);
      const countMap = new Map(memberCounts.map((c) => [c._id.toString(), c.count]));
      return {
        title: 'Trainer Performance Report',
        columns: [
          { header: 'Trainer Name', key: 'name', width: 150 },
          { header: 'Specializations', key: 'specs', width: 180 },
          { header: 'Experience (Yrs)', key: 'exp', width: 110 },
          { header: 'Assigned Members', key: 'members', width: 120 },
          { header: 'Status', key: 'status', width: 90 },
        ],
        rows: trainers.map((t) => ({
          name: t.name,
          specs: t.specializations.join(', ') || 'General',
          exp: t.experienceYears,
          members: countMap.get(t._id.toString()) || 0,
          status: t.isActive ? 'Active' : 'Inactive',
        })),
      };
    }

    case 'member-retention': {
      const [active, expired, frozen, total] = await Promise.all([
        Member.countDocuments({ gymId, isArchived: false, membershipStatus: 'active' }),
        Member.countDocuments({ gymId, isArchived: false, membershipStatus: 'expired' }),
        Member.countDocuments({ gymId, isArchived: false, membershipStatus: 'frozen' }),
        Member.countDocuments({ gymId, isArchived: false }),
      ]);
      const retentionRate = total > 0 ? Math.round(((active + frozen) / total) * 1000) / 10 : 0;
      return {
        title: 'Member Retention Report',
        columns: [
          { header: 'Metric', key: 'metric', width: 220 },
          { header: 'Count / Value', key: 'value', width: 150 },
        ],
        rows: [
          { metric: 'Total Non-Archived Members', value: total },
          { metric: 'Active Members', value: active },
          { metric: 'Frozen Members', value: frozen },
          { metric: 'Expired Members', value: expired },
          { metric: 'Retention Rate (%)', value: `${retentionRate}%` },
        ],
        summary: { retentionRate, active, expired, frozen, total },
      };
    }

    default:
      throw new AppError(`Unknown report type: ${reportType}`, 400, 'INVALID_REPORT_TYPE');
  }
}

router.get(
  '/:type',
  requirePermission(PERMISSIONS.REPORTS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const reportType = String(req.params.type);
    if (
      FINANCIAL_REPORTS.has(reportType) &&
      !req.auth!.isOwner &&
      !req.auth!.permissions.includes(PERMISSIONS.REPORTS_REVENUE)
    ) {
      throw new AppError('Insufficient permissions for revenue/financial reports', 403, 'FORBIDDEN');
    }

    const tz = req.gym?.timezone || 'Asia/Kolkata';
    const start = req.query.startDate
      ? dayjs(String(req.query.startDate)).tz(tz).startOf('day').toDate()
      : dayjs().tz(tz).subtract(90, 'day').startOf('day').toDate();
    const end = req.query.endDate
      ? dayjs(String(req.query.endDate)).tz(tz).endOf('day').toDate()
      : dayjs().tz(tz).endOf('day').toDate();

    const data = await buildReportData(reportType, req.gym!._id as mongoose.Types.ObjectId, tz, start, end);

    const format = typeof req.query.export === 'string' ? req.query.export : '';
    if (format) {
      if (!req.auth!.isOwner && !req.auth!.permissions.includes(PERMISSIONS.REPORTS_EXPORT)) {
        throw new AppError('Insufficient permissions to export reports', 403, 'FORBIDDEN');
      }

      if (format === 'csv') {
        const csv = generateCsvString(data.columns, data.rows);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${reportType}.csv"`);
        return res.send(csv);
      }

      if (format === 'xlsx') {
        const xlsx = await generateExcelBuffer(data.title, data.columns, data.rows);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', `attachment; filename="${reportType}.xlsx"`);
        return res.send(xlsx);
      }

      if (format === 'pdf') {
        const pdf = await generateTableReportPdf({
          gym: req.gym!,
          title: data.title,
          subtitle: `Period: ${dayjs(start).tz(tz).format('DD MMM YYYY')} to ${dayjs(end).tz(tz).format('DD MMM YYYY')}`,
          columns: data.columns,
          rows: data.rows,
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${reportType}.pdf"`);
        return res.send(pdf);
      }
    }

    return sendSuccess(res, data);
  })
);

export default router;
