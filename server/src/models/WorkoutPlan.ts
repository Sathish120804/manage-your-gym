import mongoose, { Document, Schema } from 'mongoose';

export interface IWorkoutExercise {
  dayOfWeek: string;
  name: string;
  sets: number;
  reps: string;
  durationMinutes?: number;
  restSeconds?: number;
  notes?: string;
}

export interface IWorkoutPlan extends Document {
  gymId: mongoose.Types.ObjectId;
  memberId: mongoose.Types.ObjectId;
  trainerId?: mongoose.Types.ObjectId;
  title: string;
  goal?: string;
  startDate: Date;
  endDate?: Date;
  exercises: IWorkoutExercise[];
  trainerNotes?: string;
  status: 'active' | 'completed' | 'archived';
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const workoutPlanSchema = new Schema<IWorkoutPlan>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    trainerId: { type: Schema.Types.ObjectId, ref: 'Trainer' },
    title: { type: String, required: true, trim: true },
    goal: { type: String, trim: true },
    startDate: { type: Date, required: true, default: Date.now },
    endDate: { type: Date },
    exercises: [
      {
        dayOfWeek: { type: String, default: 'Day 1' },
        name: { type: String, required: true },
        sets: { type: Number, required: true, min: 1 },
        reps: { type: String, required: true },
        durationMinutes: { type: Number, min: 0 },
        restSeconds: { type: Number, min: 0 },
        notes: { type: String },
      },
    ],
    trainerNotes: { type: String, trim: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'archived'],
      default: 'active',
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

workoutPlanSchema.index({ gymId: 1, memberId: 1, status: 1 });

export const WorkoutPlan = mongoose.model<IWorkoutPlan>('WorkoutPlan', workoutPlanSchema);
