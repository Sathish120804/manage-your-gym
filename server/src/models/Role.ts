import mongoose, { Document, Schema } from 'mongoose';

export interface IRole extends Document {
  gymId: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  permissions: string[];
  isSystemDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    gymId: { type: Schema.Types.ObjectId, ref: 'Gym', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: '' },
    permissions: { type: [String], default: [] },
    isSystemDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

roleSchema.index({ gymId: 1, slug: 1 }, { unique: true });

export const Role = mongoose.model<IRole>('Role', roleSchema);
