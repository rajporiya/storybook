import mongoose, { Schema, Document, Types } from 'mongoose';

export type SegmentRules = {
  plan?: 'any' | 'free' | 'premium';
  inactiveDays?: number;
  storagePctAtLeast?: number;
  trialEndingDays?: number;
  signedUpWithinDays?: number;
  hasVoiceNotes?: boolean;
  minMembers?: number;
};

export interface ISegment extends Document {
  name: string;
  description: string;
  rules: SegmentRules;
  createdBy: string;
  lastCount: number;
  lastEvaluatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const SegmentSchema = new Schema<ISegment>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: '', maxlength: 300 },
    rules: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: String, default: '' },
    lastCount: { type: Number, default: 0 },
    lastEvaluatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const Segment = mongoose.model<ISegment>('Segment', SegmentSchema);
