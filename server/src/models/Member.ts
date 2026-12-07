import mongoose, { Document, Schema } from 'mongoose';

export interface IMember extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  memberId: string;
  qrToken: string;
  fullName: string;
  photoUrl?: string;
  gender: 'male' | 'female' | 'other';
  dateOfBirth?: Date;
  mobile: string;
  email?: string;
  address?: string;
  city?: string;
  emergencyContact: {
    name?: string;
    phone?: string;
    relationship?: string;
  };
  heightCm?: number;
  weightKg?: number;
  assignedTrainerId?: mongoose.Types.ObjectId;
  joiningSource: string;
  currentMembershipId?: mongoose.Types.ObjectId;
  membershipStatus: 'active' | 'inactive' | 'expired' | 'suspended' | 'frozen' | 'archived';
  medicalNotes?: string;
  internalNotes?: string;
  communicationConsent: {
    whatsapp: boolean;
    email: boolean;
    sms: boolean;
  };
  isArchived: boolean;
  archivedAt?: Date;
  archivedBy?: mongoose.Types.ObjectId;
  registrationDate: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const memberSchema = new Schema<IMember>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    memberId: { type: String, required: true, trim: true, uppercase: true },
    qrToken: { type: String, required: true, unique: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    photoUrl: { type: String },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    dateOfBirth: { type: Date },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relationship: { type: String, trim: true },
    },
    heightCm: { type: Number, min: 30, max: 300 },
    weightKg: { type: Number, min: 10, max: 500 },
    assignedTrainerId: { type: Schema.Types.ObjectId, ref: 'Trainer' },
    joiningSource: { type: String, default: 'Walk-in', trim: true },
    currentMembershipId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    membershipStatus: {
      type: String,
      enum: ['active', 'inactive', 'expired', 'suspended', 'frozen', 'archived'],
      default: 'inactive',
    },
    medicalNotes: { type: String, trim: true },
    internalNotes: { type: String, trim: true },
    communicationConsent: {
      whatsapp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: true },
    },
    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date },
    archivedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    registrationDate: { type: Date, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

memberSchema.index({ gymId: 1, memberId: 1 }, { unique: true });
memberSchema.index({ gymId: 1, mobile: 1 });
memberSchema.index({ gymId: 1, membershipStatus: 1, isArchived: 1 });
memberSchema.index({ gymId: 1, fullName: 'text', mobile: 'text', memberId: 'text', email: 'text' });

export const Member = mongoose.model<IMember>('Member', memberSchema);
