import mongoose, { Schema, Document, Types } from 'mongoose';

export type VoiceVersionKey = 'transcript' | 'polished' | 'narrative';
export type VoiceLinkType = 'memory' | 'question' | 'lovedOne' | 'album' | 'capsule' | 'timeline' | 'none';

export interface IVoiceVersion {
  _id?: Types.ObjectId;
  key: VoiceVersionKey;
  text: string;
  ai: boolean;
  createdAt: Date;
}

export interface IVoiceNote extends Document {
  family: Types.ObjectId;
  owner: Types.ObjectId;
  ownerName: string;
  title: string;
  audio: string;
  mimeType: string;
  durationSec: number;
  transcript: string;
  versions: IVoiceVersion[];
  linkedType: VoiceLinkType;
  linkedId: Types.ObjectId | null;
  visibility: 'family' | 'private';
  createdAt: Date;
  updatedAt: Date;
}

const VoiceVersionSchema = new Schema<IVoiceVersion>(
  {
    key: { type: String, enum: ['transcript', 'polished', 'narrative'], required: true },
    text: { type: String, default: '', maxlength: 12000 },
    ai: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const VoiceNoteSchema = new Schema<IVoiceNote>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: { type: String, default: '' },
    title: { type: String, trim: true, maxlength: 160, default: 'Voice note' },
    audio: { type: String, required: true },
    mimeType: { type: String, default: 'audio/webm' },
    durationSec: { type: Number, default: 0 },
    transcript: { type: String, default: '', maxlength: 12000 },
    versions: { type: [VoiceVersionSchema], default: [] },
    linkedType: {
      type: String,
      enum: ['memory', 'question', 'lovedOne', 'album', 'capsule', 'timeline', 'none'],
      default: 'none',
    },
    linkedId: { type: Schema.Types.ObjectId, ref: 'Memory', default: null },
    visibility: { type: String, enum: ['family', 'private'], default: 'family' },
  },
  { timestamps: true },
);

VoiceNoteSchema.index({ family: 1, createdAt: -1 });
VoiceNoteSchema.index({ family: 1, linkedType: 1, linkedId: 1 });
VoiceNoteSchema.index({ family: 1, transcript: 'text', title: 'text' });

export const VoiceNote = mongoose.model<IVoiceNote>('VoiceNote', VoiceNoteSchema);
