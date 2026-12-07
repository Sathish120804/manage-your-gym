import crypto from 'crypto';
import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { withOptionalTransaction } from '../../config/db';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { getNextSequence } from '../../models/Counter';
import { Enquiry } from '../../models/Enquiry';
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
import { escapeRegex, parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

router.get(
  '/analytics',
  requirePermission(PERMISSIONS.ENQUIRIES_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.gym!._id;
    const byStatus = await Enquiry.aggregate([
      { $match: { gymId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const counts: Record<string, number> = {
      new: 0,
      contacted: 0,
      interested: 0,
      trial: 0,
      converted: 0,
      lost: 0,
    };
    let total = 0;
    for (const row of byStatus) {
      counts[row._id] = row.count;
      total += row.count;
    }

    const conversionRate = total > 0 ? Math.round((counts.converted / total) * 1000) / 10 : 0;

    return sendSuccess(res, { total, counts, conversionRate });
  })
);

router.get(
  '/',
  requirePermission(PERMISSIONS.ENQUIRIES_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip, search } = parsePagination(req);
    const filter: Record<string, unknown> = { gymId: req.auth!.gymId };

    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ customerName: rx }, { mobile: rx }, { email: rx }, { leadId: rx }];
    }

    const [items, total] = await Promise.all([
      Enquiry.find(filter)
        .populate('interestedPlanId', 'name price durationDays')
        .populate('assignedStaffId', 'name roleSlug')
        .populate('convertedMemberId', 'memberId fullName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Enquiry.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Enquiries fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

const enquirySchema = z.object({
  customerName: z.string().min(2).max(120),
  mobile: z.string().min(7).max(20),
  email: z.string().email().optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other']).default('male'),
  interestedPlanId: z.string().optional().nullable(),
  source: z.string().max(60).default('Walk-in'),
  assignedStaffId: z.string().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  notes: z.string().max(500).optional(),
  status: z
    .enum(['new', 'contacted', 'interested', 'trial', 'converted', 'lost'])
    .default('new'),
});

router.post(
  '/',
  requirePermission(PERMISSIONS.ENQUIRIES_MANAGE),
  validate(enquirySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof enquirySchema>;
    const gymId = req.auth!.gymId;
    const seq = await getNextSequence(`enquiry:${gymId}`);
    const leadId = `LEAD-${String(seq).padStart(4, '0')}`;

    const enquiry = await Enquiry.create({
      gymId,
      branchId: req.auth!.branchId,
      leadId,
      customerName: body.customerName,
      mobile: body.mobile,
      email: body.email || undefined,
      gender: body.gender,
      interestedPlanId: body.interestedPlanId || undefined,
      source: body.source,
      assignedStaffId: body.assignedStaffId || req.auth!.userId,
      followUpDate: body.followUpDate ? new Date(body.followUpDate) : undefined,
      notes: body.notes,
      status: body.status,
      createdBy: req.auth!.userId,
    });

    await Notification.create({
      gymId,
      type: 'enquiry_new',
      title: `New Enquiry: ${enquiry.customerName}`,
      description: `${enquiry.leadId} via ${enquiry.source} (${enquiry.mobile}).`,
      relatedEnquiryId: enquiry._id,
      actionLink: '/enquiries',
    });

    await recordRequestAudit(req, {
      action: 'enquiry.create',
      module: 'enquiries',
      entityType: 'Enquiry',
      entityId: enquiry._id.toString(),
      description: `Added enquiry ${enquiry.leadId} for ${enquiry.customerName}`,
    });

    return sendSuccess(res, enquiry, 'Enquiry created', 201);
  })
);

router.put(
  '/:id',
  requirePermission(PERMISSIONS.ENQUIRIES_MANAGE),
  validate(enquirySchema.partial()),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as Partial<z.infer<typeof enquirySchema>>;
    const enquiry = await Enquiry.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!enquiry) throw new AppError('Enquiry not found', 404, 'ENQUIRY_NOT_FOUND');

    if (body.customerName !== undefined) enquiry.customerName = body.customerName;
    if (body.mobile !== undefined) enquiry.mobile = body.mobile;
    if (body.email !== undefined) enquiry.email = body.email || undefined;
    if (body.gender !== undefined) enquiry.gender = body.gender;
    if (body.interestedPlanId !== undefined) {
      enquiry.interestedPlanId = (body.interestedPlanId || undefined) as never;
    }
    if (body.source !== undefined) enquiry.source = body.source;
    if (body.assignedStaffId !== undefined) {
      enquiry.assignedStaffId = (body.assignedStaffId || undefined) as never;
    }
    if (body.followUpDate !== undefined) {
      enquiry.followUpDate = body.followUpDate ? new Date(body.followUpDate) : undefined;
    }
    if (body.notes !== undefined) enquiry.notes = body.notes;
    if (body.status !== undefined) enquiry.status = body.status;

    await enquiry.save();
    return sendSuccess(res, enquiry, 'Enquiry updated');
  })
);

const interactionSchema = z.object({
  note: z.string().min(2).max(500),
  outcome: z.string().max(120).optional(),
  nextFollowUpDate: z.string().optional().nullable(),
  status: z.enum(['new', 'contacted', 'interested', 'trial', 'lost']).optional(),
});

router.post(
  '/:id/interactions',
  requirePermission(PERMISSIONS.ENQUIRIES_MANAGE),
  validate(interactionSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof interactionSchema>;
    const enquiry = await Enquiry.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!enquiry) throw new AppError('Enquiry not found', 404, 'ENQUIRY_NOT_FOUND');

    enquiry.interactions.push({
      note: body.note,
      outcome: body.outcome,
      contactedAt: new Date(),
      contactedBy: req.auth!.userId as never,
    });
    if (body.nextFollowUpDate !== undefined) {
      enquiry.followUpDate = body.nextFollowUpDate
        ? new Date(body.nextFollowUpDate)
        : undefined;
    }
    if (body.status) {
      enquiry.status = body.status;
    } else if (enquiry.status === 'new') {
      enquiry.status = 'contacted';
    }
    await enquiry.save();

    return sendSuccess(res, enquiry, 'Follow-up interaction logged');
  })
);

const convertSchema = z.object({
  planId: z.string().optional().nullable(),
  amountPaid: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('cash'),
});

router.post(
  '/:id/convert',
  requirePermission(PERMISSIONS.ENQUIRIES_MANAGE),
  validate(convertSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof convertSchema>;
    const gymId = req.auth!.gymId;
    const tz = req.gym?.timezone || 'Asia/Kolkata';
    const prefix = req.gym?.membershipDefaults?.memberIdPrefix || 'GYM';

    const enquiry = await Enquiry.findOne({ _id: req.params.id, gymId });
    if (!enquiry) throw new AppError('Enquiry not found', 404, 'ENQUIRY_NOT_FOUND');
    if (enquiry.status === 'converted' && enquiry.convertedMemberId) {
      throw new AppError('Lead is already converted to a member', 409, 'ALREADY_CONVERTED');
    }

    const result = await withOptionalTransaction(async (session) => {
      // Check if mobile already exists to prevent duplicate member creation
      let member = await Member.findOne({ gymId, mobile: enquiry.mobile, isArchived: false });
      if (!member) {
        const seq = await getNextSequence(`member:${gymId}`);
        const memberId = `${prefix}-${String(seq).padStart(4, '0')}`;
        const qrToken = `MYG-${crypto.randomBytes(16).toString('hex')}`;

        const [createdMember] = await Member.create(
          [
            {
              gymId,
              branchId: enquiry.branchId || req.auth!.branchId,
              memberId,
              qrToken,
              fullName: enquiry.customerName,
              gender: enquiry.gender || 'male',
              mobile: enquiry.mobile,
              email: enquiry.email,
              joiningSource: enquiry.source || 'Enquiry',
              membershipStatus: 'inactive',
              internalNotes: enquiry.notes,
              registrationDate: new Date(),
              createdBy: req.auth!.userId,
            },
          ],
          session ? { session } : undefined
        );
        member = createdMember;
      }

      const planIdToUse = body.planId || enquiry.interestedPlanId?.toString();
      let membership = null;
      if (planIdToUse) {
        const plan = await MembershipPlan.findOne({ _id: planIdToUse, gymId, isArchived: false });
        if (plan) {
          const totalPrice = plan.price + (plan.joiningFee || 0);
          const discount = Math.min(totalPrice, body.discount || 0);
          const finalPrice = Math.max(0, totalPrice - discount);
          const paidNow = Math.min(finalPrice, body.amountPaid || 0);
          const outstandingBalance = Math.max(0, finalPrice - paidNow);
          const start = dayjs().tz(tz).startOf('day');
          const end = start.add(plan.durationDays, 'day').endOf('day');

          const [ms] = await Membership.create(
            [
              {
                gymId,
                branchId: member.branchId,
                memberId: member._id,
                planId: plan._id,
                planSnapshot: {
                  name: plan.name,
                  category: plan.category,
                  durationDays: plan.durationDays,
                  price: plan.price,
                  joiningFee: plan.joiningFee || 0,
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
                paymentStatus:
                  outstandingBalance === 0 ? 'paid' : paidNow > 0 ? 'partially_paid' : 'pending',
                createdBy: req.auth!.userId,
              },
            ],
            session ? { session } : undefined
          );
          membership = ms;
          member.currentMembershipId = ms._id as never;
          member.membershipStatus = 'active';
          await member.save(session ? { session } : undefined);

          if (paidNow > 0) {
            const paySeq = await getNextSequence('platform:payment');
            const paymentId = `PAY-${dayjs().format('YYYYMMDD')}-${String(paySeq).padStart(5, '0')}`;
            await Payment.create(
              [
                {
                  gymId,
                  branchId: member.branchId,
                  paymentId,
                  memberId: member._id,
                  membershipId: ms._id,
                  type: 'payment',
                  amount: paidNow,
                  paymentMethod: body.paymentMethod,
                  paymentDate: new Date(),
                  status: outstandingBalance === 0 ? 'paid' : 'partially_paid',
                  notes: `Converted from lead ${enquiry.leadId}`,
                  recordedBy: req.auth!.userId,
                },
              ],
              session ? { session } : undefined
            );
          }
        }
      }

      enquiry.status = 'converted';
      enquiry.convertedMemberId = member._id as never;
      enquiry.convertedAt = new Date();
      await enquiry.save(session ? { session } : undefined);

      return { enquiry, member, membership };
    });

    await recordRequestAudit(req, {
      action: 'enquiry.convert',
      module: 'enquiries',
      entityType: 'Enquiry',
      entityId: enquiry._id.toString(),
      description: `Converted lead ${enquiry.leadId} into member ${result.member.memberId}`,
    });

    return sendSuccess(res, result, 'Lead converted to member successfully');
  })
);

export default router;
