import mongoose, { Document, Schema } from 'mongoose';

export interface IGymSubscription extends Document {
  gymId: mongoose.Types.ObjectId;
  planId: mongoose.Types.ObjectId;
  planSnapshot: {
    name: string;
    slug: string;
    price: number;
    durationInMonths: number;
  };
  amount: number;
  taxAmount: number;
  totalAmount: number;
  startDate?: Date;
  endDate?: Date;
  trialStartDate?: Date;
  trialEndDate?: Date;
  trialStatus?: 'trial' | 'expired' | 'converted';
  status: 'trial' | 'pending' | 'active' | 'expired' | 'cancelled' | 'suspended';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentMode: 'razorpay' | 'mock_dev' | 'system';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  transactionId?: string;
  activatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const gymSubscriptionSchema = new Schema<IGymSubscription>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    planSnapshot: {
      name: { type: String, required: true },
      slug: { type: String, required: true },
      price: { type: Number, required: true },
      durationInMonths: { type: Number, required: true },
    },
    amount: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    startDate: { type: Date },
    endDate: { type: Date },
    trialStartDate: { type: Date },
    trialEndDate: { type: Date },
    trialStatus: {
      type: String,
      enum: ['trial', 'expired', 'converted'],
    },
    status: {
      type: String,
      enum: ['trial', 'pending', 'active', 'expired', 'cancelled', 'suspended'],
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    paymentMode: {
      type: String,
      enum: ['razorpay', 'mock_dev', 'system'],
      default: 'razorpay',
    },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String },
    transactionId: { type: String },
    activatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

gymSubscriptionSchema.index({ gymId: 1, status: 1, endDate: -1 });

export const GymSubscription = mongoose.model<IGymSubscription>(
  'GymSubscription',
  gymSubscriptionSchema
);
