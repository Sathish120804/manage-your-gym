import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { Gym } from '../models/Gym';
import { GymSubscription } from '../models/GymSubscription';
import { Member } from '../models/Member';
import { Notification } from '../models/Notification';
import { runDailyAutomationForGym } from '../services/scheduler.service';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Manage Your Gym — Multi-Tenant API Integration Suite', () => {
  let gymAToken = '';
  let gymBToken = '';
  let gymAId = '';
  let gymAMemberId = '';
  let gymAMemberQr = '';
  let gymAPlanId = '';
  let gymAPaymentId = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('initializes 14-day free trial on registration, handles trial expiry, and activates paid subscription', async () => {
    const publicPlans = await request(app).get('/api/subscriptions/plans');
    expect(publicPlans.status).toBe(200);
    expect(publicPlans.body.data.plans).toHaveLength(3);
    expect(publicPlans.body.data.plans.map((p: { price: number }) => p.price)).toEqual([
      1000, 5000, 10000,
    ]);

    const resA = await request(app).post('/api/auth/register').send({
      gymName: 'Alpha Barbell Club',
      ownerName: 'Arjun',
      email: 'arjun@alpha.test',
      password: 'Password@123',
      city: 'Bengaluru',
      country: 'India',
    });
    expect(resA.status).toBe(201);
    expect(resA.body.success).toBe(true);
    expect(resA.body.data.subscription.isTrial).toBe(true);
    expect(resA.body.data.subscription.daysRemaining).toBe(14);
    gymAToken = resA.body.data.accessToken;
    gymAId = resA.body.data.gym._id;

    // During 14-day free trial, dashboard access is allowed
    const trialDash = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(trialDash.status).toBe(200);

    // Repeated free trial for the same gym is rejected
    const repeatTrial = await request(app)
      .post('/api/subscriptions/start-trial')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(repeatTrial.status).toBe(409);

    // Simulate trial expiry on backend
    await GymSubscription.updateMany(
      { gymId: gymAId, status: 'trial' },
      { $set: { trialEndDate: new Date(Date.now() - 3600_000), endDate: new Date(Date.now() - 3600_000) } }
    );

    const expiredDash = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(expiredDash.status).toBe(402);

    // Billing remains accessible when expired
    const subStatus = await request(app)
      .get('/api/subscriptions/current')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(subStatus.status).toBe(200);
    expect(subStatus.body.data.hasActiveSubscription).toBe(false);
    expect(subStatus.body.data.isExpired).toBe(true);

    // Activate paid subscription for Gym A
    const monthlyPlanId = publicPlans.body.data.plans[0]._id;
    const orderA = await request(app)
      .post('/api/subscriptions/create-order')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({ planId: monthlyPlanId });
    expect(orderA.status).toBe(201);

    const verifyA = await request(app)
      .post('/api/subscriptions/verify')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({ subscriptionId: orderA.body.data.subscriptionId, mockConfirm: true });
    expect(verifyA.status).toBe(200);
    expect(verifyA.body.data.status).toBe('active');

    const resB = await request(app).post('/api/auth/register').send({
      gymName: 'Beta Athletics',
      ownerName: 'Riya',
      email: 'riya@beta.test',
      password: 'Password@123',
      city: 'Mumbai',
    });
    expect(resB.status).toBe(201);
    gymBToken = resB.body.data.accessToken;

    const plansRes = await request(app)
      .get('/api/plans')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(plansRes.status).toBe(200);
    expect(plansRes.body.data.length).toBeGreaterThanOrEqual(5);
    gymAPlanId = plansRes.body.data[0]._id;
  });

  it('registers a member with partial payment and does NOT count unpaid dues as revenue', async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const res = await request(app)
      .post('/api/members')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({
        fullName: 'Rohan Test',
        mobile: '9876543210',
        gender: 'male',
        dateOfBirth: `1996-${todayIso.slice(5)}`,
        heightCm: 175,
        weightKg: 75,
        planId: gymAPlanId,
        amountPaid: 500,
        paymentMethod: 'upi',
        transactionReference: 'UPI-REF-001',
      });

    expect(res.status).toBe(201);
    const member = res.body.data.member;
    gymAMemberId = member._id;
    gymAMemberQr = member.qrToken;
    expect(member.bmi).toBe(24.5);
    expect(member.age).toBeGreaterThanOrEqual(25);
    expect(res.body.data.membership.outstandingBalance).toBeGreaterThan(0);

    gymAPaymentId = res.body.data.payment._id;

    const dash = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.kpis.todaysRevenue).toBe(500);
    expect(dash.body.data.kpis.outstandingPayments).toBe(
      res.body.data.membership.outstandingBalance
    );
  });

  it('prevents duplicate transactionReference, enforces idempotencyKey, and supports refunds', async () => {
    const idemp1 = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({
        memberId: gymAMemberId,
        amount: 100,
        paymentMethod: 'cash',
        idempotencyKey: 'idemp-test-001',
      });
    expect(idemp1.status).toBe(201);

    // Repeating same idempotencyKey must NOT create a second payment
    const idemp2 = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({
        memberId: gymAMemberId,
        amount: 100,
        paymentMethod: 'cash',
        idempotencyKey: 'idemp-test-001',
      });
    expect(idemp2.status).toBe(200);
    expect(idemp2.body.data._id).toBe(idemp1.body.data._id);

    const dupRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({
        memberId: gymAMemberId,
        amount: 200,
        paymentMethod: 'upi',
        transactionReference: 'UPI-REF-001',
      });
    expect(dupRes.status).toBe(409);

    const refRes = await request(app)
      .post(`/api/payments/${gymAPaymentId}/refund`)
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({
        amount: 100,
        paymentMethod: 'upi',
        notes: 'Partial fee adjustment',
      });
    expect(refRes.status).toBe(201);

    const paySummary = await request(app)
      .get('/api/payments/summary')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(paySummary.body.data.monthlyCollections).toBe(500);
    expect(paySummary.body.data.monthlyRefunds).toBe(100);
  });

  it('enforces strict multi-tenant isolation across APIs & QR check-in', async () => {
    // Gym B cannot read Gym A member
    const crossGet = await request(app)
      .get(`/api/members/${gymAMemberId}`)
      .set('Authorization', `Bearer ${gymBToken}`);
    expect(crossGet.status).toBe(404);

    // Gym B cannot scan Gym A QR
    const crossQr = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${gymBToken}`)
      .send({ qrPayload: gymAMemberQr, method: 'qr' });
    expect(crossQr.status).toBe(404);

    // Gym B dashboard shows 0 members
    const dashB = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${gymBToken}`);
    expect(dashB.body.data.kpis.totalMembers).toBe(0);
  });

  it('handles attendance check-in, prevents duplicate check-in, and calculates check-out duration', async () => {
    const in1 = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({ qrPayload: gymAMemberQr, method: 'qr' });
    expect(in1.status).toBe(201);

    const dupIn = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({ memberId: gymAMemberId, method: 'manual' });
    expect(dupIn.status).toBe(409);

    const out = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({ memberId: gymAMemberId });
    expect(out.status).toBe(200);
    expect(out.body.data.status).toBe('checked_out');
    expect(out.body.data.durationMinutes).toBeGreaterThanOrEqual(1);
  });

  it('enforces RBAC: trainer cannot access payments or revenue reports', async () => {
    const rolesRes = await request(app)
      .get('/api/staff/roles')
      .set('Authorization', `Bearer ${gymAToken}`);
    const trainerRole = rolesRes.body.data.find((r: { slug: string }) => r.slug === 'trainer');

    const staffRes = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${gymAToken}`)
      .send({
        name: 'Coach Sam',
        email: 'sam@alpha.test',
        password: 'Password@123',
        roleId: trainerRole._id,
      });
    expect(staffRes.status).toBe(201);

    const loginTrainer = await request(app).post('/api/auth/login').send({
      email: 'sam@alpha.test',
      password: 'Password@123',
    });
    const trainerToken = loginTrainer.body.data.accessToken;

    const payTry = await request(app)
      .get('/api/payments')
      .set('Authorization', `Bearer ${trainerToken}`);
    expect(payTry.status).toBe(403);

    const revTry = await request(app)
      .get('/api/reports/monthly-revenue')
      .set('Authorization', `Bearer ${trainerToken}`);
    expect(revTry.status).toBe(403);
  });

  it('runs daily automation without creating duplicate birthday/expiry notifications', async () => {
    const gym = await Gym.findById(gymAId);
    expect(gym).toBeTruthy();

    await runDailyAutomationForGym(gym!);
    const countAfterFirst = await Notification.countDocuments({ gymId: gymAId, type: 'birthday' });
    expect(countAfterFirst).toBe(1);

    // Running again same day must NOT duplicate
    await runDailyAutomationForGym(gym!);
    const countAfterSecond = await Notification.countDocuments({ gymId: gymAId, type: 'birthday' });
    expect(countAfterSecond).toBe(1);
  });

  it('archives and restores member while preserving history', async () => {
    const arch = await request(app)
      .post(`/api/members/${gymAMemberId}/archive`)
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(arch.status).toBe(200);
    expect(arch.body.data.isArchived).toBe(true);

    const m = await Member.findById(gymAMemberId);
    expect(m?.isArchived).toBe(true);

    const rest = await request(app)
      .post(`/api/members/${gymAMemberId}/restore`)
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(rest.status).toBe(200);
    expect(rest.body.data.isArchived).toBe(false);
  });

  it('persists public customization enquiries and restricts admin listing to platform admins', async () => {
    const enqRes = await request(app).post('/api/platform-enquiries').send({
      name: 'Karthik',
      gymName: 'PowerZone Gym',
      email: 'karthik@powerzone.test',
      phone: '9876543210',
      city: 'Chennai',
      gymType: 'General Fitness Gym',
      enquiryType: 'Custom Dashboard',
      requirements: 'Need custom trainer commission reports and WhatsApp alerts.',
      preferredContactMethod: 'WhatsApp',
      consent: true,
      source: 'homepage',
    });
    expect(enqRes.status).toBe(201);
    expect(enqRes.body.data.status).toBe('NEW');
    expect(enqRes.body.data.enquiryId).toMatch(/^ENQ-/);

    // Regular gym owner is NOT a platform admin
    const forbiddenList = await request(app)
      .get('/api/platform-enquiries')
      .set('Authorization', `Bearer ${gymAToken}`);
    expect(forbiddenList.status).toBe(403);
  });
});
