import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { MembershipPlan } from '../../models/MembershipPlan';
import { recordRequestAudit } from '../../services/audit.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.PLANS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const includeArchived = req.query.includeArchived === 'true';
    const filter: Record<string, unknown> = { gymId: req.auth!.gymId };
    if (!includeArchived) {
      filter.isArchived = false;
    }
    const plans = await MembershipPlan.find(filter).sort({ durationDays: 1, price: 1 });
    return sendSuccess(res, plans);
  })
);

const planSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30),
  category: z
    .enum(['monthly', 'quarterly', 'half_yearly', 'annual', 'personal_training', 'couple', 'custom'])
    .default('custom'),
  description: z.string().max(400).optional(),
  durationDays: z.coerce.number().int().min(1).max(3650),
  price: z.coerce.number().min(0),
  joiningFee: z.coerce.number().min(0).default(0),
  maxDiscountPercent: z.coerce.number().min(0).max(100).default(25),
  benefits: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

router.post(
  '/',
  requirePermission(PERMISSIONS.PLANS_MANAGE),
  validate(planSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof planSchema>;
    const plan = await MembershipPlan.create({
      gymId: req.auth!.gymId,
      ...body,
    });

    await recordRequestAudit(req, {
      action: 'plan.create',
      module: 'plans',
      entityType: 'MembershipPlan',
      entityId: plan._id.toString(),
      description: `Created membership plan "${plan.name}" (${plan.durationDays} days)`,
    });

    return sendSuccess(res, plan, 'Membership plan created', 201);
  })
);

router.put(
  '/:id',
  requirePermission(PERMISSIONS.PLANS_MANAGE),
  validate(planSchema.partial()),
  asyncHandler(async (req: Request, res: Response) => {
    const plan = await MembershipPlan.findOneAndUpdate(
      { _id: req.params.id, gymId: req.auth!.gymId },
      { $set: req.body },
      { new: true }
    );
    if (!plan) throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');

    await recordRequestAudit(req, {
      action: 'plan.update',
      module: 'plans',
      entityType: 'MembershipPlan',
      entityId: plan._id.toString(),
      description: `Updated membership plan "${plan.name}"`,
    });

    return sendSuccess(res, plan, 'Membership plan updated');
  })
);

router.post(
  '/:id/archive',
  requirePermission(PERMISSIONS.PLANS_MANAGE),
  asyncHandler(async (req: Request, res: Response) => {
    const plan = await MembershipPlan.findOneAndUpdate(
      { _id: req.params.id, gymId: req.auth!.gymId },
      { isArchived: true, isActive: false },
      { new: true }
    );
    if (!plan) throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');

    await recordRequestAudit(req, {
      action: 'plan.archive',
      module: 'plans',
      entityType: 'MembershipPlan',
      entityId: plan._id.toString(),
      description: `Archived membership plan "${plan.name}"`,
    });

    return sendSuccess(res, plan, 'Membership plan archived');
  })
);

export default router;
