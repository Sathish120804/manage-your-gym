import mongoose from 'mongoose';
import { Gym, IGym } from '../models/Gym';
import { GymSubscription, IGymSubscription } from '../models/GymSubscription';
import { Subscription } from '../models/Subscription';
import { SubscriptionPlan } from '../models/SubscriptionPlan';
import { dayjs } from '../utils/calculations';

export const TRIAL_DURATION_DAYS = 14;

export interface EffectiveSubscriptionState {
  hasActiveSubscription: boolean;
  isPaidActive: boolean;
  isTrial: boolean;
  isExpired: boolean;
  status: 'trial' | 'active' | 'expired' | 'pending' | 'cancelled' | 'suspended';
  trialStartDate?: Date;
  trialEndDate?: Date;
  hasUsedTrial: boolean;
  daysRemaining: number;
  expiringSoon: boolean;
  activeSubscription: IGymSubscription | Record<string, unknown> | null;
}

export async function initializeFreeTrialForGym(
  gym: IGym,
  activatedByUserId?: mongoose.Types.ObjectId
): Promise<IGymSubscription> {
  if (gym.hasUsedTrial) {
    throw new Error('TRIAL_ALREADY_USED');
  }

  const trialStartDate = new Date();
  const trialEndDate = dayjs(trialStartDate).add(TRIAL_DURATION_DAYS, 'day').toDate();

  // Ensure a reference planId exists (use monthly plan or fallback ObjectId)
  const refPlan = await SubscriptionPlan.findOne({ slug: 'monthly' }).lean();
  const refPlanId = refPlan?._id || new mongoose.Types.ObjectId();

  const trialSub = await GymSubscription.create({
    gymId: gym._id,
    planId: refPlanId,
    planSnapshot: {
      name: '14-Day Free Trial',
      slug: 'trial',
      price: 0,
      durationInMonths: 0,
    },
    amount: 0,
    taxAmount: 0,
    totalAmount: 0,
    startDate: trialStartDate,
    endDate: trialEndDate,
    trialStartDate,
    trialEndDate,
    trialStatus: 'trial',
    status: 'trial',
    paymentStatus: 'pending',
    paymentMode: 'system',
    activatedBy: activatedByUserId,
  });

  gym.hasUsedTrial = true;
  gym.trialStartDate = trialStartDate;
  gym.trialEndDate = trialEndDate;
  gym.trialStatus = 'trial';
  await gym.save();

  await Subscription.updateOne(
    { gymId: gym._id },
    {
      $set: {
        status: 'trialing',
        planTier: 'trial',
        currentPeriodStart: trialStartDate,
        currentPeriodEnd: trialEndDate,
      },
    }
  );

  return trialSub;
}

export async function getEffectiveSubscriptionState(
  gymId: string | mongoose.Types.ObjectId
): Promise<EffectiveSubscriptionState> {
  const now = new Date();

  // Expire any past-due paid active or trial records on the backend
  await Promise.all([
    GymSubscription.updateMany(
      { gymId, status: 'active', endDate: { $lt: now } },
      { $set: { status: 'expired' } }
    ),
    GymSubscription.updateMany(
      { gymId, status: 'trial', trialEndDate: { $lt: now } },
      { $set: { status: 'expired', trialStatus: 'expired' } }
    ),
  ]);

  const [gym, activePaid, activeTrial, latestSub] = await Promise.all([
    Gym.findById(gymId).lean(),
    GymSubscription.findOne({
      gymId,
      status: 'active',
      endDate: { $gte: now },
    })
      .sort({ endDate: -1 })
      .lean(),
    GymSubscription.findOne({
      gymId,
      status: 'trial',
      trialEndDate: { $gte: now },
    })
      .sort({ trialEndDate: -1 })
      .lean(),
    GymSubscription.findOne({ gymId }).sort({ createdAt: -1 }).lean(),
  ]);

  // If trial expired and no paid subscription, sync gym.trialStatus
  if (!activePaid && !activeTrial && gym && gym.trialStatus === 'trial') {
    await Gym.updateOne({ _id: gymId }, { $set: { trialStatus: 'expired' } });
  }

  if (activePaid) {
    const daysRemaining = activePaid.endDate
      ? Math.max(0, Math.ceil(dayjs(activePaid.endDate).diff(dayjs(now), 'hour') / 24))
      : 0;
    return {
      hasActiveSubscription: true,
      isPaidActive: true,
      isTrial: false,
      isExpired: false,
      status: 'active',
      trialStartDate: gym?.trialStartDate,
      trialEndDate: gym?.trialEndDate,
      hasUsedTrial: Boolean(gym?.hasUsedTrial),
      daysRemaining,
      expiringSoon: daysRemaining <= 7,
      activeSubscription: activePaid,
    };
  }

  if (activeTrial) {
    const endRef = activeTrial.trialEndDate || activeTrial.endDate;
    const daysRemaining = endRef
      ? Math.max(0, Math.ceil(dayjs(endRef).diff(dayjs(now), 'hour') / 24))
      : 0;
    return {
      hasActiveSubscription: true,
      isPaidActive: false,
      isTrial: true,
      isExpired: false,
      status: 'trial',
      trialStartDate: activeTrial.trialStartDate || gym?.trialStartDate,
      trialEndDate: endRef,
      hasUsedTrial: true,
      daysRemaining,
      expiringSoon: daysRemaining <= 3,
      activeSubscription: activeTrial,
    };
  }

  return {
    hasActiveSubscription: false,
    isPaidActive: false,
    isTrial: false,
    isExpired: latestSub?.status === 'expired' || gym?.trialStatus === 'expired',
    status: (latestSub?.status as EffectiveSubscriptionState['status']) || 'expired',
    trialStartDate: gym?.trialStartDate,
    trialEndDate: gym?.trialEndDate,
    hasUsedTrial: Boolean(gym?.hasUsedTrial),
    daysRemaining: 0,
    expiringSoon: false,
    activeSubscription: latestSub,
  };
}
