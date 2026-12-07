import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Member } from '../../models/Member';
import { Trainer } from '../../models/Trainer';
import { WorkoutPlan } from '../../models/WorkoutPlan';
import { recordRequestAudit } from '../../services/audit.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.TRAINERS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const trainers = await Trainer.find({ gymId }).sort({ isActive: -1, name: 1 }).lean();

    const [memberCounts, workoutCounts] = await Promise.all([
      Member.aggregate([
        { $match: { gymId: req.gym!._id, isArchived: false, assignedTrainerId: { $ne: null } } },
        { $group: { _id: '$assignedTrainerId', count: { $sum: 1 } } },
      ]),
      WorkoutPlan.aggregate([
        { $match: { gymId: req.gym!._id, status: 'active', trainerId: { $ne: null } } },
        { $group: { _id: '$trainerId', count: { $sum: 1 } } },
      ]),
    ]);

    const mMap = new Map(memberCounts.map((r) => [r._id.toString(), r.count]));
    const wMap = new Map(workoutCounts.map((r) => [r._id.toString(), r.count]));

    const enriched = trainers.map((t) => ({
      ...t,
      assignedMembersCount: mMap.get(t._id.toString()) || 0,
      activeWorkoutPlansCount: wMap.get(t._id.toString()) || 0,
    }));

    return sendSuccess(res, enriched);
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.TRAINERS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const trainer = await Trainer.findOne({ _id: req.params.id, gymId }).lean();
    if (!trainer) throw new AppError('Trainer not found', 404, 'TRAINER_NOT_FOUND');

    const [assignedMembers, workoutPlans] = await Promise.all([
      Member.find({ gymId, assignedTrainerId: trainer._id, isArchived: false })
        .select('memberId fullName mobile membershipStatus')
        .lean(),
      WorkoutPlan.find({ gymId, trainerId: trainer._id })
        .populate('memberId', 'memberId fullName')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return sendSuccess(res, { trainer, assignedMembers, workoutPlans });
  })
);

const trainerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(7).max(20),
  userId: z.string().optional().nullable(),
  qualifications: z.array(z.string()).default([]),
  specializations: z.array(z.string()).default([]),
  experienceYears: z.coerce.number().min(0).max(60).default(0),
  bio: z.string().max(500).optional(),
  availability: z
    .array(
      z.object({
        day: z.string(),
        startTime: z.string(),
        endTime: z.string(),
      })
    )
    .default([]),
  isActive: z.boolean().default(true),
});

router.post(
  '/',
  requirePermission(PERMISSIONS.TRAINERS_MANAGE),
  validate(trainerSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof trainerSchema>;
    const trainer = await Trainer.create({
      gymId: req.auth!.gymId,
      branchId: req.auth!.branchId,
      ...body,
      email: body.email || undefined,
      userId: body.userId || undefined,
    });

    await recordRequestAudit(req, {
      action: 'trainer.create',
      module: 'trainers',
      entityType: 'Trainer',
      entityId: trainer._id.toString(),
      description: `Added trainer ${trainer.name}`,
    });

    return sendSuccess(res, trainer, 'Trainer profile created', 201);
  })
);

router.put(
  '/:id',
  requirePermission(PERMISSIONS.TRAINERS_MANAGE),
  validate(trainerSchema.partial()),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as Partial<z.infer<typeof trainerSchema>>;
    const trainer = await Trainer.findOneAndUpdate(
      { _id: req.params.id, gymId: req.auth!.gymId },
      { $set: { ...body, email: body.email === '' ? undefined : body.email } },
      { new: true }
    );
    if (!trainer) throw new AppError('Trainer not found', 404, 'TRAINER_NOT_FOUND');

    await recordRequestAudit(req, {
      action: 'trainer.update',
      module: 'trainers',
      entityType: 'Trainer',
      entityId: trainer._id.toString(),
      description: `Updated trainer ${trainer.name}`,
    });

    return sendSuccess(res, trainer, 'Trainer profile updated');
  })
);

export default router;
