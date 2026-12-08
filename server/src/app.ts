import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import { authenticate, requireActiveSubscription } from './middleware/auth.middleware';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { sanitizeInput } from './middleware/sanitize.middleware';
import attendanceRoutes from './modules/attendance/attendance.routes';
import auditRoutes from './modules/audit/audit.routes';
import authRoutes from './modules/auth/auth.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import enquiriesRoutes from './modules/enquiries/enquiries.routes';
import expensesRoutes from './modules/expenses/expenses.routes';
import filesRoutes from './modules/files/files.routes';
import fitnessRoutes from './modules/fitness/fitness.routes';
import membersRoutes from './modules/members/members.routes';
import membershipsRoutes from './modules/memberships/memberships.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import plansRoutes from './modules/plans/plans.routes';
import platformEnquiriesRoutes from './modules/platform-enquiries/platformEnquiries.routes';
import reportsRoutes from './modules/reports/reports.routes';
import settingsRoutes from './modules/settings/settings.routes';
import staffRoutes from './modules/staff/staff.routes';
import subscriptionsRoutes from './modules/subscriptions/subscriptions.routes';
import trainersRoutes from './modules/trainers/trainers.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.CLIENT_URL.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(
      '/api/auth',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 100,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(sanitizeInput);

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'Manage Your Gym API',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.use('/api/auth', authRoutes);
  app.use('/api/subscriptions', subscriptionsRoutes);
  app.use('/api/platform-enquiries', platformEnquiriesRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/branches', settingsRoutes);

  // Business modules require an active non-expired SaaS subscription
  app.use('/api/dashboard', authenticate, requireActiveSubscription, dashboardRoutes);
  app.use('/api/members', authenticate, requireActiveSubscription, membersRoutes);
  app.use('/api/plans', authenticate, requireActiveSubscription, plansRoutes);
  app.use('/api/memberships', authenticate, requireActiveSubscription, membershipsRoutes);
  app.use('/api/attendance', authenticate, requireActiveSubscription, attendanceRoutes);
  app.use('/api/payments', authenticate, requireActiveSubscription, paymentsRoutes);
  app.use('/api/expenses', authenticate, requireActiveSubscription, expensesRoutes);
  app.use('/api/enquiries', authenticate, requireActiveSubscription, enquiriesRoutes);
  app.use('/api/notifications', authenticate, requireActiveSubscription, notificationsRoutes);
  app.use('/api/staff', authenticate, requireActiveSubscription, staffRoutes);
  app.use('/api/trainers', authenticate, requireActiveSubscription, trainersRoutes);
  app.use('/api/fitness', authenticate, requireActiveSubscription, fitnessRoutes);
  app.use('/api/reports', authenticate, requireActiveSubscription, reportsRoutes);
  app.use('/api/audit-logs', authenticate, requireActiveSubscription, auditRoutes);
  app.use('/api/files', filesRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
