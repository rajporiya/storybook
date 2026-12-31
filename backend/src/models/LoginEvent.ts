import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ILoginEvent extends Document {
  user: Types.ObjectId | null;
  email: string;
  scope: 'user' | 'admin';
  success: boolean;
  reason: string;
  ip: string;
  userAgent: string;
  createdAt: Date;
}

const LoginEventSchema = new Schema<ILoginEvent>({
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  email: { type: String, default: '', lowercase: true, maxlength: 160, index: true },
  scope: { type: String, enum: ['user', 'admin'], default: 'user' },
  success: { type: Boolean, default: false },
  reason: { type: String, default: '', maxlength: 120 },
  ip: { type: String, default: '', maxlength: 80, index: true },
  userAgent: { type: String, default: '', maxlength: 300 },
  createdAt: { type: Date, default: Date.now, index: true },
});

LoginEventSchema.index({ createdAt: -1 });

export const LoginEvent = mongoose.model<ILoginEvent>('LoginEvent', LoginEventSchema);
