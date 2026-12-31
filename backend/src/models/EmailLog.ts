import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IEmailLog extends Document {
  to: string;
  subject: string;
  kind: string;
  status: 'pending' | 'sent' | 'failed' | 'skipped';
  error: string;
  text: string;
  userId: Types.ObjectId | null;
  familyId: Types.ObjectId | null;
  campaignId: Types.ObjectId | null;
  trackingToken: string;
  openedAt: Date | null;
  openCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    to: { type: String, required: true, lowercase: true, maxlength: 200, index: true },
    subject: { type: String, default: '', maxlength: 300 },
    kind: { type: String, default: 'transactional', index: true },
    status: { type: String, enum: ['pending', 'sent', 'failed', 'skipped'], default: 'pending', index: true },
    error: { type: String, default: '', maxlength: 600 },
    text: { type: String, default: '', maxlength: 12000 },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', default: null },
    campaignId: { type: Schema.Types.ObjectId, ref: 'NotificationCampaign', default: null, index: true },
    trackingToken: { type: String, default: '', index: true },
    openedAt: { type: Date, default: null },
    openCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

EmailLogSchema.index({ createdAt: -1 });

export const EmailLog = mongoose.model<IEmailLog>('EmailLog', EmailLogSchema);
