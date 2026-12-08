import { Request, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { getNextSequence } from '../../models/Counter';
import { SaaSEnquiry } from '../../models/SaaSEnquiry';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { dayjs } from '../../utils/calculations';
import { escapeRegex, parsePagination } from '../../utils/pagination';

const router = Router();

const enquiryRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 100 : 15,
  standardHeaders: true,
  legacyHeaders: false,
});

const submitEnquirySchema = z.object({
  name: z.string().min(2).max(120),
  gymName: z.string().min(2).max(150),
  email: z.string().email(),
  phone: z.string().min(7).max(25),
  city: z.string().max(80).optional().default(''),
  gymType: z
    .enum([
      'General Fitness Gym',
      'Personal Training Studio',
      'Fitness Centre',
      'Multi-Branch Gym',
      'Other',
    ])
    .default('General Fitness Gym'),
  enquiryType: z
    .enum([
      '14-Day Free Trial',
      'Custom Dashboard',
      'Member Management Customization',
      'Attendance / Biometric Integration',
      'WhatsApp Integration',
      'Payment Integration',
      'Multi-Branch Management',
      'Custom Reports',
      'Other',
    ])
    .default('Custom Dashboard'),
  requirements: z.string().min(5).max(2000),
  preferredContactMethod: z.enum(['Phone', 'Email', 'WhatsApp']).default('WhatsApp'),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Consent is required to submit an enquiry' }),
  }),
  source: z.string().max(60).default('website'),
});

// Public: Submit customization / SaaS enquiry
router.post(
  '/',
  enquiryRateLimit,
  validate(submitEnquirySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof submitEnquirySchema>;

    // Prevent accidental duplicate submission within 10 minutes
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
    const duplicate = await SaaSEnquiry.findOne({
      email: body.email.toLowerCase(),
      enquiryType: body.enquiryType,
      requirements: body.requirements.trim(),
      createdAt: { $gte: tenMinsAgo },
    }).lean();

    if (duplicate) {
      return sendSuccess(
        res,
        duplicate,
        'Thank you for contacting Manage Your Gym! Your enquiry has already been received. Our team will get in touch with you.',
        200
      );
    }

    const seq = await getNextSequence('platform:saas_enquiry');
    const enquiryId = `ENQ-${dayjs().format('YYYYMMDD')}-${String(seq).padStart(4, '0')}`;

    const enquiry = await SaaSEnquiry.create({
      enquiryId,
      name: body.name,
      gymName: body.gymName,
      email: body.email,
      phone: body.phone,
      city: body.city,
      gymType: body.gymType,
      enquiryType: body.enquiryType,
      requirements: body.requirements,
      preferredContactMethod: body.preferredContactMethod,
      consent: body.consent,
      source: body.source,
      status: 'NEW',
    });

    return sendSuccess(
      res,
      enquiry,
      'Thank you for contacting Manage Your Gym! Your enquiry has been received. Our team will get in touch with you.',
      201
    );
  })
);

function requirePlatformAdmin(req: Request) {
  const allowed = env.PLATFORM_ADMIN_EMAILS.split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (!req.auth || !allowed.includes(req.auth.email.toLowerCase())) {
    throw new AppError(
      'Platform administrator access required for SaaS customization enquiries',
      403,
      'PLATFORM_ADMIN_REQUIRED'
    );
  }
}

// Platform Admin: List all incoming customization enquiries
router.get(
  '/',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    requirePlatformAdmin(req);
    const { page, limit, skip, search } = parsePagination(req);
    const filter: Record<string, unknown> = {};

    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { gymName: rx }, { email: rx }, { enquiryId: rx }];
    }

    const [items, total] = await Promise.all([
      SaaSEnquiry.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      SaaSEnquiry.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Platform enquiries fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

const updateEnquirySchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'IN_DISCUSSION', 'QUOTED', 'CLOSED']).optional(),
  adminNotes: z.string().max(1000).optional(),
});

// Platform Admin: Update enquiry status / notes
router.patch(
  '/:id',
  authenticate,
  validate(updateEnquirySchema),
  asyncHandler(async (req: Request, res: Response) => {
    requirePlatformAdmin(req);
    const body = req.body as z.infer<typeof updateEnquirySchema>;
    const updated = await SaaSEnquiry.findByIdAndUpdate(
      req.params.id,
      { $set: body },
      { new: true }
    );
    if (!updated) throw new AppError('Enquiry not found', 404, 'ENQUIRY_NOT_FOUND');
    return sendSuccess(res, updated, 'Enquiry status updated');
  })
);

export default router;
