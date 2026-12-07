import crypto from 'crypto';
import { Request, Response, Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { withOptionalTransaction } from '../../config/db';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { upload } from '../../middleware/upload.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Attendance } from '../../models/Attendance';
import { AuditLog } from '../../models/AuditLog';
import { BodyProgress } from '../../models/BodyProgress';
import { getNextSequence } from '../../models/Counter';
import { Member } from '../../models/Member';
import { Membership } from '../../models/Membership';
import { MembershipPlan } from '../../models/MembershipPlan';
import { Notification } from '../../models/Notification';
import { Payment } from '../../models/Payment';
import { WorkoutPlan } from '../../models/WorkoutPlan';
import { recordRequestAudit } from '../../services/audit.service';
import { generateCsvString, generateExcelBuffer } from '../../services/excel.service';
import { generateMemberProfilePdf } from '../../services/pdf.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { calculateAge, calculateBMI, dayjs, getBMICategory } from '../../utils/calculations';
import { escapeRegex, parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

function enrichMember<T extends { dateOfBirth?: Date; heightCm?: number; weightKg?: number }>(
  member: T,
  tz: string
) {
  const age = calculateAge(member.dateOfBirth, tz);
  const bmi = calculateBMI(member.heightCm, member.weightKg);
  const bmiCategory = getBMICategory(bmi);
  return { ...member, age, bmi, bmiCategory };
}

router.get(
  '/',
  requirePermission(PERMISSIONS.MEMBERS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(req);
    const gymId = req.auth!.gymId;
    const tz = req.gym?.timezone || 'Asia/Kolkata';

    const statusParam = typeof req.query.status === 'string' ? req.query.status : 'all';
    const filter: Record<string, unknown> = { gymId };

    if (statusParam === 'archived') {
      filter.isArchived = true;
    } else if (statusParam === 'all') {
      filter.isArchived = false;
    } else {
      filter.isArchived = false;
      filter.membershipStatus = statusParam;
    }

    if (typeof req.query.gender === 'string' && req.query.gender) {
      filter.gender = req.query.gender;
    }
    if (typeof req.query.trainerId === 'string' && req.query.trainerId) {
      filter.assignedTrainerId = req.query.trainerId;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { fullName: rx },
        { memberId: rx },
        { mobile: rx },
        { email: rx },
        { city: rx },
      ];
    }

    const allowedSortFields = new Set([
      'createdAt',
      'fullName',
      'memberId',
      'registrationDate',
      'membershipStatus',
    ]);
    const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';

    const [items, total, counts] = await Promise.all([
      Member.find(filter)
        .populate('assignedTrainerId', 'name specializations')
        .populate({
          path: 'currentMembershipId',
          select: 'planSnapshot startDate endDate status finalPrice amountPaid outstandingBalance paymentStatus',
        })
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      Member.countDocuments(filter),
      Member.aggregate([
        { $match: { gymId: req.gym!._id } },
        {
          $group: {
            _id: { isArchived: '$isArchived', status: '$membershipStatus' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const statusCounts: Record<string, number> = {
      all: 0,
      active: 0,
      inactive: 0,
      expired: 0,
      suspended: 0,
      frozen: 0,
      archived: 0,
    };
    for (const c of counts) {
      if (c._id.isArchived) {
        statusCounts.archived += c.count;
      } else {
        statusCounts.all += c.count;
        if (c._id.status in statusCounts) {
          statusCounts[c._id.status] += c.count;
        }
      }
    }

    const enriched = items.map((m) => enrichMember(m, tz));

    return sendSuccess(res, enriched, 'Members fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      statusCounts,
    });
  })
);

router.get(
  '/export',
  requirePermission(PERMISSIONS.MEMBERS_EXPORT),
  asyncHandler(async (req: Request, res: Response) => {
    const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
    const statusParam = typeof req.query.status === 'string' ? req.query.status : 'all';
    const tz = req.gym?.timezone || 'Asia/Kolkata';

    const filter: Record<string, unknown> = { gymId: req.auth!.gymId };
    if (statusParam === 'archived') {
      filter.isArchived = true;
    } else if (statusParam !== 'all') {
      filter.isArchived = false;
      filter.membershipStatus = statusParam;
    } else {
      filter.isArchived = false;
    }

    const members = await Member.find(filter)
      .populate('currentMembershipId', 'planSnapshot startDate endDate outstandingBalance')
      .sort({ createdAt: -1 })
      .lean();

    const columns = [
      { header: 'Member ID', key: 'memberId', width: 16 },
      { header: 'Full Name', key: 'fullName', width: 24 },
      { header: 'Mobile', key: 'mobile', width: 16 },
      { header: 'Email', key: 'email', width: 24 },
      { header: 'Gender', key: 'gender', width: 10 },
      { header: 'Age', key: 'age', width: 8 },
      { header: 'Status', key: 'status', width: 14 },
      { header: 'Plan', key: 'plan', width: 22 },
      { header: 'Expiry Date', key: 'expiryDate', width: 16 },
      { header: 'Balance Due', key: 'outstanding', width: 14 },
      { header: 'Joined On', key: 'joinedOn', width: 16 },
    ];

    const rows = members.map((m) => {
      const ms = m.currentMembershipId as unknown as {
        planSnapshot?: { name: string };
        endDate?: Date;
        outstandingBalance?: number;
      } | null;
      return {
        memberId: m.memberId,
        fullName: m.fullName,
        mobile: m.mobile,
        email: m.email || '',
        gender: m.gender,
        age: calculateAge(m.dateOfBirth, tz) ?? '',
        status: m.membershipStatus,
        plan: ms?.planSnapshot?.name || 'None',
        expiryDate: ms?.endDate ? dayjs(ms.endDate).tz(tz).format('YYYY-MM-DD') : '',
        outstanding: ms?.outstandingBalance ?? 0,
        joinedOn: dayjs(m.registrationDate).tz(tz).format('YYYY-MM-DD'),
      };
    });

    await recordRequestAudit(req, {
      action: 'member.export',
      module: 'members',
      entityType: 'Member',
      description: `Exported ${rows.length} members as ${format.toUpperCase()}`,
    });

    if (format === 'csv') {
      const csv = generateCsvString(columns, rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="members.csv"');
      return res.send(csv);
    }

    const buf = await generateExcelBuffer('Members', columns, rows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="members.xlsx"');
    return res.send(buf);
  })
);

const createMemberSchema = z.object({
  fullName: z.string().min(2).max(120),
  gender: z.enum(['male', 'female', 'other']).default('male'),
  dateOfBirth: z.string().optional().nullable(),
  mobile: z.string().min(7).max(20),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().max(250).optional(),
  city: z.string().max(80).optional(),
  emergencyContact: z
    .object({
      name: z.string().optional(),
      phone: z.string().optional(),
      relationship: z.string().optional(),
    })
    .optional(),
  heightCm: z.coerce.number().min(30).max(300).optional().nullable(),
  weightKg: z.coerce.number().min(10).max(500).optional().nullable(),
  assignedTrainerId: z.string().optional().nullable(),
  joiningSource: z.string().max(60).optional(),
  medicalNotes: z.string().max(1000).optional(),
  internalNotes: z.string().max(1000).optional(),
  communicationConsent: z
    .object({
      whatsapp: z.boolean().default(true),
      email: z.boolean().default(true),
      sms: z.boolean().default(true),
    })
    .optional(),
  // Optional initial membership & payment
  planId: z.string().optional().nullable(),
  startDate: z.string().optional(),
  discount: z.coerce.number().min(0).default(0),
  amountPaid: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('cash'),
  transactionReference: z.string().max(100).optional(),
});

router.post(
  '/',
  requirePermission(PERMISSIONS.MEMBERS_CREATE),
  validate(createMemberSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createMemberSchema>;
    const gymId = req.auth!.gymId;
    const tz = req.gym?.timezone || 'Asia/Kolkata';
    const prefix = req.gym?.membershipDefaults?.memberIdPrefix || 'GYM';

    const result = await withOptionalTransaction(async (session) => {
      const seq = await getNextSequence(`member:${gymId}`);
      const memberId = `${prefix}-${String(seq).padStart(4, '0')}`;
      const qrToken = `MYG-${crypto.randomBytes(16).toString('hex')}`;

      const [member] = await Member.create(
        [
          {
            gymId,
            branchId: req.auth!.branchId,
            memberId,
            qrToken,
            fullName: body.fullName,
            gender: body.gender,
            dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : undefined,
            mobile: body.mobile,
            email: body.email || undefined,
            address: body.address,
            city: body.city,
            emergencyContact: body.emergencyContact || {},
            heightCm: body.heightCm ?? undefined,
            weightKg: body.weightKg ?? undefined,
            assignedTrainerId: body.assignedTrainerId || undefined,
            joiningSource: body.joiningSource || 'Walk-in',
            membershipStatus: body.planId ? 'active' : 'inactive',
            medicalNotes: body.medicalNotes,
            internalNotes: body.internalNotes,
            communicationConsent: body.communicationConsent || {
              whatsapp: true,
              email: true,
              sms: true,
            },
            registrationDate: new Date(),
            createdBy: req.auth!.userId,
          },
        ],
        session ? { session } : undefined
      );

      // Record initial body progress if height & weight provided
      if (body.heightCm && body.weightKg) {
        const bmi = calculateBMI(body.heightCm, body.weightKg) || 0;
        await BodyProgress.create(
          [
            {
              gymId,
              memberId: member._id,
              recordedBy: req.auth!.userId,
              measurementDate: new Date(),
              heightCm: body.heightCm,
              weightKg: body.weightKg,
              bmi,
              notes: 'Initial registration measurement',
            },
          ],
          session ? { session } : undefined
        );
      }

      let membership = null;
      let payment = null;

      if (body.planId) {
        const plan = await MembershipPlan.findOne({
          _id: body.planId,
          gymId,
          isArchived: false,
        });
        if (!plan) {
          throw new AppError('Selected membership plan not found', 404, 'PLAN_NOT_FOUND');
        }

        const totalPrice = plan.price + (plan.joiningFee || 0);
        const discount = Math.min(totalPrice, body.discount || 0);
        const finalPrice = Math.max(0, totalPrice - discount);
        const paidNow = Math.min(finalPrice, body.amountPaid || 0);
        const outstandingBalance = Math.max(0, finalPrice - paidNow);

        const paymentStatus =
          outstandingBalance === 0 && finalPrice >= 0
            ? 'paid'
            : paidNow > 0
              ? 'partially_paid'
              : 'pending';

        const start = body.startDate ? dayjs(body.startDate).tz(tz).startOf('day') : dayjs().tz(tz).startOf('day');
        const end = start.add(plan.durationDays, 'day').endOf('day');

        const [createdMembership] = await Membership.create(
          [
            {
              gymId,
              branchId: req.auth!.branchId,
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
              paymentStatus,
              createdBy: req.auth!.userId,
            },
          ],
          session ? { session } : undefined
        );

        membership = createdMembership;
        member.currentMembershipId = createdMembership._id as never;
        member.membershipStatus = 'active';
        await member.save(session ? { session } : undefined);

        // Only record a financial Payment transaction when paidNow > 0
        if (paidNow > 0) {
          const paySeq = await getNextSequence('platform:payment');
          const paymentId = `PAY-${dayjs().format('YYYYMMDD')}-${String(paySeq).padStart(5, '0')}`;
          const [createdPayment] = await Payment.create(
            [
              {
                gymId,
                branchId: req.auth!.branchId,
                paymentId,
                memberId: member._id,
                membershipId: createdMembership._id,
                type: 'payment',
                amount: paidNow,
                paymentMethod: body.paymentMethod,
                paymentDate: new Date(),
                transactionReference: body.transactionReference,
                status: outstandingBalance === 0 ? 'paid' : 'partially_paid',
                notes: `Initial payment for ${plan.name}`,
                recordedBy: req.auth!.userId,
              },
            ],
            session ? { session } : undefined
          );
          payment = createdPayment;
        }
      }

      if (req.gym?.notificationPreferences?.newMemberEnabled !== false) {
        await Notification.create(
          [
            {
              gymId,
              type: 'member_registered',
              title: `New Member Joined: ${member.fullName}`,
              description: `${member.fullName} (${member.memberId}) has been registered.`,
              relatedMemberId: member._id,
              actionLink: `/members/${member._id}`,
            },
          ],
          session ? { session } : undefined
        );
      }

      return { member, membership, payment };
    });

    await recordRequestAudit(req, {
      action: 'member.create',
      module: 'members',
      entityType: 'Member',
      entityId: result.member._id.toString(),
      description: `Registered member ${result.member.fullName} (${result.member.memberId})`,
    });

    return sendSuccess(
      res,
      {
        member: enrichMember(result.member.toObject(), tz),
        membership: result.membership,
        payment: result.payment,
      },
      'Member registered successfully',
      201
    );
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.MEMBERS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const tz = req.gym?.timezone || 'Asia/Kolkata';

    const member = await Member.findOne({ _id: req.params.id, gymId })
      .populate('assignedTrainerId', 'name phone specializations')
      .populate('currentMembershipId')
      .lean();

    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    const canViewFinances = req.auth!.isOwner || req.auth!.permissions.includes(PERMISSIONS.PAYMENTS_VIEW);

    const [memberships, payments, attendance, bodyProgress, workoutPlans, activityHistory, qrDataUrl] =
      await Promise.all([
        Membership.find({ gymId, memberId: member._id }).sort({ createdAt: -1 }).lean(),
        canViewFinances
          ? Payment.find({ gymId, memberId: member._id }).sort({ paymentDate: -1 }).lean()
          : Promise.resolve([]),
        Attendance.find({ gymId, memberId: member._id })
          .sort({ checkInTime: -1 })
          .limit(50)
          .lean(),
        BodyProgress.find({ gymId, memberId: member._id })
          .sort({ measurementDate: -1 })
          .lean(),
        WorkoutPlan.find({ gymId, memberId: member._id })
          .populate('trainerId', 'name')
          .sort({ createdAt: -1 })
          .lean(),
        AuditLog.find({ gymId, entityId: member._id.toString() })
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        QRCode.toDataURL(
          JSON.stringify({
            gymId,
            memberId: member.memberId,
            token: member.qrToken,
          }),
          { width: 240, margin: 1 }
        ),
      ]);

    return sendSuccess(res, {
      member: enrichMember(member, tz),
      memberships,
      payments,
      attendance,
      bodyProgress,
      workoutPlans,
      activityHistory,
      qrDataUrl,
    });
  })
);

const updateMemberSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  dateOfBirth: z.string().optional().nullable(),
  mobile: z.string().min(7).max(20).optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().max(250).optional(),
  city: z.string().max(80).optional(),
  emergencyContact: z
    .object({
      name: z.string().optional(),
      phone: z.string().optional(),
      relationship: z.string().optional(),
    })
    .optional(),
  heightCm: z.coerce.number().min(30).max(300).optional().nullable(),
  weightKg: z.coerce.number().min(10).max(500).optional().nullable(),
  assignedTrainerId: z.string().optional().nullable(),
  joiningSource: z.string().max(60).optional(),
  membershipStatus: z.enum(['active', 'inactive', 'expired', 'suspended', 'frozen']).optional(),
  medicalNotes: z.string().max(1000).optional(),
  internalNotes: z.string().max(1000).optional(),
  communicationConsent: z
    .object({
      whatsapp: z.boolean(),
      email: z.boolean(),
      sms: z.boolean(),
    })
    .optional(),
});

router.put(
  '/:id',
  requirePermission(PERMISSIONS.MEMBERS_EDIT),
  validate(updateMemberSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof updateMemberSchema>;
    const member = await Member.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    if (body.fullName !== undefined) member.fullName = body.fullName;
    if (body.gender !== undefined) member.gender = body.gender;
    if (body.dateOfBirth !== undefined) {
      member.dateOfBirth = body.dateOfBirth ? new Date(body.dateOfBirth) : undefined;
    }
    if (body.mobile !== undefined) member.mobile = body.mobile;
    if (body.email !== undefined) member.email = body.email || undefined;
    if (body.address !== undefined) member.address = body.address;
    if (body.city !== undefined) member.city = body.city;
    if (body.emergencyContact !== undefined) member.emergencyContact = body.emergencyContact;
    if (body.heightCm !== undefined) member.heightCm = body.heightCm ?? undefined;
    if (body.weightKg !== undefined) member.weightKg = body.weightKg ?? undefined;
    if (body.assignedTrainerId !== undefined) {
      member.assignedTrainerId = (body.assignedTrainerId || undefined) as never;
    }
    if (body.joiningSource !== undefined) member.joiningSource = body.joiningSource;
    if (body.membershipStatus !== undefined) member.membershipStatus = body.membershipStatus;
    if (body.medicalNotes !== undefined) member.medicalNotes = body.medicalNotes;
    if (body.internalNotes !== undefined) member.internalNotes = body.internalNotes;
    if (body.communicationConsent !== undefined) {
      member.communicationConsent = body.communicationConsent;
    }

    await member.save();

    await recordRequestAudit(req, {
      action: 'member.update',
      module: 'members',
      entityType: 'Member',
      entityId: member._id.toString(),
      description: `Updated member ${member.fullName} (${member.memberId})`,
    });

    return sendSuccess(
      res,
      enrichMember(member.toObject(), req.gym?.timezone || 'Asia/Kolkata'),
      'Member updated successfully'
    );
  })
);

router.post(
  '/:id/photo',
  requirePermission(PERMISSIONS.MEMBERS_EDIT),
  upload.single('photo'),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError('Photo file is required', 400, 'FILE_REQUIRED');
    }
    const photoUrl = `/api/files/${req.auth!.gymId}/${req.file.filename}`;
    const member = await Member.findOneAndUpdate(
      { _id: req.params.id, gymId: req.auth!.gymId },
      { photoUrl },
      { new: true }
    );
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }
    return sendSuccess(res, { member, photoUrl }, 'Member photo updated');
  })
);

router.post(
  '/:id/archive',
  requirePermission(PERMISSIONS.MEMBERS_ARCHIVE),
  asyncHandler(async (req: Request, res: Response) => {
    const member = await Member.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    member.isArchived = true;
    member.membershipStatus = 'archived';
    member.archivedAt = new Date();
    member.archivedBy = req.auth!.userId as never;
    await member.save();

    await recordRequestAudit(req, {
      action: 'member.archive',
      module: 'members',
      entityType: 'Member',
      entityId: member._id.toString(),
      description: `Archived member ${member.fullName} (${member.memberId}). Financial and attendance history preserved.`,
    });

    return sendSuccess(res, member, 'Member archived (history preserved)');
  })
);

router.post(
  '/:id/restore',
  requirePermission(PERMISSIONS.MEMBERS_ARCHIVE),
  asyncHandler(async (req: Request, res: Response) => {
    const member = await Member.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    let restoredStatus: 'active' | 'inactive' | 'expired' | 'frozen' = 'inactive';
    if (member.currentMembershipId) {
      const ms = await Membership.findOne({
        _id: member.currentMembershipId,
        gymId: req.auth!.gymId,
      });
      if (ms && (ms.status === 'active' || ms.status === 'expired' || ms.status === 'frozen')) {
        restoredStatus = ms.status;
      }
    }

    member.isArchived = false;
    member.membershipStatus = restoredStatus;
    member.archivedAt = undefined;
    member.archivedBy = undefined;
    await member.save();

    await recordRequestAudit(req, {
      action: 'member.restore',
      module: 'members',
      entityType: 'Member',
      entityId: member._id.toString(),
      description: `Restored archived member ${member.fullName} (${member.memberId})`,
    });

    return sendSuccess(res, member, 'Member restored successfully');
  })
);

router.get(
  '/:id/pdf',
  requirePermission(PERMISSIONS.MEMBERS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const member = await Member.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    const membership = member.currentMembershipId
      ? await Membership.findOne({ _id: member.currentMembershipId, gymId: req.auth!.gymId })
      : null;

    const pdf = await generateMemberProfilePdf({
      gym: req.gym!,
      member,
      membership,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="member-${member.memberId}.pdf"`
    );
    return res.send(pdf);
  })
);

export default router;
