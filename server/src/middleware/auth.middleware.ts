import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { ALL_PERMISSION_KEYS } from '../config/permissions';
import { Gym } from '../models/Gym';
import { Role } from '../models/Role';
import { User } from '../models/User';
import { getEffectiveSubscriptionState } from '../services/trial.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

interface AccessTokenPayload {
  sub: string;
  gymId: string;
  roleSlug: string;
}

export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const cookieToken = req.cookies?.accessToken as string | undefined;
    const header = req.headers.authorization;
    const bearerToken =
      header && header.startsWith('Bearer ') ? header.slice(7).trim() : undefined;

    const token = cookieToken || bearerToken;
    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    let payload: AccessTokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch {
      throw new AppError('Invalid or expired session token', 401, 'TOKEN_EXPIRED');
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new AppError('Account is inactive or not found', 401, 'ACCOUNT_INACTIVE');
    }

    if (user.gymId.toString() !== payload.gymId) {
      throw new AppError('Tenant context mismatch', 403, 'TENANT_MISMATCH');
    }

    const gym = await Gym.findById(user.gymId);
    if (!gym || !gym.isActive) {
      throw new AppError('Gym workspace is inactive or not found', 403, 'GYM_INACTIVE');
    }

    const role = await Role.findOne({ _id: user.roleId, gymId: user.gymId });
    const permissions = user.isOwner
      ? ALL_PERMISSION_KEYS
      : user.customPermissions !== undefined
        ? user.customPermissions
        : role?.permissions || [];

    req.auth = {
      userId: user._id.toString(),
      gymId: user.gymId.toString(),
      branchId: user.branchId?.toString(),
      name: user.name,
      email: user.email,
      roleSlug: user.roleSlug,
      isOwner: user.isOwner,
      permissions,
    };
    req.gym = gym;

    next();
  }
);

export function requirePermission(...required: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (req.auth.isOwner) {
      next();
      return;
    }
    const missing = required.filter((perm) => !req.auth!.permissions.includes(perm));
    if (missing.length > 0) {
      next(
        new AppError(
          `Insufficient permissions. Missing: ${missing.join(', ')}`,
          403,
          'FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
}

export const requireActiveSubscription = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const state = await getEffectiveSubscriptionState(req.auth.gymId);
    if (!state.hasActiveSubscription) {
      throw new AppError(
        state.isExpired
          ? 'Your free trial or subscription has ended. Choose a subscription plan to continue managing your gym.'
          : 'Active SaaS subscription required. Please subscribe or renew your plan to access gym operations.',
        402,
        state.isExpired ? 'TRIAL_OR_SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED'
      );
    }

    next();
  }
);
