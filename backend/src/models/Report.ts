import mongoose, { Schema, Document, Types } from 'mongoose';

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface IReport extends Document {
  family: Types.ObjectId | null;
  reporter: Types.ObjectId | null;
  reporterName: string;
  targetType: 'story' | 'book' | 'wall' | 'contribution' | 'memory';
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolvedBy: string;
  resolution: string;
  createdAt: Date;
  resolvedAt: Date | null;
}

const ReportSchema = new Schema<IReport>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
  reporter: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  reporterName: { type: String, default: '', maxlength: 80 },
  targetType: { type: String, enum: ['story', 'book', 'wall', 'contribution', 'memory'], required: true },
  targetId: { type: String, required: true, index: true },
  reason: { type: String, default: 'other', maxlength: 120 },
  details: { type: String, default: '', maxlength: 1000 },
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open', index: true },
  resolvedBy: { type: String, default: '' },
  resolution: { type: String, default: '', maxlength: 400 },
  createdAt: { type: Date, default: Date.now, index: true },
  resolvedAt: { type: Date, default: null },
});

export const Report = mongoose.model<IReport>('Report', ReportSchema);
