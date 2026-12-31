import mongoose, { Schema, Document } from 'mongoose';

export type FlagHistoryEntry = { at: Date; by: string; change: string };

export interface IFeatureFlag extends Document {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  /** 0–100: deterministic share of families that see the flag even when not global. */
  rolloutPercent: number;
  plans: string[];
  familyIds: string[];
  scheduledAt: Date | null;
  history: FlagHistoryEntry[];
  updatedBy: string;
  updatedAt: Date;
  createdAt: Date;
}

const FlagHistorySchema = new Schema<FlagHistoryEntry>(
  {
    at: { type: Date, default: Date.now },
    by: { type: String, default: '' },
    change: { type: String, default: '', maxlength: 300 },
  },
  { _id: false },
);

const FeatureFlagSchema = new Schema<IFeatureFlag>(
  {
    key: { type: String, required: true, unique: true, trim: true, index: true },
    label: { type: String, required: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 400 },
    enabled: { type: Boolean, default: false },
    rolloutPercent: { type: Number, default: 0, min: 0, max: 100 },
    plans: { type: [String], default: [] },
    familyIds: { type: [String], default: [] },
    scheduledAt: { type: Date, default: null },
    history: { type: [FlagHistorySchema], default: [] },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true },
);

export const FeatureFlag = mongoose.model<IFeatureFlag>('FeatureFlag', FeatureFlagSchema);
