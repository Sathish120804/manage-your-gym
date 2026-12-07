import mongoose, { Document, Schema } from 'mongoose';

export interface IExpense extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  category: string;
  title: string;
  description?: string;
  amount: number;
  paymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other';
  transactionDate: Date;
  vendorName?: string;
  receiptUrl?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: mongoose.Types.ObjectId;
  editHistory: Array<{
    editedBy: mongoose.Types.ObjectId;
    editedAt: Date;
    previousAmount: number;
    previousCategory: string;
    note?: string;
  }>;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    category: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'bank_transfer', 'other'],
      default: 'bank_transfer',
    },
    transactionDate: { type: Date, required: true, default: Date.now },
    vendorName: { type: String, trim: true },
    receiptUrl: { type: String },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    editHistory: [
      {
        editedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        editedAt: { type: Date, default: Date.now },
        previousAmount: { type: Number, required: true },
        previousCategory: { type: String, required: true },
        note: { type: String },
      },
    ],
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

expenseSchema.index({ gymId: 1, isDeleted: 1, transactionDate: -1 });
expenseSchema.index({ gymId: 1, category: 1 });

export const Expense = mongoose.model<IExpense>('Expense', expenseSchema);
