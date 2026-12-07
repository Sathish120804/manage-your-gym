import mongoose, { Document, Schema } from 'mongoose';

export interface IEnquiry extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  leadId: string;
  customerName: string;
  mobile: string;
  email?: string;
  gender?: 'male' | 'female' | 'other';
  interestedPlanId?: mongoose.Types.ObjectId;
  source: string;
  assignedStaffId?: mongoose.Types.ObjectId;
  enquiryDate: Date;
  followUpDate?: Date;
  notes?: string;
  status: 'new' | 'contacted' | 'interested' | 'trial' | 'converted' | 'lost';
  interactions: Array<{
    note: string;
    outcome?: string;
    contactedAt: Date;
    contactedBy: mongoose.Types.ObjectId;
  }>;
  convertedMemberId?: mongoose.Types.ObjectId;
  convertedAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const enquirySchema = new Schema<IEnquiry>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    leadId: { type: String, required: true, uppercase: true, trim: true },
    customerName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    interestedPlanId: { type: Schema.Types.ObjectId, ref: 'MembershipPlan' },
    source: { type: String, default: 'Walk-in', trim: true },
    assignedStaffId: { type: Schema.Types.ObjectId, ref: 'User' },
    enquiryDate: { type: Date, default: Date.now },
    followUpDate: { type: Date },
    notes: { type: String, trim: true },
    status: {
      type: String,
      enum: ['new', 'contacted', 'interested', 'trial', 'converted', 'lost'],
      default: 'new',
    },
    interactions: [
      {
        note: { type: String, required: true },
        outcome: { type: String },
        contactedAt: { type: Date, default: Date.now },
        contactedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      },
    ],
    convertedMemberId: { type: Schema.Types.ObjectId, ref: 'Member' },
    convertedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

enquirySchema.index({ gymId: 1, leadId: 1 }, { unique: true });
enquirySchema.index({ gymId: 1, status: 1, followUpDate: 1 });

export const Enquiry = mongoose.model<IEnquiry>('Enquiry', enquirySchema);
