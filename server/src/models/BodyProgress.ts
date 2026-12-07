import mongoose, { Document, Schema } from 'mongoose';

export interface IBodyProgress extends Document {
  gymId: mongoose.Types.ObjectId;
  memberId: mongoose.Types.ObjectId;
  recordedBy: mongoose.Types.ObjectId;
  measurementDate: Date;
  heightCm: number;
  weightKg: number;
  bmi: number;
  bodyFatPercent?: number;
  chestCm?: number;
  waistCm?: number;
  hipsCm?: number;
  bicepsCm?: number;
  thighsCm?: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bodyProgressSchema = new Schema<IBodyProgress>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    measurementDate: { type: Date, required: true, default: Date.now },
    heightCm: { type: Number, required: true, min: 30, max: 300 },
    weightKg: { type: Number, required: true, min: 10, max: 500 },
    bmi: { type: Number, required: true },
    bodyFatPercent: { type: Number, min: 1, max: 75 },
    chestCm: { type: Number, min: 20, max: 250 },
    waistCm: { type: Number, min: 20, max: 250 },
    hipsCm: { type: Number, min: 20, max: 250 },
    bicepsCm: { type: Number, min: 10, max: 120 },
    thighsCm: { type: Number, min: 15, max: 150 },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

bodyProgressSchema.index({ gymId: 1, memberId: 1, measurementDate: -1 });

export const BodyProgress = mongoose.model<IBodyProgress>('BodyProgress', bodyProgressSchema);
