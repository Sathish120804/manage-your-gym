import { Request, Response, Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Attendance } from '../../models/Attendance';
import { Member } from '../../models/Member';
import { Membership } from '../../models/Membership';
import { recordRequestAudit } from '../../services/audit.service';
import { getBiometricIntegrationStatus } from '../../services/biometric.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { dayjs, getTodayBounds } from '../../utils/calculations';
import { escapeRegex, parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

router.get(
  '/summary',
  requirePermission(PERMISSIONS.ATTENDANCE_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = new mongoose.Types.ObjectId(req.auth!.gymId);
    const tz = req.gym?.timezone || 'Asia/Kolkata';
    const { dateStr } = getTodayBounds(tz);

    const [currentlyInsideList, todayRecords, peakHoursAgg] = await Promise.all([
      Attendance.find({ gymId, status: 'checked_in' })
        .populate('memberId', 'memberId fullName mobile photoUrl membershipStatus')
        .sort({ checkInTime: -1 })
        .lean(),
      Attendance.find({ gymId, entryDate: dateStr }).lean(),
      Attendance.aggregate([
        { $match: { gymId } },
        {
          $project: {
            hour: { $hour: { date: '$checkInTime', timezone: tz } },
          },
        },
        { $group: { _id: '$hour', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const totalVisitsToday = todayRecords.length;
    const totalCheckInsToday = todayRecords.length;
    const totalCheckOutsToday = todayRecords.filter((r) => r.status === 'checked_out').length;
    const durations = todayRecords
      .map((r) => r.durationMinutes)
      .filter((d): d is number => typeof d === 'number' && d >= 0);
    const averageDurationMinutes =
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : 0;

    const peakHours = peakHoursAgg.map((h) => ({
      hour: `${String(h._id).padStart(2, '0')}:00`,
      count: h.count,
    }));

    return sendSuccess(res, {
      currentlyInsideCount: currentlyInsideList.length,
      currentlyInside: currentlyInsideList,
      totalVisitsToday,
      totalCheckInsToday,
      totalCheckOutsToday,
      averageDurationMinutes,
      peakHours,
      biometric: getBiometricIntegrationStatus(req.gym!),
    });
  })
);

router.get(
  '/',
  requirePermission(PERMISSIONS.ATTENDANCE_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip, search } = parsePagination(req);
    const gymId = req.auth!.gymId;
    const filter: Record<string, unknown> = { gymId };

    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (typeof req.query.entryDate === 'string' && req.query.entryDate) {
      filter.entryDate = req.query.entryDate;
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
      filter.memberId = { $in: matchedMembers.map((m) => m._id) };
    }

    const [items, total] = await Promise.all([
      Attendance.find(filter)
        .populate('memberId', 'memberId fullName mobile membershipStatus')
        .populate('recordedBy', 'name roleSlug')
        .sort({ checkInTime: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Attendance.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Attendance records fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

// Quick member lookup for reception desk
router.get(
  '/lookup',
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  asyncHandler(async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) return sendSuccess(res, []);

    const rx = new RegExp(escapeRegex(q), 'i');
    const members = await Member.find({
      gymId: req.auth!.gymId,
      isArchived: false,
      $or: [{ memberId: rx }, { fullName: rx }, { mobile: rx }],
    })
      .select('memberId fullName mobile membershipStatus photoUrl currentMembershipId')
      .populate('currentMembershipId', 'planSnapshot endDate status outstandingBalance')
      .limit(10)
      .lean();

    const memberIds = members.map((m) => m._id);
    const activeSessions = await Attendance.find({
      gymId: req.auth!.gymId,
      memberId: { $in: memberIds },
      status: 'checked_in',
    })
      .select('memberId checkInTime')
      .lean();

    const sessionMap = new Map(activeSessions.map((s) => [s.memberId.toString(), s]));

    const enriched = members.map((m) => ({
      ...m,
      activeSession: sessionMap.get(m._id.toString()) || null,
    }));

    return sendSuccess(res, enriched);
  })
);

const checkInSchema = z.object({
  memberId: z.string().optional(),
  qrPayload: z.string().optional(),
  method: z
    .enum(['qr', 'search_id', 'search_name', 'search_mobile', 'manual', 'biometric'])
    .default('manual'),
  notes: z.string().max(300).optional(),
});

router.post(
  '/check-in',
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  validate(checkInSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof checkInSchema>;
    const gymId = req.auth!.gymId;
    const tz = req.gym?.timezone || 'Asia/Kolkata';

    if (body.method === 'biometric') {
      const bio = getBiometricIntegrationStatus(req.gym!);
      if (!bio.configured) {
        throw new AppError(bio.message, 400, 'BIOMETRIC_NOT_CONFIGURED');
      }
    }

    let member = null;
    if (body.qrPayload) {
      let token = body.qrPayload.trim();
      let payloadGymId: string | undefined;
      try {
        const parsed = JSON.parse(token) as { gymId?: string; token?: string };
        if (parsed.token) token = parsed.token;
        if (parsed.gymId) payloadGymId = parsed.gymId;
      } catch {
        // Raw qrToken string is also supported
      }
      if (payloadGymId && payloadGymId !== gymId) {
        throw new AppError('QR code belongs to a different gym', 403, 'CROSS_TENANT_QR');
      }
      member = await Member.findOne({ gymId, qrToken: token, isArchived: false });
      if (!member) {
        throw new AppError('Invalid or unrecognized member QR code', 404, 'INVALID_QR');
      }
    } else if (body.memberId) {
      if (mongoose.isValidObjectId(body.memberId)) {
        member = await Member.findOne({ _id: body.memberId, gymId, isArchived: false });
      } else {
        member = await Member.findOne({
          gymId,
          memberId: body.memberId.toUpperCase(),
          isArchived: false,
        });
      }
    }

    if (!member) {
      throw new AppError('Member not found for check-in', 404, 'MEMBER_NOT_FOUND');
    }

    // Validate membership status
    const requireActive = req.gym?.qrSettings?.requireActiveMembership !== false;
    if (requireActive && member.membershipStatus !== 'active') {
      throw new AppError(
        `Check-in blocked: member status is "${member.membershipStatus}". Please renew or resume membership.`,
        403,
        'MEMBERSHIP_NOT_ACTIVE'
      );
    }

    if (member.currentMembershipId) {
      const ms = await Membership.findOne({ _id: member.currentMembershipId, gymId });
      if (ms && ms.status === 'active' && ms.endDate < dayjs().tz(tz).startOf('day').toDate()) {
        ms.status = 'expired';
        await ms.save();
        member.membershipStatus = 'expired';
        await member.save();
        if (requireActive) {
          throw new AppError('Check-in blocked: membership has expired.', 403, 'MEMBERSHIP_EXPIRED');
        }
      }
    }

    // Prevent duplicate check-ins
    const openSession = await Attendance.findOne({
      gymId,
      memberId: member._id,
      status: 'checked_in',
    });
    if (openSession) {
      throw new AppError(
        `${member.fullName} is already checked in since ${dayjs(openSession.checkInTime).tz(tz).format('hh:mm A')}`,
        409,
        'ALREADY_CHECKED_IN'
      );
    }

    const { dateStr } = getTodayBounds(tz);
    const attendance = await Attendance.create({
      gymId,
      branchId: member.branchId || req.auth!.branchId,
      memberId: member._id,
      membershipId: member.currentMembershipId,
      entryDate: dateStr,
      checkInTime: new Date(),
      status: 'checked_in',
      method: body.qrPayload ? 'qr' : body.method,
      recordedBy: req.auth!.userId,
      notes: body.notes,
    });

    await recordRequestAudit(req, {
      action: 'attendance.check_in',
      module: 'attendance',
      entityType: 'Attendance',
      entityId: attendance._id.toString(),
      description: `Checked in ${member.fullName} (${member.memberId}) via ${attendance.method}`,
    });

    const populated = await attendance.populate('memberId', 'memberId fullName mobile membershipStatus');
    return sendSuccess(res, populated, `${member.fullName} checked in successfully`, 201);
  })
);

const checkOutSchema = z.object({
  attendanceId: z.string().optional(),
  memberId: z.string().optional(),
  qrPayload: z.string().optional(),
});

router.post(
  '/check-out',
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  validate(checkOutSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof checkOutSchema>;
    const gymId = req.auth!.gymId;

    let session = null;
    if (body.attendanceId) {
      session = await Attendance.findOne({
        _id: body.attendanceId,
        gymId,
        status: 'checked_in',
      });
    } else if (body.memberId) {
      session = await Attendance.findOne({
        gymId,
        memberId: body.memberId,
        status: 'checked_in',
      });
    } else if (body.qrPayload) {
      let token = body.qrPayload.trim();
      try {
        const parsed = JSON.parse(token) as { token?: string };
        if (parsed.token) token = parsed.token;
      } catch {
        // raw token
      }
      const member = await Member.findOne({ gymId, qrToken: token });
      if (member) {
        session = await Attendance.findOne({
          gymId,
          memberId: member._id,
          status: 'checked_in',
        });
      }
    }

    if (!session) {
      throw new AppError('No active check-in session found for check-out', 404, 'NO_ACTIVE_SESSION');
    }

    const checkOutTime = new Date();
    const durationMinutes = Math.max(
      1,
      Math.round((checkOutTime.getTime() - session.checkInTime.getTime()) / 60000)
    );

    session.checkOutTime = checkOutTime;
    session.durationMinutes = durationMinutes;
    session.status = 'checked_out';
    await session.save();

    const populated = await session.populate('memberId', 'memberId fullName mobile');

    await recordRequestAudit(req, {
      action: 'attendance.check_out',
      module: 'attendance',
      entityType: 'Attendance',
      entityId: session._id.toString(),
      description: `Checked out member (${durationMinutes} mins)`,
    });

    return sendSuccess(res, populated, 'Member checked out successfully');
  })
);

export default router;
