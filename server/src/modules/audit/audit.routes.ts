import { Request, Response, Router } from 'express';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { AuditLog } from '../../models/AuditLog';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { escapeRegex, parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.AUDIT_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip, search } = parsePagination(req);
    const filter: Record<string, unknown> = { gymId: req.auth!.gymId };

    if (typeof req.query.module === 'string' && req.query.module && req.query.module !== 'all') {
      filter.module = req.query.module;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ description: rx }, { userName: rx }, { action: rx }, { entityType: rx }];
    }

    const [items, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Audit logs fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

export default router;
