import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { withOptionalTransaction } from '../../config/db';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { getNextSequence } from '../../models/Counter';
import { Member } from '../../models/Member';
import { Membership } from '../../models/Membership';
import { Notification } from '../../models/Notification';
import { Payment } from '../../models/Payment';
import { recordRequestAudit } from '../../services/audit.service';
import { calculateFinancialSummary } from '../../services/finance.service';
import { generatePaymentReceiptPdf } from '../../services/pdf.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  dayjs,
  getMonthBounds,
  getTodayBounds,
  getWeekBounds,
  getYearBounds,
} from '../../utils/calculations';
import { escapeRegex, parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

router.get(
  '/summary',
  requirePermission(PERMISSIONS.PAYMENTS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const tz = req.gym?.timezone || 'Asia/Kolkata';

    const today = getTodayBounds(tz);
    const week = getWeekBounds(tz);
    const month = getMonthBounds(tz);
    const year = getYearBounds(tz);

    const [todaySummary, weekSummary, monthSummary, yearSummary] = await Promise.all([
      calculateFinancialSummary(gymId, today.start, today.end),
      calculateFinancialSummary(gymId, week.start, week.end),
      calculateFinancialSummary(gymId, month.start, month.end),
      calculateFinancialSummary(gymId, year.start, year.end),
    ]);

    return sendSuccess(res, {
      todayCollections: todaySummary.netCollections,
      weekCollections: weekSummary.netCollections,
      monthlyCollections: monthSummary.netCollections,
      yearlyCollections: yearSummary.netCollections,
      outstandingDues: monthSummary.outstandingDues,
      monthlyRefunds: monthSummary.refunds,
      monthlyExpenses: monthSummary.totalExpenses,
      monthlyNetOperatingResult: monthSummary.netOperatingResult,
      yearlyExpenses: yearSummary.totalExpenses,
      yearlyNetOperatingResult: yearSummary.netOperatingResult,
    });
  })
);

router.get(
  '/dues',
  requirePermission(PERMISSIONS.PAYMENTS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = parsePagination(req);
    const gymId = req.auth!.gymId;
    const filter = {
      gymId,
      outstandingBalance: { $gt: 0 },
      status: { $in: ['active', 'expired', 'frozen'] },
    };

    const [items, total] = await Promise.all([
      Membership.find(filter)
        .populate('memberId', 'memberId fullName mobile email')
        .sort({ outstandingBalance: -1, endDate: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Membership.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Pending dues fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.get(
  '/',
  requirePermission(PERMISSIONS.PAYMENTS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip, search } = parsePagination(req);
    const gymId = req.auth!.gymId;
    const filter: Record<string, unknown> = { gymId };

    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (typeof req.query.type === 'string' && req.query.type && req.query.type !== 'all') {
      filter.type = req.query.type;
    }
    if (
      typeof req.query.paymentMethod === 'string' &&
      req.query.paymentMethod &&
      req.query.paymentMethod !== 'all'
    ) {
      filter.paymentMethod = req.query.paymentMethod;
    }
    if (typeof req.query.memberId === 'string' && req.query.memberId) {
      filter.memberId = req.query.memberId;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      const matchedMembers = await Member.find({
        gymId,
        $or: [{ fullName: rx }, { memberId: rx }, { mobile: rx }],
      })
        .select('_id')
        .lean();
      filter.$or = [
        { paymentId: rx },
        { transactionReference: rx },
        { memberId: { $in: matchedMembers.map((m) => m._id) } },
      ];
    }

    const [items, total] = await Promise.all([
      Payment.find(filter)
        .populate('memberId', 'memberId fullName mobile email')
        .populate('membershipId', 'planSnapshot startDate endDate finalPrice outstandingBalance')
        .populate('recordedBy', 'name roleSlug')
        .sort({ paymentDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Payment.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Payments fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

const recordPaymentSchema = z.object({
  memberId: z.string(),
  membershipId: z.string().optional(),
  amount: z.coerce.number().positive(),
  type: z.enum(['payment', 'advance']).default('payment'),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('cash'),
  paymentDate: z.string().optional(),
  dueDate: z.string().optional(),
  transactionReference: z.string().max(100).optional(),
  notes: z.string().max(400).optional(),
  idempotencyKey: z.string().max(100).optional(),
});

router.post(
  '/',
  requirePermission(PERMISSIONS.PAYMENTS_RECORD),
  validate(recordPaymentSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof recordPaymentSchema>;
    const gymId = req.auth!.gymId;

    // Idempotency check to prevent duplicate submissions on repeated clicks/retries
    const idempKey = body.idempotencyKey?.trim();
    if (idempKey) {
      const existing = await Payment.findOne({ gymId, idempotencyKey: idempKey }).populate(
        'memberId',
        'memberId fullName mobile'
      );
      if (existing) {
        return sendSuccess(res, existing, 'Payment already recorded (idempotent)', 200);
      }
    }

    const member = await Member.findOne({ _id: body.memberId, gymId });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    // Prevent duplicate transaction reference if supplied
    const txRef = body.transactionReference?.trim();
    if (txRef) {
      const existingRef = await Payment.findOne({ gymId, transactionReference: txRef });
      if (existingRef) {
        throw new AppError(
          `Duplicate transaction reference "${txRef}" already recorded on ${existingRef.paymentId}`,
          409,
          'DUPLICATE_TRANSACTION_REF'
        );
      }
    }

    const payment = await withOptionalTransaction(async (session) => {
      let membership = null;
      const targetMembershipId = body.membershipId || member.currentMembershipId?.toString();
      if (targetMembershipId) {
        membership = await Membership.findOne({
          _id: targetMembershipId,
          gymId,
          memberId: member._id,
        });
      }

      let status: 'paid' | 'partially_paid' = 'paid';
      if (membership && body.type === 'payment') {
        if (membership.status === 'cancelled' || membership.status === 'upgraded') {
          throw new AppError(
            `Cannot collect payment on a ${membership.status} membership`,
            400,
            'INVALID_MEMBERSHIP_STATUS'
          );
        }
        if (membership.outstandingBalance <= 0) {
          throw new AppError(
            'This membership has no outstanding balance. Record excess as Advance if needed.',
            400,
            'NO_OUTSTANDING_BALANCE'
          );
        }
        if (body.amount > membership.outstandingBalance) {
          throw new AppError(
            `Payment amount (${body.amount}) exceeds outstanding balance (${membership.outstandingBalance}). Record excess as Advance.`,
            400,
            'AMOUNT_EXCEEDS_BALANCE'
          );
        }
        membership.amountPaid += body.amount;
        membership.outstandingBalance = Math.max(
          0,
          membership.finalPrice - membership.amountPaid
        );
        membership.paymentStatus =
          membership.outstandingBalance === 0 ? 'paid' : 'partially_paid';
        status = membership.outstandingBalance === 0 ? 'paid' : 'partially_paid';
        await membership.save(session ? { session } : undefined);
      }

      const seq = await getNextSequence('platform:payment');
      const paymentId = `PAY-${dayjs().format('YYYYMMDD')}-${String(seq).padStart(5, '0')}`;

      const [created] = await Payment.create(
        [
          {
            gymId,
            branchId: member.branchId || req.auth!.branchId,
            paymentId,
            memberId: member._id,
            membershipId: membership?._id,
            type: body.type,
            amount: body.amount,
            paymentMethod: body.paymentMethod,
            paymentDate: body.paymentDate ? new Date(body.paymentDate) : new Date(),
            dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
            transactionReference: txRef || undefined,
            idempotencyKey: idempKey || undefined,
            status,
            notes: body.notes,
            recordedBy: req.auth!.userId,
          },
        ],
        session ? { session } : undefined
      );

      await Notification.create(
        [
          {
            gymId,
            type: 'payment_success',
            title: `Payment Received: ${member.fullName}`,
            description: `Collected ${req.gym!.currencySymbol}${body.amount} via ${body.paymentMethod.toUpperCase()} (${paymentId}).`,
            relatedMemberId: member._id,
            actionLink: `/payments`,
          },
        ],
        session ? { session } : undefined
      );

      return created;
    });

    await recordRequestAudit(req, {
      action: 'payment.record',
      module: 'payments',
      entityType: 'Payment',
      entityId: payment._id.toString(),
      description: `Recorded ${body.type} of ${body.amount} for ${member.fullName} (${payment.paymentId})`,
    });

    const populated = await payment.populate('memberId', 'memberId fullName mobile');
    return sendSuccess(res, populated, 'Payment recorded successfully', 201);
  })
);

const refundSchema = z.object({
  amount: z.coerce.number().positive(),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('bank_transfer'),
  notes: z.string().min(3).max(400),
});

router.post(
  '/:id/refund',
  requirePermission(PERMISSIONS.PAYMENTS_REFUND),
  validate(refundSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof refundSchema>;
    const gymId = req.auth!.gymId;

    const original = await Payment.findOne({ _id: req.params.id, gymId });
    if (!original) throw new AppError('Payment record not found', 404, 'PAYMENT_NOT_FOUND');
    if (original.type === 'refund') {
      throw new AppError('Cannot refund a refund record', 400, 'INVALID_REFUND');
    }
    if (body.amount > original.amount) {
      throw new AppError('Refund amount cannot exceed original payment', 400, 'REFUND_EXCEEDS_ORIGINAL');
    }

    const refundRecord = await withOptionalTransaction(async (session) => {
      const seq = await getNextSequence('platform:payment');
      const paymentId = `REF-${dayjs().format('YYYYMMDD')}-${String(seq).padStart(5, '0')}`;

      const [created] = await Payment.create(
        [
          {
            gymId,
            branchId: original.branchId,
            paymentId,
            memberId: original.memberId,
            membershipId: original.membershipId,
            type: 'refund',
            amount: body.amount,
            paymentMethod: body.paymentMethod,
            paymentDate: new Date(),
            status: 'refunded',
            notes: `Refund against ${original.paymentId}: ${body.notes}`,
            relatedPaymentId: original._id,
            recordedBy: req.auth!.userId,
          },
        ],
        session ? { session } : undefined
      );

      if (original.membershipId) {
        const ms = await Membership.findOne({ _id: original.membershipId, gymId });
        if (ms) {
          ms.amountPaid = Math.max(0, ms.amountPaid - body.amount);
          ms.outstandingBalance = Math.max(0, ms.finalPrice - ms.amountPaid);
          ms.paymentStatus =
            ms.amountPaid === 0 ? 'refunded' : ms.outstandingBalance === 0 ? 'paid' : 'partially_paid';
          await ms.save(session ? { session } : undefined);
        }
      }

      return created;
    });

    await recordRequestAudit(req, {
      action: 'payment.refund',
      module: 'payments',
      entityType: 'Payment',
      entityId: refundRecord._id.toString(),
      description: `Issued refund ${refundRecord.paymentId} of ${body.amount} against ${original.paymentId}`,
    });

    return sendSuccess(res, refundRecord, 'Refund recorded in immutable ledger', 201);
  })
);

router.get(
  '/:id/receipt',
  requirePermission(PERMISSIONS.PAYMENTS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const payment = await Payment.findOne({ _id: req.params.id, gymId }).populate(
      'recordedBy',
      'name'
    );
    if (!payment) throw new AppError('Payment not found', 404, 'PAYMENT_NOT_FOUND');

    const member = await Member.findOne({ _id: payment.memberId, gymId });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    const membership = payment.membershipId
      ? await Membership.findOne({ _id: payment.membershipId, gymId })
      : null;

    const recordedByName =
      (payment.recordedBy as unknown as { name?: string })?.name || 'Admin';

    const pdf = await generatePaymentReceiptPdf({
      gym: req.gym!,
      payment,
      member,
      membership,
      recordedByName,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="receipt-${payment.paymentId}.pdf"`
    );
    return res.send(pdf);
  })
);

export default router;
