import mongoose, { Document, Schema } from 'mongoose';

export type NotificationType =
  | 'birthday'
  | 'expiry_upcoming'
  | 'expiry_today'
  | 'expired'
  | 'payment_pending'
  | 'payment_success'
  | 'member_registered'
  | 'membership_renewed'
  | 'membership_frozen'
  | 'enquiry_new'
  | 'followup_due';

export interface INotification extends Document {
  gymId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  description: string;
  isRead: boolean;
  readAt?: Date;
  relatedMemberId?: mongoose.Types.ObjectId;
  relatedEnquiryId?: mongoose.Types.ObjectId;
  actionLink?: string;
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    type: {
      type: String,
      enum: [
        'birthday',
        'expiry_upcoming',
        'expiry_today',
        'expired',
        'payment_pending',
        'payment_success',
        'member_registered',
        'membership_renewed',
        'membership_frozen',
        'enquiry_new',
        'followup_due',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
    relatedMemberId: { type: Schema.Types.ObjectId, ref: 'Member' },
    relatedEnquiryId: { type: Schema.Types.ObjectId, ref: 'Enquiry' },
    actionLink: { type: String },
    dedupeKey: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

notificationSchema.index({ gymId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index(
  { gymId: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } }
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
