import mongoose, { Document, Schema } from 'mongoose';

export interface IPayment extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  paymentId: string;
  memberId: mongoose.Types.ObjectId;
  membershipId?: mongoose.Types.ObjectId;
  type: 'payment' | 'advance' | 'refund' | 'adjustment';
  amount: number;
  paymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other';
  paymentDate: Date;
  dueDate?: Date;
  transactionReference?: string;
  status: 'paid' | 'partially_paid' | 'pending' | 'failed' | 'refunded';
  notes?: string;
  idempotencyKey?: string;
  relatedPaymentId?: mongoose.Types.ObjectId;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    paymentId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    memberId: { type: Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: 'Membership', index: true },
    type: {
      type: String,
      enum: ['payment', 'advance', 'refund', 'adjustment'],
      default: 'payment',
    },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'bank_transfer', 'other'],
      default: 'cash',
    },
    paymentDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date },
    transactionReference: { type: String, trim: true },
    status: {
      type: String,
      enum: ['paid', 'partially_paid', 'pending', 'failed', 'refunded'],
      default: 'paid',
    },
    notes: { type: String, trim: true },
    idempotencyKey: { type: String, trim: true },
    relatedPaymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

paymentSchema.index({ gymId: 1, paymentDate: -1 });
paymentSchema.index({ gymId: 1, status: 1, type: 1 });
paymentSchema.index({ gymId: 1, transactionReference: 1 }, { sparse: true });
paymentSchema.index(
  { gymId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
