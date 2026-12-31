import mongoose, { Schema, Document, Types } from 'mongoose';

export type AlertSeverity = 'info' | 'warning' | 'high';

export interface ISecurityAlert extends Document {
  type: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  family: Types.ObjectId | null;
  user: Types.ObjectId | null;
  ip: string;
  email: string;
  resolved: boolean;
  resolvedBy: string;
  resolvedAt: Date | null;
  createdAt: Date;
}

const SecurityAlertSchema = new Schema<ISecurityAlert>({
  type: { type: String, default: 'suspicious', index: true },
  severity: { type: String, enum: ['info', 'warning', 'high'], default: 'warning', index: true },
  title: { type: String, required: true, maxlength: 200 },
  detail: { type: String, default: '', maxlength: 800 },
  family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  ip: { type: String, default: '', maxlength: 80 },
  email: { type: String, default: '', maxlength: 160 },
  resolved: { type: Boolean, default: false, index: true },
  resolvedBy: { type: String, default: '' },
  resolvedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now, index: true },
});

SecurityAlertSchema.index({ createdAt: -1 });

export const SecurityAlert = mongoose.model<ISecurityAlert>('SecurityAlert', SecurityAlertSchema);
