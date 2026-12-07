import { Request } from 'express';
import { AuditLog } from '../models/AuditLog';

interface AuditInput {
  gymId: string;
  userId?: string;
  userName: string;
  userRole: string;
  action: string;
  module: string;
  entityType: string;
  entityId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await AuditLog.create(input);
  } catch (err) {
    console.error('[AuditLog Error]', err);
  }
}

export async function recordRequestAudit(
  req: Request,
  params: Omit<AuditInput, 'gymId' | 'userId' | 'userName' | 'userRole' | 'ipAddress'>
): Promise<void> {
  if (!req.auth) return;
  await recordAudit({
    gymId: req.auth.gymId,
    userId: req.auth.userId,
    userName: req.auth.name,
    userRole: req.auth.roleSlug,
    ipAddress: req.ip,
    ...params,
  });
}
