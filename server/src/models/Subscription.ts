import mongoose, { Document, Schema } from 'mongoose';

export interface ISubscription extends Document {
  gymId: mongoose.Types.ObjectId;
  planTier: 'trial' | 'starter' | 'growth' | 'enterprise';
  status: 'trialing' | 'active' | 'past_due' | 'cancelled';
  maxMembers: number;
  maxBranches: number;
  maxStaff: number;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, unique: true },
    planTier: {
      type: String,
      enum: ['trial', 'starter', 'growth', 'enterprise'],
      default: 'trial',
    },
    status: {
      type: String,
      enum: ['trialing', 'active', 'past_due', 'cancelled'],
      default: 'trialing',
    },
    maxMembers: { type: Number, default: 500 },
    maxBranches: { type: Number, default: 3 },
    maxStaff: { type: Number, default: 15 },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

export const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema);
