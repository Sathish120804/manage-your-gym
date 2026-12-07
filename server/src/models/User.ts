import mongoose, { Document, Schema } from 'mongoose';

export interface ILoginHistoryEntry {
  ip?: string;
  userAgent?: string;
  loggedInAt: Date;
}

export interface IRefreshTokenEntry {
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface IUser extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  roleId: mongoose.Types.ObjectId;
  roleSlug: string;
  customPermissions?: string[];
  isOwner: boolean;
  isActive: boolean;
  lastLoginAt?: Date;
  loginHistory: ILoginHistoryEntry[];
  refreshTokens: IRefreshTokenEntry[];
  resetPasswordTokenHash?: string;
  resetPasswordExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    roleSlug: { type: String, required: true, lowercase: true, trim: true },
    customPermissions: { type: [String], default: undefined },
    isOwner: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    loginHistory: [
      {
        ip: String,
        userAgent: String,
        loggedInAt: { type: Date, default: Date.now },
      },
    ],
    refreshTokens: {
      type: [
        {
          tokenHash: { type: String, required: true },
          expiresAt: { type: Date, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      select: false,
      default: [],
    },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpiresAt: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ gymId: 1, roleSlug: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
