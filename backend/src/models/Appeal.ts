import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAppeal extends Document {
  family: Types.ObjectId | null;
  name: string;
  email: string;
  targetType: string;
  targetId: string;
  message: string;
  status: 'open' | 'accepted' | 'rejected';
  resolution: string;
  handledBy: string;
  createdAt: Date;
  resolvedAt: Date | null;
}

const AppealSchema = new Schema<IAppeal>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
  name: { type: String, default: '', maxlength: 120 },
  email: { type: String, default: '', lowercase: true, maxlength: 160 },
  targetType: { type: String, default: 'moderation', maxlength: 60 },
  targetId: { type: String, default: '', maxlength: 80 },
  message: { type: String, default: '', maxlength: 2000 },
  status: { type: String, enum: ['open', 'accepted', 'rejected'], default: 'open', index: true },
  resolution: { type: String, default: '', maxlength: 500 },
  handledBy: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now, index: true },
  resolvedAt: { type: Date, default: null },
});

export const Appeal = mongoose.model<IAppeal>('Appeal', AppealSchema);
