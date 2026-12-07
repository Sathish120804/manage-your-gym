import mongoose, { Document, Schema } from 'mongoose';

export interface IAttendance extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  memberId: mongoose.Types.ObjectId;
  membershipId?: mongoose.Types.ObjectId;
  entryDate: string;
  checkInTime: Date;
  checkOutTime?: Date;
  durationMinutes?: number;
  status: 'checked_in' | 'checked_out';
  method: 'qr' | 'search_id' | 'search_name' | 'search_mobile' | 'manual' | 'biometric';
  deviceId?: string;
  recordedBy: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSchema = new Schema<IAttendance>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    memberId: { type: Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    entryDate: { type: String, required: true, index: true },
    checkInTime: { type: Date, required: true, default: Date.now },
    checkOutTime: { type: Date },
    durationMinutes: { type: Number, min: 0 },
    status: {
      type: String,
      enum: ['checked_in', 'checked_out'],
      default: 'checked_in',
    },
    method: {
      type: String,
      enum: ['qr', 'search_id', 'search_name', 'search_mobile', 'manual', 'biometric'],
      default: 'manual',
    },
    deviceId: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String },
  },
  { timestamps: true }
);

// Guarantees at most one open session per member per gym at database level
attendanceSchema.index(
  { gymId: 1, memberId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'checked_in' } }
);
attendanceSchema.index({ gymId: 1, entryDate: 1, status: 1 });
attendanceSchema.index({ gymId: 1, checkInTime: -1 });

export const Attendance = mongoose.model<IAttendance>('Attendance', attendanceSchema);
