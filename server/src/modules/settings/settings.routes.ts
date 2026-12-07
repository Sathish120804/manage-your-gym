import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { upload } from '../../middleware/upload.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Attendance } from '../../models/Attendance';
import { Branch } from '../../models/Branch';
import { Enquiry } from '../../models/Enquiry';
import { Expense } from '../../models/Expense';
import { Gym } from '../../models/Gym';
import { Member } from '../../models/Member';
import { Membership } from '../../models/Membership';
import { MembershipPlan } from '../../models/MembershipPlan';
import { Payment } from '../../models/Payment';
import { recordRequestAudit } from '../../services/audit.service';
import { getBiometricIntegrationStatus } from '../../services/biometric.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.SETTINGS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const branches = await Branch.find({ gymId: req.auth!.gymId }).sort({ isDefault: -1, name: 1 });
    const biometric = getBiometricIntegrationStatus(req.gym!);
    return sendSuccess(res, { gym: req.gym, branches, biometric });
  })
);

const updateSettingsSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  address: z.string().max(250).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  country: z.string().max(80).optional(),
  phone: z.string().max(25).optional(),
  email: z.string().email().optional(),
  currency: z.string().min(3).max(5).optional(),
  currencySymbol: z.string().min(1).max(5).optional(),
  timezone: z.string().min(2).max(60).optional(),
  businessHours: z
    .object({
      openTime: z.string(),
      closeTime: z.string(),
      workingDays: z.array(z.string()),
    })
    .optional(),
  membershipDefaults: z
    .object({
      gracePeriodDays: z.number().min(0).max(60),
      autoExpire: z.boolean(),
      expiryReminderDays: z.array(z.number().min(0).max(60)),
      memberIdPrefix: z.string().min(2).max(8),
    })
    .optional(),
  notificationPreferences: z
    .object({
      birthdayEnabled: z.boolean().optional(),
      expiryEnabled: z.boolean().optional(),
      paymentDueEnabled: z.boolean().optional(),
      newMemberEnabled: z.boolean().optional(),
      whatsappProviderConfigured: z.boolean().optional(),
      whatsappApiUrl: z.string().optional(),
      whatsappPhoneNumberId: z.string().optional(),
      birthdayTemplate: z.string().optional(),
      expiryTemplate: z.string().optional(),
      paymentReminderTemplate: z.string().optional(),
    })
    .optional(),
  receiptSettings: z
    .object({
      prefix: z.string().min(1).max(10).optional(),
      footerNote: z.string().max(300).optional(),
      gstNumber: z.string().max(30).optional(),
      showLogo: z.boolean().optional(),
    })
    .optional(),
  qrSettings: z
    .object({
      allowManualFallback: z.boolean().optional(),
      requireActiveMembership: z.boolean().optional(),
    })
    .optional(),
  biometricSettings: z
    .object({
      provider: z.enum(['none', 'zkteco_bridge', 'essl_bridge', 'webhook']),
      status: z.enum(['unconfigured', 'configured']),
      webhookEndpointNote: z.string().optional(),
    })
    .optional(),
});

router.put(
  '/',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate(updateSettingsSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof updateSettingsSchema>;
    const gym = await Gym.findById(req.auth!.gymId);
    if (!gym) throw new AppError('Gym not found', 404, 'GYM_NOT_FOUND');

    if (body.name !== undefined) gym.name = body.name;
    if (body.address !== undefined) gym.address = body.address;
    if (body.city !== undefined) gym.city = body.city;
    if (body.state !== undefined) gym.state = body.state;
    if (body.country !== undefined) gym.country = body.country;
    if (body.phone !== undefined) gym.phone = body.phone;
    if (body.email !== undefined) gym.email = body.email;
    if (body.currency !== undefined) gym.currency = body.currency;
    if (body.currencySymbol !== undefined) gym.currencySymbol = body.currencySymbol;
    if (body.timezone !== undefined) gym.timezone = body.timezone;
    if (body.businessHours) gym.businessHours = body.businessHours;
    if (body.membershipDefaults) gym.membershipDefaults = body.membershipDefaults;
    if (body.notificationPreferences) {
      gym.notificationPreferences = {
        ...gym.notificationPreferences,
        ...body.notificationPreferences,
      };
    }
    if (body.receiptSettings) {
      gym.receiptSettings = {
        ...gym.receiptSettings,
        ...body.receiptSettings,
      };
    }
    if (body.qrSettings) {
      gym.qrSettings = {
        ...gym.qrSettings,
        ...body.qrSettings,
      };
    }
    if (body.biometricSettings) {
      gym.biometricSettings = body.biometricSettings;
    }

    await gym.save();

    await recordRequestAudit(req, {
      action: 'settings.update',
      module: 'settings',
      entityType: 'Gym',
      entityId: gym._id.toString(),
      description: 'Updated gym configuration settings',
    });

    return sendSuccess(res, { gym }, 'Gym settings updated');
  })
);

router.post(
  '/logo',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  upload.single('logo'),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError('Logo image file is required', 400, 'FILE_REQUIRED');
    }
    const logoUrl = `/api/files/${req.auth!.gymId}/${req.file.filename}`;
    const gym = await Gym.findByIdAndUpdate(
      req.auth!.gymId,
      { logoUrl },
      { new: true }
    );
    return sendSuccess(res, { gym, logoUrl }, 'Gym logo uploaded');
  })
);

router.get(
  '/export-all',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const [members, plans, memberships, payments, expenses, enquiries, attendance] =
      await Promise.all([
        Member.find({ gymId }).lean(),
        MembershipPlan.find({ gymId }).lean(),
        Membership.find({ gymId }).lean(),
        Payment.find({ gymId }).lean(),
        Expense.find({ gymId, isDeleted: false }).lean(),
        Enquiry.find({ gymId }).lean(),
        Attendance.find({ gymId }).limit(5000).lean(),
      ]);

    await recordRequestAudit(req, {
      action: 'settings.data_export',
      module: 'settings',
      entityType: 'Gym',
      entityId: gymId,
      description: 'Exported full tenant data snapshot',
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="gym-export-${gymId}.json"`
    );
    return res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          gym: req.gym,
          counts: {
            members: members.length,
            plans: plans.length,
            memberships: memberships.length,
            payments: payments.length,
            expenses: expenses.length,
            enquiries: enquiries.length,
            attendance: attendance.length,
          },
          members,
          plans,
          memberships,
          payments,
          expenses,
          enquiries,
          attendance,
        },
        null,
        2
      )
    );
  })
);

// Branches endpoints
const branchSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(15),
  address: z.string().max(250).optional(),
  city: z.string().max(80).optional(),
  phone: z.string().max(25).optional(),
  isActive: z.boolean().optional(),
});

router.get(
  '/branches',
  requirePermission(PERMISSIONS.SETTINGS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const branches = await Branch.find({ gymId: req.auth!.gymId }).sort({ isDefault: -1, createdAt: 1 });
    return sendSuccess(res, branches);
  })
);

router.post(
  '/branches',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate(branchSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof branchSchema>;
    const branch = await Branch.create({
      gymId: req.auth!.gymId,
      ...body,
    });
    return sendSuccess(res, branch, 'Branch created', 201);
  })
);

export default router;
