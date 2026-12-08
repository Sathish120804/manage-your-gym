import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Request, Response, Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env';
import { ALL_PERMISSION_KEYS } from '../../config/permissions';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Branch } from '../../models/Branch';
import { Gym } from '../../models/Gym';
import { Role } from '../../models/Role';
import { User } from '../../models/User';
import { recordAudit } from '../../services/audit.service';
import { provisionGymDefaults } from '../../services/bootstrap.service';
import { getEffectiveSubscriptionState, initializeFreeTrialForGym } from '../../services/trial.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(userId: string, gymId: string, roleSlug: string): string {
  return jwt.sign({ sub: userId, gymId, roleSlug }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function signRefreshToken(userId: string, gymId: string): string {
  return jwt.sign({ sub: userId, gymId, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const common = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  } as const;

  res.cookie('accessToken', accessToken, { ...common, maxAge: 15 * 60 * 1000 });
  res.cookie('refreshToken', refreshToken, { ...common, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('accessToken', { path: '/' });
  res.clearCookie('refreshToken', { path: '/' });
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 40);
}

const registerGymSchema = z.object({
  gymName: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(7).max(20).optional(),
  password: z.string().min(8).max(128),
  city: z.string().max(80).optional(),
  address: z.string().max(250).optional(),
  country: z.string().max(80).default('India'),
  currency: z.string().min(3).max(5).default('INR'),
  currencySymbol: z.string().min(1).max(5).default('₹'),
  timezone: z.string().default('Asia/Kolkata'),
});

router.post(
  '/register',
  validate(registerGymSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof registerGymSchema>;
    const existingUser = await User.findOne({ email: body.email.toLowerCase() });
    if (existingUser) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const baseSlug = slugify(body.gymName) || 'gym';
    const slug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;

    const gym = await Gym.create({
      name: body.gymName,
      slug,
      email: body.email,
      phone: body.phone,
      city: body.city,
      address: body.address,
      country: body.country,
      currency: body.currency,
      currencySymbol: body.currencySymbol,
      timezone: body.timezone,
    });

    const { ownerRoleId, defaultBranchId, subscriptionId } = await provisionGymDefaults(
      gym._id as never,
      gym.name
    );

    gym.subscriptionId = subscriptionId;
    await gym.save();

    const passwordHash = await bcrypt.hash(body.password, 12);
    const refreshToken = signRefreshToken('pending', gym._id.toString());

    const user = await User.create({
      gymId: gym._id,
      branchId: defaultBranchId,
      name: body.ownerName,
      email: body.email,
      phone: body.phone,
      passwordHash,
      roleId: ownerRoleId,
      roleSlug: 'owner',
      isOwner: true,
      isActive: true,
      lastLoginAt: new Date(),
      loginHistory: [
        {
          ip: req.ip,
          userAgent: req.get('user-agent'),
          loggedInAt: new Date(),
        },
      ],
      refreshTokens: [],
    });

    const accessToken = signAccessToken(user._id.toString(), gym._id.toString(), 'owner');
    const finalRefresh = signRefreshToken(user._id.toString(), gym._id.toString());
    user.refreshTokens = [
      {
        tokenHash: hashToken(finalRefresh),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdAt: new Date(),
      },
    ];
    await user.save();

    // Automatically initialize 14-day free trial on the backend
    await initializeFreeTrialForGym(gym, user._id as never);
    const subscription = await getEffectiveSubscriptionState(gym._id as never);

    setAuthCookies(res, accessToken, finalRefresh);

    await recordAudit({
      gymId: gym._id.toString(),
      userId: user._id.toString(),
      userName: user.name,
      userRole: 'owner',
      action: 'gym.register',
      module: 'auth',
      entityType: 'Gym',
      entityId: gym._id.toString(),
      description: `Registered gym "${gym.name}" with 14-day free trial for ${user.email}`,
      ipAddress: req.ip,
    });

    return sendSuccess(
      res,
      {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          roleSlug: user.roleSlug,
          isOwner: user.isOwner,
          permissions: ALL_PERMISSION_KEYS,
          gymId: gym._id,
          branchId: defaultBranchId,
        },
        gym,
        subscription,
        accessToken,
      },
      'Gym registered successfully with 14-day free trial',
      201
    );
  })
);

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await User.findOne({ email: email.toLowerCase() }).select(
      '+passwordHash +refreshTokens'
    );
    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError('Your account has been deactivated. Contact the gym owner.', 403, 'ACCOUNT_INACTIVE');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const gym = await Gym.findById(user.gymId);
    if (!gym || !gym.isActive) {
      throw new AppError('Gym workspace is inactive', 403, 'GYM_INACTIVE');
    }

    const role = await Role.findOne({ _id: user.roleId, gymId: user.gymId });
    const permissions = user.isOwner
      ? ALL_PERMISSION_KEYS
      : user.customPermissions !== undefined
        ? user.customPermissions
        : role?.permissions || [];

    const accessToken = signAccessToken(
      user._id.toString(),
      user.gymId.toString(),
      user.roleSlug
    );
    const refreshToken = signRefreshToken(user._id.toString(), user.gymId.toString());

    const activeTokens = (user.refreshTokens || []).filter(
      (t) => t.expiresAt > new Date()
    );
    activeTokens.push({
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    });
    user.refreshTokens = activeTokens.slice(-5);
    user.lastLoginAt = new Date();
    user.loginHistory = [
      { ip: req.ip, userAgent: req.get('user-agent'), loggedInAt: new Date() },
      ...(user.loginHistory || []),
    ].slice(0, 20);
    await user.save();

    setAuthCookies(res, accessToken, refreshToken);

    await recordAudit({
      gymId: user.gymId.toString(),
      userId: user._id.toString(),
      userName: user.name,
      userRole: user.roleSlug,
      action: 'auth.login',
      module: 'auth',
      entityType: 'User',
      entityId: user._id.toString(),
      description: `${user.name} logged in`,
      ipAddress: req.ip,
    });

    const subscription = await getEffectiveSubscriptionState(user.gymId);

    return sendSuccess(res, {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        roleSlug: user.roleSlug,
        isOwner: user.isOwner,
        permissions,
        gymId: user.gymId,
        branchId: user.branchId,
      },
      gym,
      subscription,
      accessToken,
    }, 'Login successful');
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refreshToken as string | undefined;
    if (!refreshToken) {
      throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
    }

    let decoded: { sub: string; gymId: string; type?: string };
    try {
      decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as {
        sub: string;
        gymId: string;
        type?: string;
      };
    } catch {
      clearAuthCookies(res);
      throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID');
    }

    const user = await User.findById(decoded.sub).select('+refreshTokens');
    if (!user || !user.isActive) {
      clearAuthCookies(res);
      throw new AppError('User inactive or not found', 401, 'UNAUTHORIZED');
    }

    const incomingHash = hashToken(refreshToken);
    const match = (user.refreshTokens || []).find(
      (t) => t.tokenHash === incomingHash && t.expiresAt > new Date()
    );
    if (!match) {
      clearAuthCookies(res);
      throw new AppError('Refresh token revoked or expired', 401, 'REFRESH_REVOKED');
    }

    const newAccess = signAccessToken(
      user._id.toString(),
      user.gymId.toString(),
      user.roleSlug
    );
    const newRefresh = signRefreshToken(user._id.toString(), user.gymId.toString());

    user.refreshTokens = [
      ...(user.refreshTokens || []).filter(
        (t) => t.tokenHash !== incomingHash && t.expiresAt > new Date()
      ),
      {
        tokenHash: hashToken(newRefresh),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdAt: new Date(),
      },
    ].slice(-5);
    await user.save();

    setAuthCookies(res, newAccess, newRefresh);
    return sendSuccess(res, { accessToken: newAccess }, 'Session refreshed');
  })
);

router.post(
  '/logout',
  asyncHandler(async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refreshToken as string | undefined;
    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { sub: string };
        const user = await User.findById(decoded.sub).select('+refreshTokens');
        if (user) {
          const incomingHash = hashToken(refreshToken);
          user.refreshTokens = (user.refreshTokens || []).filter(
            (t) => t.tokenHash !== incomingHash
          );
          await user.save();
        }
      } catch {
        // Ignore invalid token during logout
      }
    }
    clearAuthCookies(res);
    return sendSuccess(res, null, 'Logged out successfully');
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const [branches, subscription] = await Promise.all([
      Branch.find({ gymId: req.auth!.gymId, isActive: true }),
      getEffectiveSubscriptionState(req.auth!.gymId),
    ]);
    return sendSuccess(res, {
      user: {
        id: req.auth!.userId,
        name: req.auth!.name,
        email: req.auth!.email,
        roleSlug: req.auth!.roleSlug,
        isOwner: req.auth!.isOwner,
        permissions: req.auth!.permissions,
        gymId: req.auth!.gymId,
        branchId: req.auth!.branchId,
      },
      gym: req.gym,
      branches,
      subscription,
    });
  })
);

const forgotSchema = z.object({
  email: z.string().email(),
});

router.post(
  '/forgot-password',
  validate(forgotSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body as z.infer<typeof forgotSchema>;
    const user = await User.findOne({ email: email.toLowerCase() });
    let resetTokenPreview: string | undefined;

    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      user.resetPasswordTokenHash = hashToken(rawToken);
      user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();
      // In development/test without SMTP configured, expose reset token preview safely in non-production
      if (env.NODE_ENV !== 'production') {
        resetTokenPreview = rawToken;
      }
    }

    return sendSuccess(
      res,
      resetTokenPreview ? { resetTokenPreview } : null,
      'If an account exists for that email, password reset instructions have been generated.'
    );
  })
);

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

router.post(
  '/reset-password',
  validate(resetSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { token, newPassword } = req.body as z.infer<typeof resetSchema>;
    const tokenHash = hashToken(token);

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt +refreshTokens');

    if (!user) {
      throw new AppError('Reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpiresAt = undefined;
    user.refreshTokens = [];
    await user.save();

    return sendSuccess(res, null, 'Password has been reset successfully. Please log in.');
  })
);

export default router;
