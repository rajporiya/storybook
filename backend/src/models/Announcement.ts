import mongoose, { Schema, Document } from 'mongoose';

export interface IAnnouncement extends Document {
  title: string;
  body: string;
  tone: 'info' | 'success' | 'warning';
  audience: 'all' | 'free' | 'premium' | 'trial_expiring';
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  createdBy: string;
  emailedCount: number;
  createdAt: Date;
}

const AnnouncementSchema = new Schema<IAnnouncement>({
  title: { type: String, required: true, maxlength: 140 },
  body: { type: String, default: '', maxlength: 1000 },
  tone: { type: String, enum: ['info', 'success', 'warning'], default: 'info' },
  audience: { type: String, enum: ['all', 'free', 'premium', 'trial_expiring'], default: 'all' },
  active: { type: Boolean, default: true },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null },
  createdBy: { type: String, default: '' },
  emailedCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

export const Announcement = mongoose.model<IAnnouncement>('Announcement', AnnouncementSchema);
