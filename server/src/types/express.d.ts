import { IGym } from '../models/Gym';

export interface AuthContext {
  userId: string;
  gymId: string;
  branchId?: string;
  name: string;
  email: string;
  roleSlug: string;
  isOwner: boolean;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      gym?: IGym;
    }
  }
}
