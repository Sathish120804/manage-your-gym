import mongoose, { Document, Schema } from 'mongoose';

export interface IMembershipPlan extends Document {
  gymId: mongoose.Types.ObjectId;
  name: string;
  code: string;
  category:
    | 'monthly'
    | 'quarterly'
    | 'half_yearly'
    | 'annual'
    | 'personal_training'
    | 'couple'
    | 'custom';
  description?: string;
  durationDays: number;
  price: number;
  joiningFee: number;
  maxDiscountPercent: number;
  benefits: string[];
  isActive: boolean;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const membershipPlanSchema = new Schema<IMembershipPlan>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    category: {
      type: String,
      enum: ['monthly', 'quarterly', 'half_yearly', 'annual', 'personal_training', 'couple', 'custom'],
      default: 'monthly',
    },
    description: { type: String, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    joiningFee: { type: Number, default: 0, min: 0 },
    maxDiscountPercent: { type: Number, default: 100, min: 0, max: 100 },
    benefits: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

membershipPlanSchema.index({ gymId: 1, code: 1 }, { unique: true });
membershipPlanSchema.index({ gymId: 1, isActive: 1, isArchived: 1 });

export const MembershipPlan = mongoose.model<IMembershipPlan>(
  'MembershipPlan',
  membershipPlanSchema
);
