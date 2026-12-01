import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICapsule extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  letter: string;
  photos: string[];
  openAt: Date;
  createdAt: Date;
}

const CapsuleSchema = new Schema<ICapsule>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  letter: { type: String, default: '', maxlength: 8000 },
  photos: { type: [String], default: [] },
  openAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Capsule = mongoose.model<ICapsule>('Capsule', CapsuleSchema);
