import mongoose, { Document, Schema } from 'mongoose';

export type SaaSEnquiryStatus = 'NEW' | 'CONTACTED' | 'IN_DISCUSSION' | 'QUOTED' | 'CLOSED';

export interface ISaaSEnquiry extends Document {
  enquiryId: string;
  name: string;
  gymName: string;
  email: string;
  phone: string;
  city?: string;
  gymType: string;
  enquiryType: string;
  requirements: string;
  preferredContactMethod: 'Phone' | 'Email' | 'WhatsApp';
  consent: boolean;
  source: string;
  status: SaaSEnquiryStatus;
  adminNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const saasEnquirySchema = new Schema<ISaaSEnquiry>(
  {
    enquiryId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    gymName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, trim: true },
    gymType: {
      type: String,
      enum: [
        'General Fitness Gym',
        'Personal Training Studio',
        'Fitness Centre',
        'Multi-Branch Gym',
        'Other',
      ],
      default: 'General Fitness Gym',
    },
    enquiryType: {
      type: String,
      enum: [
        '14-Day Free Trial',
        'Custom Dashboard',
        'Member Management Customization',
        'Attendance / Biometric Integration',
        'WhatsApp Integration',
        'Payment Integration',
        'Multi-Branch Management',
        'Custom Reports',
        'Other',
      ],
      default: 'Custom Dashboard',
    },
    requirements: { type: String, required: true, trim: true },
    preferredContactMethod: {
      type: String,
      enum: ['Phone', 'Email', 'WhatsApp'],
      default: 'WhatsApp',
    },
    consent: { type: Boolean, required: true },
    source: { type: String, default: 'website', trim: true },
    status: {
      type: String,
      enum: ['NEW', 'CONTACTED', 'IN_DISCUSSION', 'QUOTED', 'CLOSED'],
      default: 'NEW',
      index: true,
    },
    adminNotes: { type: String, trim: true },
  },
  { timestamps: true }
);

saasEnquirySchema.index({ email: 1, enquiryType: 1, createdAt: -1 });

export const SaaSEnquiry = mongoose.model<ISaaSEnquiry>('SaaSEnquiry', saasEnquirySchema);
