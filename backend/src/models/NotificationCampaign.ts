import mongoose, { Schema, Document, Types } from 'mongoose';

export type CampaignChannel = 'email' | 'push' | 'both';
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled' | 'failed';

export interface INotificationCampaign extends Document {
  name: string;
  channel: CampaignChannel;
  templateKey: string;
  subject: string;
  body: string;
  actionLabel: string;
  actionUrl: string;
  audience: string;
  segment: Types.ObjectId | null;
  status: CampaignStatus;
  scheduledAt: Date | null;
  sentAt: Date | null;
  createdBy: string;
  stats: {
    targeted: number;
    sent: number;
    failed: number;
    opened: number;
    pushSent: number;
  };
  lastError: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationCampaignSchema = new Schema<INotificationCampaign>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    channel: { type: String, enum: ['email', 'push', 'both'], default: 'email' },
    templateKey: { type: String, default: 'custom' },
    subject: { type: String, default: '', maxlength: 300 },
    body: { type: String, default: '', maxlength: 5000 },
    actionLabel: { type: String, default: '', maxlength: 80 },
    actionUrl: { type: String, default: '', maxlength: 400 },
    audience: { type: String, default: 'all' },
    segment: { type: Schema.Types.ObjectId, ref: 'Segment', default: null },
    status: { type: String, enum: ['draft', 'scheduled', 'sending', 'sent', 'cancelled', 'failed'], default: 'draft', index: true },
    scheduledAt: { type: Date, default: null, index: true },
    sentAt: { type: Date, default: null },
    createdBy: { type: String, default: '' },
    stats: {
      targeted: { type: Number, default: 0 },
      sent: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      opened: { type: Number, default: 0 },
      pushSent: { type: Number, default: 0 },
    },
    lastError: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true },
);

NotificationCampaignSchema.index({ createdAt: -1 });

export const NotificationCampaign = mongoose.model<INotificationCampaign>('NotificationCampaign', NotificationCampaignSchema);
