import mongoose, { Schema, Document, Types } from 'mongoose';

export type ContributionKind = 'voice' | 'photo' | 'text';
export type ContributionStatus = 'pending' | 'approved' | 'rejected';

export interface IGuestContribution extends Document {
  family: Types.ObjectId;
  invite: Types.ObjectId | null;
  wall: Types.ObjectId | null;
  kind: ContributionKind;
  contributorName: string;
  relationship: string;
  body: string;
  photos: string[];
  audio: string;
  audioMime: string;
  durationSec: number;
  transcript: string;
  status: ContributionStatus;
  memoryId: Types.ObjectId | null;
  reviewedBy: Types.ObjectId | null;
  reviewedAt: Date | null;
  createdAt: Date;
}

const GuestContributionSchema = new Schema<IGuestContribution>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    invite: { type: Schema.Types.ObjectId, ref: 'GuestInvite', default: null },
    wall: { type: Schema.Types.ObjectId, ref: 'EventWall', default: null, index: true },
    kind: { type: String, enum: ['voice', 'photo', 'text'], default: 'text' },
    contributorName: { type: String, default: 'A loved one', maxlength: 80 },
    relationship: { type: String, default: '', maxlength: 80 },
    body: { type: String, default: '', maxlength: 5000 },
    photos: { type: [String], default: [] },
    audio: { type: String, default: '' },
    audioMime: { type: String, default: '' },
    durationSec: { type: Number, default: 0 },
    transcript: { type: String, default: '', maxlength: 12000 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    memoryId: { type: Schema.Types.ObjectId, ref: 'Memory', default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: false },
);

GuestContributionSchema.index({ family: 1, status: 1, createdAt: -1 });
GuestContributionSchema.index({ wall: 1, status: 1, createdAt: -1 });

export const GuestContribution = mongoose.model<IGuestContribution>(
  'GuestContribution',
  GuestContributionSchema,
);
