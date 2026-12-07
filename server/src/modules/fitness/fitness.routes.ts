import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { BodyProgress } from '../../models/BodyProgress';
import { Member } from '../../models/Member';
import { WorkoutPlan } from '../../models/WorkoutPlan';
import { recordRequestAudit } from '../../services/audit.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { calculateBMI } from '../../utils/calculations';
import { parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

// --- WORKOUT PLANS ---
router.get(
  '/workouts',
  requirePermission(PERMISSIONS.WORKOUTS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = { gymId: req.auth!.gymId };
    if (typeof req.query.memberId === 'string' && req.query.memberId) {
      filter.memberId = req.query.memberId;
    }
    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    const [items, total] = await Promise.all([
      WorkoutPlan.find(filter)
        .populate('memberId', 'memberId fullName mobile')
        .populate('trainerId', 'name specializations')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      WorkoutPlan.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Workout plans fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

const workoutSchema = z.object({
  memberId: z.string(),
  trainerId: z.string().optional().nullable(),
  title: z.string().min(2).max(120),
  goal: z.string().max(150).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional().nullable(),
  exercises: z
    .array(
      z.object({
        dayOfWeek: z.string().default('Day 1'),
        name: z.string().min(1),
        sets: z.coerce.number().int().min(1).max(30),
        reps: z.string().min(1),
        durationMinutes: z.coerce.number().min(0).optional(),
        restSeconds: z.coerce.number().min(0).optional(),
        notes: z.string().optional(),
      })
    )
    .min(1),
  trainerNotes: z.string().max(600).optional(),
  status: z.enum(['active', 'completed', 'archived']).default('active'),
});

router.post(
  '/workouts',
  requirePermission(PERMISSIONS.WORKOUTS_MANAGE),
  validate(workoutSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof workoutSchema>;
    const member = await Member.findOne({ _id: body.memberId, gymId: req.auth!.gymId });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    const plan = await WorkoutPlan.create({
      gymId: req.auth!.gymId,
      memberId: member._id,
      trainerId: body.trainerId || member.assignedTrainerId || undefined,
      title: body.title,
      goal: body.goal,
      startDate: body.startDate ? new Date(body.startDate) : new Date(),
      endDate: body.endDate ? new Date(body.endDate) : undefined,
      exercises: body.exercises,
      trainerNotes: body.trainerNotes,
      status: body.status,
      createdBy: req.auth!.userId,
    });

    await recordRequestAudit(req, {
      action: 'workout.create',
      module: 'fitness',
      entityType: 'WorkoutPlan',
      entityId: plan._id.toString(),
      description: `Assigned workout plan "${plan.title}" to ${member.fullName}`,
    });

    const populated = await plan.populate([
      { path: 'memberId', select: 'memberId fullName' },
      { path: 'trainerId', select: 'name' },
    ]);
    return sendSuccess(res, populated, 'Workout plan created', 201);
  })
);

router.put(
  '/workouts/:id',
  requirePermission(PERMISSIONS.WORKOUTS_MANAGE),
  validate(workoutSchema.partial()),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as Partial<z.infer<typeof workoutSchema>>;
    const plan = await WorkoutPlan.findOneAndUpdate(
      { _id: req.params.id, gymId: req.auth!.gymId },
      {
        $set: {
          ...body,
          startDate: body.startDate ? new Date(body.startDate) : undefined,
          endDate: body.endDate ? new Date(body.endDate) : undefined,
        },
      },
      { new: true }
    );
    if (!plan) throw new AppError('Workout plan not found', 404, 'WORKOUT_NOT_FOUND');
    return sendSuccess(res, plan, 'Workout plan updated');
  })
);

// --- BODY PROGRESS ---
router.get(
  '/body-progress',
  requirePermission(PERMISSIONS.BODY_PROGRESS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = { gymId: req.auth!.gymId };
    if (typeof req.query.memberId === 'string' && req.query.memberId) {
      filter.memberId = req.query.memberId;
    }

    const [items, total] = await Promise.all([
      BodyProgress.find(filter)
        .populate('memberId', 'memberId fullName heightCm weightKg')
        .populate('recordedBy', 'name roleSlug')
        .sort({ measurementDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BodyProgress.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Body progress records fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

const progressSchema = z.object({
  memberId: z.string(),
  measurementDate: z.string().optional(),
  heightCm: z.coerce.number().min(30).max(300),
  weightKg: z.coerce.number().min(10).max(500),
  bodyFatPercent: z.coerce.number().min(1).max(75).optional().nullable(),
  chestCm: z.coerce.number().min(20).max(250).optional().nullable(),
  waistCm: z.coerce.number().min(20).max(250).optional().nullable(),
  hipsCm: z.coerce.number().min(20).max(250).optional().nullable(),
  bicepsCm: z.coerce.number().min(10).max(120).optional().nullable(),
  thighsCm: z.coerce.number().min(15).max(150).optional().nullable(),
  notes: z.string().max(400).optional(),
});

router.post(
  '/body-progress',
  requirePermission(PERMISSIONS.BODY_PROGRESS_MANAGE),
  validate(progressSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof progressSchema>;
    const member = await Member.findOne({ _id: body.memberId, gymId: req.auth!.gymId });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    const bmi = calculateBMI(body.heightCm, body.weightKg) || 0;
    const entry = await BodyProgress.create({
      gymId: req.auth!.gymId,
      memberId: member._id,
      recordedBy: req.auth!.userId,
      measurementDate: body.measurementDate ? new Date(body.measurementDate) : new Date(),
      heightCm: body.heightCm,
      weightKg: body.weightKg,
      bmi,
      bodyFatPercent: body.bodyFatPercent ?? undefined,
      chestCm: body.chestCm ?? undefined,
      waistCm: body.waistCm ?? undefined,
      hipsCm: body.hipsCm ?? undefined,
      bicepsCm: body.bicepsCm ?? undefined,
      thighsCm: body.thighsCm ?? undefined,
      notes: body.notes,
    });

    // Keep member's latest physical measurements synchronized
    member.heightCm = body.heightCm;
    member.weightKg = body.weightKg;
    await member.save();

    await recordRequestAudit(req, {
      action: 'body_progress.create',
      module: 'fitness',
      entityType: 'BodyProgress',
      entityId: entry._id.toString(),
      description: `Recorded body measurement (${body.weightKg} kg, BMI ${bmi}) for ${member.fullName}`,
    });

    const populated = await entry.populate('memberId', 'memberId fullName');
    return sendSuccess(res, populated, 'Body progress recorded', 201);
  })
);

export default router;
