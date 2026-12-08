import crypto from 'crypto';
import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Gym } from '../../models/Gym';
import { GymSubscription } from '../../models/GymSubscription';
import { Subscription } from '../../models/Subscription';
import { SubscriptionPlan } from '../../models/SubscriptionPlan';
import { recordRequestAudit } from '../../services/audit.service';
import { ensureSubscriptionPlansSeeded } from '../../services/bootstrap.service';
import { getEffectiveSubscriptionState, initializeFreeTrialForGym } from '../../services/trial.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { dayjs } from '../../utils/calculations';

const router = Router();

function isRazorpayConfigured(): boolean {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

// Public: Fetch active SaaS subscription plans
router.get(
  '/plans',
  asyncHandler(async (_req: Request, res: Response) => {
    await ensureSubscriptionPlansSeeded();
    const plans = await SubscriptionPlan.find({ active: true }).sort({ sortOrder: 1 }).lean();
    return sendSuccess(res, {
      plans,
      currency: 'INR',
      currencySymbol: '₹',
      taxConfigured: false,
      razorpayConfigured: isRazorpayConfigured(),
    });
  })
);

// Public: Razorpay Webhook for confirmed payment events
router.post(
  '/webhook',
  asyncHandler(async (req: Request, res: Response) => {
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      throw new AppError('Razorpay webhook secret not configured', 503, 'WEBHOOK_NOT_CONFIGURED');
    }

    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string' || !signature) {
      throw new AppError('Missing Razorpay webhook signature', 400, 'MISSING_SIGNATURE');
    }

    const bodyStr = JSON.stringify(req.body);
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(bodyStr)
      .digest('hex');

    if (
      signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    ) {
      throw new AppError('Invalid Razorpay webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const event = req.body?.event as string | undefined;
    const paymentEntity = req.body?.payload?.payment?.entity as
      | { id?: string; order_id?: string }
      | undefined;

    if (
      (event === 'payment.captured' || event === 'order.paid') &&
      paymentEntity?.order_id
    ) {
      const sub = await GymSubscription.findOne({ razorpayOrderId: paymentEntity.order_id });
      if (sub && sub.status !== 'active') {
        const start = new Date();
        const end = dayjs(start).add(sub.planSnapshot.durationInMonths, 'month').toDate();
        sub.status = 'active';
        sub.paymentStatus = 'paid';
        sub.razorpayPaymentId = paymentEntity.id;
        sub.transactionId = paymentEntity.id;
        sub.startDate = start;
        sub.endDate = end;
        await sub.save();

        await Subscription.updateOne(
          { gymId: sub.gymId },
          { status: 'active', currentPeriodStart: start, currentPeriodEnd: end }
        );
      }
    }

    return sendSuccess(res, { received: true }, 'Webhook processed');
  })
);

// Authenticated routes below
router.use(authenticate);

// Get current gym's subscription & 14-day trial status and history (System A - isolated per gym)
router.get(
  '/current',
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = req.auth!.gymId;
    const [state, history] = await Promise.all([
      getEffectiveSubscriptionState(gymId),
      GymSubscription.find({ gymId }).sort({ createdAt: -1 }).limit(20).lean(),
    ]);

    return sendSuccess(res, {
      ...state,
      razorpayConfigured: isRazorpayConfigured(),
      mockModeAvailable: !isRazorpayConfigured() && env.NODE_ENV !== 'production',
      history,
    });
  })
);

// Prevent repeated free trials for the same gym
router.post(
  '/start-trial',
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.auth!.isOwner) {
      throw new AppError('Only the gym owner can initialize a free trial', 403, 'FORBIDDEN');
    }
    const gym = await Gym.findById(req.auth!.gymId);
    if (!gym) throw new AppError('Gym not found', 404, 'GYM_NOT_FOUND');

    if (gym.hasUsedTrial) {
      throw new AppError(
        'This gym has already used its 14-day free trial. Please choose a subscription plan.',
        409,
        'TRIAL_ALREADY_USED'
      );
    }

    const trialSub = await initializeFreeTrialForGym(gym, req.auth!.userId as never);
    return sendSuccess(res, trialSub, '14-day free trial activated', 201);
  })
);

const createOrderSchema = z.object({
  planId: z.string(),
});

router.post(
  '/create-order',
  validate(createOrderSchema),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.auth!.isOwner && req.auth!.roleSlug !== 'manager') {
      throw new AppError('Only the gym owner or manager can manage subscriptions', 403, 'FORBIDDEN');
    }

    const { planId } = req.body as z.infer<typeof createOrderSchema>;
    const plan = await SubscriptionPlan.findOne({ _id: planId, active: true });
    if (!plan) {
      throw new AppError('Subscription plan not found', 404, 'PLAN_NOT_FOUND');
    }

    const razorpayReady = isRazorpayConfigured();
    if (!razorpayReady && env.NODE_ENV === 'production') {
      throw new AppError(
        'Online payment gateway (Razorpay) is not configured on the server.',
        503,
        'PAYMENT_GATEWAY_UNCONFIGURED'
      );
    }

    const gymId = req.auth!.gymId;
    const amount = plan.price;
    const taxAmount = 0;
    const totalAmount = amount + taxAmount;

    if (razorpayReady) {
      const authHeader = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString(
        'base64'
      );
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(totalAmount * 100),
          currency: 'INR',
          receipt: `sub_${gymId.slice(-6)}_${Date.now()}`,
          notes: {
            gymId,
            planSlug: plan.slug,
          },
        }),
      });

      if (!rzpRes.ok) {
        const errBody = await rzpRes.text();
        throw new AppError(`Razorpay order creation failed: ${errBody}`, 502, 'RAZORPAY_ORDER_FAILED');
      }

      const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };

      const sub = await GymSubscription.create({
        gymId,
        planId: plan._id,
        planSnapshot: {
          name: plan.name,
          slug: plan.slug,
          price: plan.price,
          durationInMonths: plan.durationInMonths,
        },
        amount,
        taxAmount,
        totalAmount,
        status: 'pending',
        paymentStatus: 'pending',
        paymentMode: 'razorpay',
        razorpayOrderId: order.id,
        activatedBy: req.auth!.userId,
      });

      return sendSuccess(
        res,
        {
          mode: 'razorpay',
          subscriptionId: sub._id,
          orderId: order.id,
          amountPaise: order.amount,
          currency: order.currency,
          keyId: env.RAZORPAY_KEY_ID,
          plan,
        },
        'Razorpay subscription order created',
        201
      );
    }

    // Explicit Development Mock Mode when Razorpay credentials are not configured
    const mockOrderId = `mock_order_${crypto.randomBytes(8).toString('hex')}`;
    const sub = await GymSubscription.create({
      gymId,
      planId: plan._id,
      planSnapshot: {
        name: plan.name,
        slug: plan.slug,
        price: plan.price,
        durationInMonths: plan.durationInMonths,
      },
      amount,
      taxAmount,
      totalAmount,
      status: 'pending',
      paymentStatus: 'pending',
      paymentMode: 'mock_dev',
      razorpayOrderId: mockOrderId,
      activatedBy: req.auth!.userId,
    });

    return sendSuccess(
      res,
      {
        mode: 'mock_dev',
        subscriptionId: sub._id,
        orderId: mockOrderId,
        amountPaise: Math.round(totalAmount * 100),
        currency: 'INR',
        plan,
        message:
          'Razorpay credentials are not configured. Running in local development mock payment mode.',
      },
      'Development mock subscription order created',
      201
    );
  })
);

const verifySchema = z.object({
  subscriptionId: z.string(),
  razorpayOrderId: z.string().optional(),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
  mockConfirm: z.boolean().optional(),
});

router.post(
  '/verify',
  validate(verifySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof verifySchema>;
    const gymId = req.auth!.gymId;

    const sub = await GymSubscription.findOne({ _id: body.subscriptionId, gymId });
    if (!sub) {
      throw new AppError('Subscription order not found', 404, 'SUBSCRIPTION_NOT_FOUND');
    }

    if (sub.status === 'active' && sub.paymentStatus === 'paid') {
      return sendSuccess(res, sub, 'Subscription already active');
    }

    if (sub.paymentMode === 'razorpay') {
      if (!isRazorpayConfigured()) {
        throw new AppError('Razorpay credentials missing', 503, 'PAYMENT_GATEWAY_UNCONFIGURED');
      }
      if (!body.razorpayOrderId || !body.razorpayPaymentId || !body.razorpaySignature) {
        throw new AppError('Missing Razorpay verification fields', 400, 'MISSING_VERIFICATION');
      }
      if (body.razorpayOrderId !== sub.razorpayOrderId) {
        throw new AppError('Order ID mismatch', 400, 'ORDER_MISMATCH');
      }

      const expectedSig = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${body.razorpayOrderId}|${body.razorpayPaymentId}`)
        .digest('hex');

      if (
        body.razorpaySignature.length !== expectedSig.length ||
        !crypto.timingSafeEqual(
          Buffer.from(body.razorpaySignature),
          Buffer.from(expectedSig)
        )
      ) {
        sub.status = 'cancelled';
        sub.paymentStatus = 'failed';
        await sub.save();
        throw new AppError('Payment signature verification failed', 400, 'INVALID_SIGNATURE');
      }

      sub.razorpayPaymentId = body.razorpayPaymentId;
      sub.razorpaySignature = body.razorpaySignature;
      sub.transactionId = body.razorpayPaymentId;
    } else {
      // Explicit mock_dev verification (never allowed in production)
      if (env.NODE_ENV === 'production') {
        throw new AppError('Mock payments are disabled in production', 403, 'FORBIDDEN');
      }
      if (!body.mockConfirm) {
        throw new AppError('Mock payment confirmation flag required', 400, 'MOCK_NOT_CONFIRMED');
      }
      sub.transactionId = `MOCK-TXN-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    }

    // Extend from current active subscription endDate if renewing early, otherwise from now
    const existingActive = await GymSubscription.findOne({
      gymId,
      status: 'active',
      endDate: { $gt: new Date() },
      _id: { $ne: sub._id },
    }).sort({ endDate: -1 });

    const startDate = existingActive?.endDate ? new Date(existingActive.endDate) : new Date();
    const endDate = dayjs(startDate).add(sub.planSnapshot.durationInMonths, 'month').toDate();

    sub.startDate = startDate;
    sub.endDate = endDate;
    sub.status = 'active';
    sub.paymentStatus = 'paid';
    await sub.save();

    // Convert any active trial so trial banners never show to paid customers
    await Promise.all([
      Gym.updateOne({ _id: gymId }, { $set: { trialStatus: 'converted', hasUsedTrial: true } }),
      GymSubscription.updateMany(
        { gymId, status: 'trial' },
        { $set: { status: 'cancelled', trialStatus: 'converted' } }
      ),
      Subscription.updateOne(
        { gymId },
        {
          $set: {
            status: 'active',
            planTier: sub.planSnapshot.slug === 'yearly' ? 'enterprise' : 'growth',
            currentPeriodStart: startDate,
            currentPeriodEnd: endDate,
          },
        }
      ),
    ]);

    await recordRequestAudit(req, {
      action: 'subscription.activate',
      module: 'subscription',
      entityType: 'GymSubscription',
      entityId: sub._id.toString(),
      description: `Activated ${sub.planSnapshot.name} subscription (${sub.paymentMode}) until ${dayjs(endDate).format('YYYY-MM-DD')}`,
    });

    return sendSuccess(res, sub, 'Subscription activated successfully');
  })
);

export default router;
