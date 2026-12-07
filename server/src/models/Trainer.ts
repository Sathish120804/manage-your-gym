import mongoose, { Document, Schema } from 'mongoose';

export interface ITrainer extends Document {
  gymId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  name: string;
  email?: string;
  phone: string;
  photoUrl?: string;
  qualifications: string[];
  specializations: string[];
  experienceYears: number;
  bio?: string;
  availability: Array<{
    day: string;
    startTime: string;
    endTime: string;
  }>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const trainerSchema = new Schema<ITrainer>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    photoUrl: { type: String },
    qualifications: { type: [String], default: [] },
    specializations: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0, min: 0 },
    bio: { type: String, trim: true },
    availability: [
      {
        day: { type: String, required: true },
        startTime: { type: String, required: true },
        endTime: { type: String, required: true },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

trainerSchema.index({ gymId: 1, isActive: 1 });

export const Trainer = mongoose.model<ITrainer>('Trainer', trainerSchema);
