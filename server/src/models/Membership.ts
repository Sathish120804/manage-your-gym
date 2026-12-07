import mongoose, { Document, Schema } from 'mongoose';

export interface IFreezeRecord {
  startDate: Date;
  endDate: Date;
  reason: string;
  approvedExtensionDays: number;
  resumedAt?: Date;
  recordedBy: mongoose.Types.ObjectId;
}

export interface IMembership extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  memberId: mongoose.Types.ObjectId;
  planId: mongoose.Types.ObjectId;
  planSnapshot: {
    name: string;
    category: string;
    durationDays: number;
    price: number;
    joiningFee: number;
  };
  startDate: Date;
  endDate: Date;
  originalEndDate: Date;
  status: 'active' | 'expired' | 'frozen' | 'cancelled' | 'upgraded' | 'pending';
  totalPrice: number;
  discount: number;
  finalPrice: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentStatus: 'paid' | 'partially_paid' | 'pending' | 'refunded';
  freezeHistory: IFreezeRecord[];
  cancelledAt?: Date;
  cancelReason?: string;
  previousMembershipId?: mongoose.Types.ObjectId;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const membershipSchema = new Schema<IMembership>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    memberId: { type: Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
    planSnapshot: {
      name: { type: String, required: true },
      category: { type: String, required: true },
      durationDays: { type: Number, required: true },
      price: { type: Number, required: true },
      joiningFee: { type: Number, default: 0 },
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    originalEndDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'frozen', 'cancelled', 'upgraded', 'pending'],
      default: 'active',
    },
    totalPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    finalPrice: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    outstandingBalance: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['paid', 'partially_paid', 'pending', 'refunded'],
      default: 'pending',
    },
    freezeHistory: [
      {
        startDate: { type: Date, required: true },
        endDate: { type: Date, required: true },
        reason: { type: String, required: true },
        approvedExtensionDays: { type: Number, default: 0, min: 0 },
        resumedAt: { type: Date },
        recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      },
    ],
    cancelledAt: { type: Date },
    cancelReason: { type: String },
    previousMembershipId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    notes: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

membershipSchema.index({ gymId: 1, status: 1, endDate: 1 });
membershipSchema.index({ gymId: 1, memberId: 1, createdAt: -1 });
membershipSchema.index({ gymId: 1, outstandingBalance: 1 });

export const Membership = mongoose.model<IMembership>('Membership', membershipSchema);
