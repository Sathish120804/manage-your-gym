import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Member } from '../../models/Member';
import { Notification } from '../../models/Notification';
import { runDailyAutomationForGym } from '../../services/scheduler.service';
import { dispatchWhatsAppMessage, renderTemplate } from '../../services/whatsapp.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { dayjs } from '../../utils/calculations';
import { parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.NOTIFICATIONS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = parsePagination(req);
    const gymId = req.auth!.gymId;
    const filter: Record<string, unknown> = { gymId };

    if (typeof req.query.type === 'string' && req.query.type && req.query.type !== 'all') {
      filter.type = req.query.type;
    }
    if (req.query.unreadOnly === 'true') {
      filter.isRead = false;
    }

    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('relatedMemberId', 'memberId fullName mobile communicationConsent')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ gymId, isRead: false }),
    ]);

    return sendSuccess(res, items, 'Notifications fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      unreadCount,
    });
  })
);

router.get(
  '/birthdays',
  requirePermission(PERMISSIONS.NOTIFICATIONS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gym = req.gym!;
    const tz = gym.timezone || 'Asia/Kolkata';
    const now = dayjs().tz(tz);

    const members = await Member.find({
      gymId: gym._id,
      isArchived: false,
      dateOfBirth: { $exists: true, $ne: null },
    })
      .select('memberId fullName mobile email dateOfBirth communicationConsent membershipStatus')
      .lean();

    const todayBirthdays: Array<Record<string, unknown>> = [];
    const upcomingBirthdays: Array<Record<string, unknown>> = [];

    const template = gym.notificationPreferences.birthdayTemplate;

    for (const m of members) {
      if (!m.dateOfBirth) continue;
      const dob = dayjs(m.dateOfBirth).tz(tz);
      let nextBday = now.month(dob.month()).date(dob.date()).startOf('day');
      if (nextBday.isBefore(now.startOf('day'))) {
        nextBday = nextBday.add(1, 'year');
      }
      const daysUntil = nextBday.diff(now.startOf('day'), 'day');

      const message = renderTemplate(template, {
        'Member Name': m.fullName,
        'Gym Name': gym.name,
      });

      if (daysUntil === 0) {
        todayBirthdays.push({ ...m, daysUntil, wishMessage: message });
      } else if (daysUntil > 0 && daysUntil <= 14) {
        upcomingBirthdays.push({ ...m, daysUntil, wishMessage: message });
      }
    }

    upcomingBirthdays.sort(
      (a, b) => (a.daysUntil as number) - (b.daysUntil as number)
    );

    return sendSuccess(res, {
      todayBirthdays,
      upcomingBirthdays,
      template,
      whatsappConfigured: gym.notificationPreferences.whatsappProviderConfigured,
    });
  })
);

const whatsappSchema = z.object({
  memberId: z.string(),
  customMessage: z.string().min(2).max(1000).optional(),
  templateType: z.enum(['birthday', 'expiry', 'payment']).default('birthday'),
});

router.post(
  '/whatsapp-dispatch',
  requirePermission(PERMISSIONS.NOTIFICATIONS_MANAGE),
  validate(whatsappSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof whatsappSchema>;
    const gym = req.gym!;
    const member = await Member.findOne({ _id: body.memberId, gymId: gym._id });
    if (!member) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

    const defaultTemplate =
      body.templateType === 'expiry'
        ? gym.notificationPreferences.expiryTemplate
        : body.templateType === 'payment'
          ? gym.notificationPreferences.paymentReminderTemplate
          : gym.notificationPreferences.birthdayTemplate;

    const text =
      body.customMessage ||
      renderTemplate(defaultTemplate, {
        'Member Name': member.fullName,
        'Gym Name': gym.name,
      });

    const result = await dispatchWhatsAppMessage({
      gym,
      phone: member.mobile,
      text,
      hasConsent: member.communicationConsent?.whatsapp !== false,
    });

    return sendSuccess(res, result);
  })
);

router.post(
  '/:id/read',
  requirePermission(PERMISSIONS.NOTIFICATIONS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, gymId: req.auth!.gymId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );
    if (!notif) throw new AppError('Notification not found', 404, 'NOT_FOUND');
    return sendSuccess(res, notif);
  })
);

router.post(
  '/read-all',
  requirePermission(PERMISSIONS.NOTIFICATIONS_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    await Notification.updateMany(
      { gymId: req.auth!.gymId, isRead: false },
      { isRead: true, readAt: new Date() }
    );
    return sendSuccess(res, null, 'All notifications marked as read');
  })
);

router.post(
  '/run-checks',
  requirePermission(PERMISSIONS.NOTIFICATIONS_MANAGE),
  asyncHandler(async (req: Request, res: Response) => {
    const summary = await runDailyAutomationForGym(req.gym!);
    return sendSuccess(res, summary, 'Automated reminder checks completed');
  })
);

export default router;
