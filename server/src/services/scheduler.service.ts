import cron from 'node-cron';
import { Enquiry } from '../models/Enquiry';
import { Gym, IGym } from '../models/Gym';
import { Member } from '../models/Member';
import { Membership } from '../models/Membership';
import { Notification } from '../models/Notification';
import { dayjs } from '../utils/calculations';

export interface SchedulerRunSummary {
  gymsProcessed: number;
  expiredMembershipsUpdated: number;
  notificationsCreated: number;
  errors: string[];
}

async function createNotificationSafe(payload: {
  gymId: unknown;
  type:
    | 'birthday'
    | 'expiry_upcoming'
    | 'expiry_today'
    | 'expired'
    | 'payment_pending'
    | 'followup_due';
  title: string;
  description: string;
  relatedMemberId?: unknown;
  relatedEnquiryId?: unknown;
  actionLink?: string;
  dedupeKey: string;
  metadata?: Record<string, unknown>;
}): Promise<boolean> {
  try {
    await Notification.updateOne(
      { gymId: payload.gymId, dedupeKey: payload.dedupeKey },
      { $setOnInsert: payload },
      { upsert: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function runDailyAutomationForGym(gym: IGym): Promise<{
  expiredCount: number;
  notificationsCreated: number;
}> {
  const tz = gym.timezone || 'Asia/Kolkata';
  const now = dayjs().tz(tz);
  const todayStr = now.format('YYYY-MM-DD');
  const todayStart = now.startOf('day').toDate();
  const todayEnd = now.endOf('day').toDate();

  let expiredCount = 0;
  let notificationsCreated = 0;

  // 1. Auto-expire memberships whose endDate is strictly before todayStart
  if (gym.membershipDefaults?.autoExpire !== false) {
    const expiredMemberships = await Membership.find({
      gymId: gym._id,
      status: 'active',
      endDate: { $lt: todayStart },
    });

    for (const ms of expiredMemberships) {
      ms.status = 'expired';
      await ms.save();
      expiredCount += 1;

      const member = await Member.findOne({ _id: ms.memberId, gymId: gym._id });
      if (member && member.membershipStatus === 'active') {
        member.membershipStatus = 'expired';
        await member.save();
      }

      if (gym.notificationPreferences?.expiryEnabled !== false && member) {
        const created = await createNotificationSafe({
          gymId: gym._id,
          type: 'expired',
          title: `Membership Expired: ${member.fullName}`,
          description: `${member.fullName} (${member.memberId})'s ${ms.planSnapshot.name} plan expired on ${dayjs(ms.endDate).tz(tz).format('DD MMM YYYY')}.`,
          relatedMemberId: member._id,
          actionLink: `/members/${member._id}`,
          dedupeKey: `expired:${ms._id}:${todayStr}`,
        });
        if (created) notificationsCreated += 1;
      }
    }
  }

  // 2. Upcoming expiry reminders (default 7, 3, 1, 0 days)
  if (gym.notificationPreferences?.expiryEnabled !== false) {
    const reminderDays = gym.membershipDefaults?.expiryReminderDays || [7, 3, 1, 0];
    const maxDays = Math.max(...reminderDays, 7);
    const upperBound = now.add(maxDays, 'day').endOf('day').toDate();

    const upcoming = await Membership.find({
      gymId: gym._id,
      status: 'active',
      endDate: { $gte: todayStart, $lte: upperBound },
    }).populate('memberId', 'fullName memberId mobile');

    for (const ms of upcoming) {
      const daysLeft = dayjs(ms.endDate).tz(tz).startOf('day').diff(now.startOf('day'), 'day');
      if (!reminderDays.includes(daysLeft)) continue;

      const member = ms.memberId as unknown as {
        _id: unknown;
        fullName: string;
        memberId: string;
      };
      if (!member) continue;

      const isToday = daysLeft === 0;
      const created = await createNotificationSafe({
        gymId: gym._id,
        type: isToday ? 'expiry_today' : 'expiry_upcoming',
        title: isToday
          ? `Expires Today: ${member.fullName}`
          : `Expiring in ${daysLeft} day(s): ${member.fullName}`,
        description: `${member.fullName} (${member.memberId}) — ${ms.planSnapshot.name} expires on ${dayjs(ms.endDate).tz(tz).format('DD MMM YYYY')}.`,
        relatedMemberId: member._id,
        actionLink: `/members/${member._id}`,
        dedupeKey: `expiry:${ms._id}:d${daysLeft}:${todayStr}`,
      });
      if (created) notificationsCreated += 1;
    }
  }

  // 3. Today's birthdays
  if (gym.notificationPreferences?.birthdayEnabled !== false) {
    const month = now.month() + 1;
    const day = now.date();
    const membersWithDob = await Member.find({
      gymId: gym._id,
      isArchived: false,
      dateOfBirth: { $exists: true, $ne: null },
    });

    for (const m of membersWithDob) {
      if (!m.dateOfBirth) continue;
      const dob = dayjs(m.dateOfBirth).tz(tz);
      if (dob.month() + 1 === month && dob.date() === day) {
        const created = await createNotificationSafe({
          gymId: gym._id,
          type: 'birthday',
          title: `Happy Birthday, ${m.fullName}!`,
          description: `${m.fullName} (${m.memberId}) celebrates their birthday today. Send warm wishes!`,
          relatedMemberId: m._id,
          actionLink: `/members/${m._id}`,
          dedupeKey: `birthday:${m._id}:${todayStr}`,
        });
        if (created) notificationsCreated += 1;
      }
    }
  }

  // 4. Pending dues reminder
  if (gym.notificationPreferences?.paymentDueEnabled !== false) {
    const dues = await Membership.find({
      gymId: gym._id,
      outstandingBalance: { $gt: 0 },
      status: { $in: ['active', 'expired', 'frozen'] },
    }).populate('memberId', 'fullName memberId');

    for (const ms of dues) {
      const member = ms.memberId as unknown as {
        _id: unknown;
        fullName: string;
        memberId: string;
      };
      if (!member) continue;
      const created = await createNotificationSafe({
        gymId: gym._id,
        type: 'payment_pending',
        title: `Pending Balance: ${member.fullName}`,
        description: `${member.fullName} (${member.memberId}) has ${gym.currencySymbol}${ms.outstandingBalance} pending on ${ms.planSnapshot.name}.`,
        relatedMemberId: member._id,
        actionLink: `/payments`,
        dedupeKey: `dues:${ms._id}:${now.format('YYYY-MM')}`,
      });
      if (created) notificationsCreated += 1;
    }
  }

  // 5. Enquiry follow-ups due today
  const followUps = await Enquiry.find({
    gymId: gym._id,
    status: { $in: ['new', 'contacted', 'interested', 'trial'] },
    followUpDate: { $gte: todayStart, $lte: todayEnd },
  });

  for (const eq of followUps) {
    const created = await createNotificationSafe({
      gymId: gym._id,
      type: 'followup_due',
      title: `Follow-up Due: ${eq.customerName}`,
      description: `Lead ${eq.leadId} (${eq.mobile}) is scheduled for follow-up today.`,
      relatedEnquiryId: eq._id,
      actionLink: `/enquiries`,
      dedupeKey: `followup:${eq._id}:${todayStr}`,
    });
    if (created) notificationsCreated += 1;
  }

  return { expiredCount, notificationsCreated };
}

export async function runAllGymsAutomation(): Promise<SchedulerRunSummary> {
  const gyms = await Gym.find({ isActive: true });
  const summary: SchedulerRunSummary = {
    gymsProcessed: 0,
    expiredMembershipsUpdated: 0,
    notificationsCreated: 0,
    errors: [],
  };

  for (const gym of gyms) {
    try {
      const res = await runDailyAutomationForGym(gym);
      summary.gymsProcessed += 1;
      summary.expiredMembershipsUpdated += res.expiredCount;
      summary.notificationsCreated += res.notificationsCreated;
    } catch (err) {
      summary.errors.push(
        `Gym ${gym._id}: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    }
  }

  return summary;
}

export function startScheduledJobs(): void {
  // Run every day at 00:15 UTC and every 6 hours safely (dedupeKey prevents duplicates)
  cron.schedule('15 */6 * * *', () => {
    runAllGymsAutomation().catch((err) => {
      console.error('[Scheduler Error]', err);
    });
  });
}
