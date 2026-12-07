import bcrypt from 'bcryptjs';
import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { ALL_PERMISSIONS, ALL_PERMISSION_KEYS, PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Role } from '../../models/Role';
import { User } from '../../models/User';
import { recordRequestAudit } from '../../services/audit.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get(
  '/permissions',
  requirePermission(PERMISSIONS.STAFF_VIEW),
  asyncHandler(async (_req: Request, res: Response) => {
    return sendSuccess(res, ALL_PERMISSIONS);
  })
);

router.get(
  '/roles',
  requirePermission(PERMISSIONS.STAFF_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const roles = await Role.find({ gymId: req.auth!.gymId }).sort({ isSystemDefault: -1, name: 1 });
    return sendSuccess(res, roles);
  })
);

const roleSchema = z.object({
  name: z.string().min(2).max(60),
  description: z.string().max(250).optional(),
  permissions: z.array(z.string()),
});

router.post(
  '/roles',
  requirePermission(PERMISSIONS.ROLES_MANAGE),
  validate(roleSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof roleSchema>;
    const validPerms = body.permissions.filter((p) => ALL_PERMISSION_KEYS.includes(p));
    const slug = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/(^_|_$)+/g, '');

    const role = await Role.create({
      gymId: req.auth!.gymId,
      name: body.name,
      slug,
      description: body.description || '',
      permissions: validPerms,
      isSystemDefault: false,
    });

    await recordRequestAudit(req, {
      action: 'role.create',
      module: 'staff',
      entityType: 'Role',
      entityId: role._id.toString(),
      description: `Created custom role "${role.name}"`,
    });

    return sendSuccess(res, role, 'Role created', 201);
  })
);

router.put(
  '/roles/:id',
  requirePermission(PERMISSIONS.ROLES_MANAGE),
  validate(roleSchema.partial()),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as Partial<z.infer<typeof roleSchema>>;
    const role = await Role.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!role) throw new AppError('Role not found', 404, 'ROLE_NOT_FOUND');
    if (role.slug === 'owner') {
      throw new AppError('Gym Owner role always retains full permissions', 400, 'IMMUTABLE_OWNER_ROLE');
    }

    if (body.name !== undefined) role.name = body.name;
    if (body.description !== undefined) role.description = body.description;
    if (body.permissions !== undefined) {
      role.permissions = body.permissions.filter((p) => ALL_PERMISSION_KEYS.includes(p));
    }
    await role.save();

    await recordRequestAudit(req, {
      action: 'role.update',
      module: 'staff',
      entityType: 'Role',
      entityId: role._id.toString(),
      description: `Updated permissions for role "${role.name}"`,
    });

    return sendSuccess(res, role, 'Role permissions updated');
  })
);

router.get(
  '/',
  requirePermission(PERMISSIONS.STAFF_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const staff = await User.find({ gymId: req.auth!.gymId })
      .populate('roleId', 'name slug permissions')
      .sort({ isOwner: -1, createdAt: -1 })
      .lean();
    return sendSuccess(res, staff);
  })
);

const createStaffSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(25).optional(),
  password: z.string().min(8).max(128),
  roleId: z.string(),
  customPermissions: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
});

router.post(
  '/',
  requirePermission(PERMISSIONS.STAFF_MANAGE),
  validate(createStaffSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createStaffSchema>;
    const gymId = req.auth!.gymId;

    const existing = await User.findOne({ email: body.email.toLowerCase() });
    if (existing) throw new AppError('Email is already registered', 409, 'EMAIL_EXISTS');

    const role = await Role.findOne({ _id: body.roleId, gymId });
    if (!role) throw new AppError('Role not found in this gym', 404, 'ROLE_NOT_FOUND');

    const passwordHash = await bcrypt.hash(body.password, 12);
    const staff = await User.create({
      gymId,
      branchId: req.auth!.branchId,
      name: body.name,
      email: body.email,
      phone: body.phone,
      passwordHash,
      roleId: role._id,
      roleSlug: role.slug,
      customPermissions: body.customPermissions
        ? body.customPermissions.filter((p) => ALL_PERMISSION_KEYS.includes(p))
        : undefined,
      isOwner: false,
      isActive: body.isActive,
    });

    await recordRequestAudit(req, {
      action: 'staff.create',
      module: 'staff',
      entityType: 'User',
      entityId: staff._id.toString(),
      description: `Created staff account ${staff.name} (${role.name})`,
    });

    return sendSuccess(res, staff, 'Staff account created', 201);
  })
);

const updateStaffSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().max(25).optional(),
  roleId: z.string().optional(),
  customPermissions: z.array(z.string()).nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

router.put(
  '/:id',
  requirePermission(PERMISSIONS.STAFF_MANAGE),
  validate(updateStaffSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof updateStaffSchema>;
    const staff = await User.findOne({ _id: req.params.id, gymId: req.auth!.gymId });
    if (!staff) throw new AppError('Staff user not found', 404, 'STAFF_NOT_FOUND');

    if (staff.isOwner && body.isActive === false) {
      throw new AppError('Cannot deactivate the gym owner account', 400, 'CANNOT_DEACTIVATE_OWNER');
    }

    if (body.name !== undefined) staff.name = body.name;
    if (body.phone !== undefined) staff.phone = body.phone;
    if (body.isActive !== undefined) staff.isActive = body.isActive;
    if (body.roleId) {
      const role = await Role.findOne({ _id: body.roleId, gymId: req.auth!.gymId });
      if (!role) throw new AppError('Role not found', 404, 'ROLE_NOT_FOUND');
      staff.roleId = role._id as never;
      staff.roleSlug = role.slug;
    }
    if (body.customPermissions === null) {
      staff.customPermissions = undefined;
    } else if (body.customPermissions !== undefined) {
      staff.customPermissions = body.customPermissions.filter((p) =>
        ALL_PERMISSION_KEYS.includes(p)
      );
    }
    if (body.password) {
      staff.passwordHash = await bcrypt.hash(body.password, 12);
    }

    await staff.save();

    await recordRequestAudit(req, {
      action: 'staff.update',
      module: 'staff',
      entityType: 'User',
      entityId: staff._id.toString(),
      description: `Updated staff account ${staff.name} (${staff.roleSlug})`,
    });

    return sendSuccess(res, staff, 'Staff account updated');
  })
);

export default router;
