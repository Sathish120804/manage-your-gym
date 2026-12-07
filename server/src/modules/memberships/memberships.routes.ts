import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { withOptionalTransaction } from '../../config/db';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { getNextSequence } from '../../models/Counter';
import { Member } from '../../models/Member';
import { Membership } from '../../models/Membership';
import { MembershipPlan } from '../../models/MembershipPlan';
import { Notification } from '../../models/Notification';
import { Payment } from '../../models/Payment';
import { recordRequestAudit } from '../../services/audit.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { dayjs } from '../../utils/calculations';
import { parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.MEMBERSHIPS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = parsePagination(req);
    const gymId = req.auth!.gymId;
    const filter: Record<string, unknown> = { gymId };

    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (typeof req.query.memberId === 'string' && req.query.memberId) {
      filter.memberId = req.query.memberId;
    }
    if (req.query.expiringSoon === 'true') {
      const tz = req.gym?.timezone || 'Asia/Kolkata';
      const now = dayjs().tz(tz);
      filter.status = 'active';
      filter.endDate = {
        $gte: now.startOf('day').toDate(),
        $lte: now.add(7, 'day').endOf('day').toDate(),
      };
    }

    const [items, total] = await Promise.all([
      Membership.find(filter)
        .populate('memberId', 'memberId fullName mobile email membershipStatus')
        .populate('planId', 'name code category durationDays')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Membership.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Memberships fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

const assignSchema = z.object({
  memberId: z.string(),
  planId: z.string(),
  startDate: z.string().optional(),
  discount: z.coerce.number().min(0).default(0),
  amountPaid: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('cash'),
  transactionReference: z.string().optional(),
  mode: z.enum(['assign', 'renew', 'upgrade', 'downgrade']).default('assign'),
  notes: z.string().max(400).optional(),
});

router.post(
  '/assign',
  requirePermission(PERMISSIONS.MEMBERSHIPS_MANAGE),
  validate(assignSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof assignSchema>;
    const gymId = req.auth!.gymId;
    const tz = req.gym?.timezone || 'Asia/Kolkata';

    const [member, plan] = await Promise.all([
      Member.findOne({ _id: body.memberId, gymId, isArchived: false }),
      MembershipPlan.findOne({ _id: body.planId, gymId, isArchived: false }),
    ]);

    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    if (!plan) throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');

    const result = await withOptionalTransaction(async (session) => {
      let previousMembershipId = member.currentMembershipId;

      if (previousMembershipId && (body.mode === 'upgrade' || body.mode === 'downgrade')) {
        await Membership.updateOne(
          { _id: previousMembershipId, gymId, status: 'active' },
          { $set: { status: 'upgraded' } },
          session ? { session } : undefined
        );
      }

      const start = body.startDate
        ? dayjs(body.startDate).tz(tz).startOf('day')
        : dayjs().tz(tz).startOf('day');
      const end = start.add(plan.durationDays, 'day').endOf('day');

      // On renewal, do not charge joiningFee again unless mode is 'assign'
      const joiningFee = body.mode === 'assign' ? plan.joiningFee || 0 : 0;
      const totalPrice = plan.price + joiningFee;
      const discount = Math.min(totalPrice, body.discount || 0);
      const finalPrice = Math.max(0, totalPrice - discount);
      const paidNow = Math.min(finalPrice, body.amountPaid || 0);
      const outstandingBalance = Math.max(0, finalPrice - paidNow);
      const paymentStatus =
        outstandingBalance === 0
          ? 'paid'
          : paidNow > 0
            ? 'partially_paid'
            : 'pending';

      const [membership] = await Membership.create(
        [
          {
            gymId,
            branchId: member.branchId || req.auth!.branchId,
            memberId: member._id,
            planId: plan._id,
            planSnapshot: {
              name: plan.name,
              category: plan.category,
              durationDays: plan.durationDays,
              price: plan.price,
              joiningFee,
            },
            startDate: start.toDate(),
            endDate: end.toDate(),
            originalEndDate: end.toDate(),
            status: 'active',
            totalPrice,
            discount,
            finalPrice,
            amountPaid: paidNow,
            outstandingBalance,
            paymentStatus,
            previousMembershipId,
            notes: body.notes,
            createdBy: req.auth!.userId,
          },
        ],
        session ? { session } : undefined
      );

      member.currentMembershipId = membership._id as never;
      member.membershipStatus = 'active';
      await member.save(session ? { session } : undefined);

      let payment = null;
      if (paidNow > 0) {
        const paySeq = await getNextSequence('platform:payment');
        const paymentId = `PAY-${dayjs().format('YYYYMMDD')}-${String(paySeq).padStart(5, '0')}`;
        const [createdPay] = await Payment.create(
          [
            {
              gymId,
              branchId: member.branchId || req.auth!.branchId,
              paymentId,
              memberId: member._id,
              membershipId: membership._id,
              type: 'payment',
              amount: paidNow,
              paymentMethod: body.paymentMethod,
              paymentDate: new Date(),
              transactionReference: body.transactionReference,
              status: outstandingBalance === 0 ? 'paid' : 'partially_paid',
              notes: `${body.mode.toUpperCase()}: ${plan.name}`,
              recordedBy: req.auth!.userId,
            },
          ],
          session ? { session } : undefined
        );
        payment = createdPay;
      }

      if (body.mode === 'renew') {
        await Notification.create(
          [
            {
              gymId,
              type: 'membership_renewed',
              title: `Membership Renewed: ${member.fullName}`,
              description: `${member.fullName} renewed on ${plan.name} until ${end.format('DD MMM YYYY')}.`,
              relatedMemberId: member._id,
              actionLink: `/members/${member._id}`,
            },
          ],
          session ? { session } : undefined
        );
      }

      return { membership, payment };
    });

    await recordRequestAudit(req, {
      action: `membership.${body.mode}`,
      module: 'memberships',
      entityType: 'Membership',
      entityId: result.membership._id.toString(),
      description: `${body.mode} plan "${plan.name}" for ${member.fullName} (${member.memberId})`,
    });

    return sendSuccess(res, result, 'Membership processed successfully', 201);
  })
);

const freezeSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string().min(3).max(300),
  approvedExtensionDays: z.coerce.number().int().min(0).max(365).default(0),
});

router.post(
  '/:id/freeze',
  requirePermission(PERMISSIONS.MEMBERSHIPS_MANAGE),
  validate(freezeSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof freezeSchema>;
    const gymId = req.auth!.gymId;

    const membership = await Membership.findOne({ _id: req.params.id, gymId });
    if (!membership) throw new AppError('Membership not found', 404, 'MEMBERSHIP_NOT_FOUND');
    if (membership.status !== 'active') {
      throw new AppError('Only active memberships can be frozen', 400, 'INVALID_STATUS');
    }

    const freezeStart = new Date(body.startDate);
    const freezeEnd = new Date(body.endDate);
    if (freezeEnd <= freezeStart) {
      throw new AppError('Freeze end date must be after start date', 400, 'INVALID_DATES');
    }

    membership.status = 'frozen';
    membership.freezeHistory.push({
      startDate: freezeStart,
      endDate: freezeEnd,
      reason: body.reason,
      approvedExtensionDays: body.approvedExtensionDays,
      recordedBy: req.auth!.userId as never,
    });
    if (body.approvedExtensionDays > 0) {
      membership.endDate = dayjs(membership.endDate)
        .add(body.approvedExtensionDays, 'day')
        .toDate();
    }
    await membership.save();

    const member = await Member.findOneAndUpdate(
      { _id: membership.memberId, gymId },
      { membershipStatus: 'frozen' },
      { new: true }
    );

    if (member) {
      await Notification.create({
        gymId,
        type: 'membership_frozen',
        title: `Membership Frozen: ${member.fullName}`,
        description: `${member.fullName}'s membership was frozen (${body.reason}).`,
        relatedMemberId: member._id,
        actionLink: `/members/${member._id}`,
      });
    }

    await recordRequestAudit(req, {
      action: 'membership.freeze',
      module: 'memberships',
      entityType: 'Membership',
      entityId: membership._id.toString(),
      description: `Froze membership for ${body.reason} (extended by ${body.approvedExtensionDays} days)`,
    });

    return sendSuccess(res, membership, 'Membership frozen');
  })
);

router.post(
  '/:id/resume',
  requirePermission(PERMISSIONS.MEMBERSHIPS_MANAGE),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const membership = await Membership.findOne({ _id: req.params.id, gymId });
    if (!membership) throw new AppError('Membership not found', 404, 'MEMBERSHIP_NOT_FOUND');
    if (membership.status !== 'frozen') {
      throw new AppError('Only frozen memberships can be resumed', 400, 'INVALID_STATUS');
    }

    const latestFreeze = membership.freezeHistory[membership.freezeHistory.length - 1];
    if (latestFreeze && !latestFreeze.resumedAt) {
      latestFreeze.resumedAt = new Date();
    }
    membership.status = membership.endDate < new Date() ? 'expired' : 'active';
    await membership.save();

    await Member.updateOne(
      { _id: membership.memberId, gymId },
      { membershipStatus: membership.status }
    );

    await recordRequestAudit(req, {
      action: 'membership.resume',
      module: 'memberships',
      entityType: 'Membership',
      entityId: membership._id.toString(),
      description: `Resumed membership (${membership.status})`,
    });

    return sendSuccess(res, membership, 'Membership resumed');
  })
);

const cancelSchema = z.object({
  reason: z.string().min(3).max(300),
});

router.post(
  '/:id/cancel',
  requirePermission(PERMISSIONS.MEMBERSHIPS_MANAGE),
  validate(cancelSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { reason } = req.body as z.infer<typeof cancelSchema>;
    const gymId = req.auth!.gymId;
    const membership = await Membership.findOne({ _id: req.params.id, gymId });
    if (!membership) throw new AppError('Membership not found', 404, 'MEMBERSHIP_NOT_FOUND');

    membership.status = 'cancelled';
    membership.cancelledAt = new Date();
    membership.cancelReason = reason;
    await membership.save();

    await Member.updateOne(
      { _id: membership.memberId, gymId },
      { membershipStatus: 'inactive' }
    );

    await recordRequestAudit(req, {
      action: 'membership.cancel',
      module: 'memberships',
      entityType: 'Membership',
      entityId: membership._id.toString(),
      description: `Cancelled membership: ${reason}`,
    });

    return sendSuccess(res, membership, 'Membership cancelled');
  })
);

export default router;
