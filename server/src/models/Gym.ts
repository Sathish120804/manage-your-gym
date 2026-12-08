import mongoose, { Document, Schema } from 'mongoose';

export interface IGym extends Document {
  name: string;
  slug: string;
  logoUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  country: string;
  phone?: string;
  email: string;
  currency: string;
  currencySymbol: string;
  timezone: string;
  businessHours: {
    openTime: string;
    closeTime: string;
    workingDays: string[];
  };
  membershipDefaults: {
    gracePeriodDays: number;
    autoExpire: boolean;
    expiryReminderDays: number[];
    memberIdPrefix: string;
  };
  notificationPreferences: {
    birthdayEnabled: boolean;
    expiryEnabled: boolean;
    paymentDueEnabled: boolean;
    newMemberEnabled: boolean;
    whatsappProviderConfigured: boolean;
    whatsappApiUrl?: string;
    whatsappPhoneNumberId?: string;
    birthdayTemplate: string;
    expiryTemplate: string;
    paymentReminderTemplate: string;
  };
  receiptSettings: {
    prefix: string;
    footerNote: string;
    gstNumber?: string;
    showLogo: boolean;
  };
  qrSettings: {
    allowManualFallback: boolean;
    requireActiveMembership: boolean;
  };
  biometricSettings: {
    provider: 'none' | 'zkteco_bridge' | 'essl_bridge' | 'webhook';
    status: 'unconfigured' | 'configured';
    webhookEndpointNote?: string;
  };
  subscriptionId?: mongoose.Types.ObjectId;
  hasUsedTrial: boolean;
  trialStartDate?: Date;
  trialEndDate?: Date;
  trialStatus: 'none' | 'trial' | 'expired' | 'converted';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const gymSchema = new Schema<IGym>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    logoUrl: { type: String },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    country: { type: String, default: 'India', trim: true },
    phone: { type: String, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
    currencySymbol: { type: String, default: '₹', trim: true },
    timezone: { type: String, default: 'Asia/Kolkata', trim: true },
    businessHours: {
      openTime: { type: String, default: '05:30' },
      closeTime: { type: String, default: '22:30' },
      workingDays: {
        type: [String],
        default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      },
    },
    membershipDefaults: {
      gracePeriodDays: { type: Number, default: 3, min: 0 },
      autoExpire: { type: Boolean, default: true },
      expiryReminderDays: { type: [Number], default: [7, 3, 1, 0] },
      memberIdPrefix: { type: String, default: 'GYM', uppercase: true, trim: true },
    },
    notificationPreferences: {
      birthdayEnabled: { type: Boolean, default: true },
      expiryEnabled: { type: Boolean, default: true },
      paymentDueEnabled: { type: Boolean, default: true },
      newMemberEnabled: { type: Boolean, default: true },
      whatsappProviderConfigured: { type: Boolean, default: false },
      whatsappApiUrl: { type: String, default: '' },
      whatsappPhoneNumberId: { type: String, default: '' },
      birthdayTemplate: {
        type: String,
        default:
          'Happy Birthday, [Member Name]! 🎂\n\nWishing you a wonderful year filled with good health, strength and success. Keep pushing towards your fitness goals!\n\nBest wishes,\n[Gym Name]',
      },
      expiryTemplate: {
        type: String,
        default:
          'Hi [Member Name], your membership at [Gym Name] expires on [Expiry Date]. Please renew to continue uninterrupted workouts!',
      },
      paymentReminderTemplate: {
        type: String,
        default:
          'Hi [Member Name], this is a gentle reminder from [Gym Name] regarding your pending balance of [Amount].',
      },
    },
    receiptSettings: {
      prefix: { type: String, default: 'REC' },
      footerNote: {
        type: String,
        default: 'Thank you for training with us. Fees once paid are non-refundable unless approved.',
      },
      gstNumber: { type: String, default: '' },
      showLogo: { type: Boolean, default: true },
    },
    qrSettings: {
      allowManualFallback: { type: Boolean, default: true },
      requireActiveMembership: { type: Boolean, default: true },
    },
    biometricSettings: {
      provider: {
        type: String,
        enum: ['none', 'zkteco_bridge', 'essl_bridge', 'webhook'],
        default: 'none',
      },
      status: {
        type: String,
        enum: ['unconfigured', 'configured'],
        default: 'unconfigured',
      },
      webhookEndpointNote: { type: String, default: '' },
    },
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription' },
    hasUsedTrial: { type: Boolean, default: false },
    trialStartDate: { type: Date },
    trialEndDate: { type: Date },
    trialStatus: {
      type: String,
      enum: ['none', 'trial', 'expired', 'converted'],
      default: 'none',
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Gym = mongoose.model<IGym>('Gym', gymSchema);
