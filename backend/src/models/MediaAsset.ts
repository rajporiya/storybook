import mongoose, { Schema, Document, Types } from 'mongoose';

export type MediaKind = 'image' | 'audio' | 'video' | 'file';

export interface IMediaAsset extends Document {
  family: Types.ObjectId | null;
  owner: Types.ObjectId | null;
  kind: MediaKind;
  filename: string;
  mimeType: string;
  bytes: number;
  sha256: string;
  storageKey: string;
  thumbKey?: string;
  width?: number;
  height?: number;
  durationSec?: number;
  takenAt?: Date | null;
  createdAt: Date;
}

const MediaAssetSchema = new Schema<IMediaAsset>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
  owner: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  kind: { type: String, enum: ['image', 'audio', 'video', 'file'], required: true },
  filename: { type: String, default: '', maxlength: 240 },
  mimeType: { type: String, required: true },
  bytes: { type: Number, required: true },
  sha256: { type: String, required: true },
  storageKey: { type: String, required: true },
  thumbKey: { type: String, default: '' },
  width: { type: Number, default: 0 },
  height: { type: Number, default: 0 },
  durationSec: { type: Number, default: 0 },
  takenAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now, index: true },
});

MediaAssetSchema.index({ family: 1, sha256: 1 });
MediaAssetSchema.index({ family: 1, createdAt: -1 });

export const MediaAsset = mongoose.model<IMediaAsset>('MediaAsset', MediaAssetSchema);
