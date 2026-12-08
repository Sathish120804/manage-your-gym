import mongoose, { Document, Schema } from 'mongoose';

export interface ISubscriptionPlan extends Document {
  name: string;
  slug: 'monthly' | 'six_months' | 'yearly';
  price: number;
  durationInMonths: number;
  equivalentMonthlyPrice: number;
  billingLabel: string;
  badge?: string;
  description: string;
  features: string[];
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      enum: ['monthly', 'six_months', 'yearly'],
    },
    price: { type: Number, required: true, min: 0 },
    durationInMonths: { type: Number, required: true, min: 1 },
    equivalentMonthlyPrice: { type: Number, required: true, min: 0 },
    billingLabel: { type: String, required: true },
    badge: { type: String },
    description: { type: String, required: true },
    features: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const SubscriptionPlan = mongoose.model<ISubscriptionPlan>(
  'SubscriptionPlan',
  subscriptionPlanSchema
);
