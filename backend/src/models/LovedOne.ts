import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ILovedOne extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  name: string;
  relationship: string;
  birthDate: string;
  deathDate: string;
  photo: string;
  earlyYears: string;
  importantMoments: string;
  specialMemories: string;
  whoTheyAre: string;
  createdAt: Date;
}

const LovedOneSchema = new Schema<ILovedOne>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  relationship: { type: String, default: '', trim: true, maxlength: 80 },
  birthDate: { type: String, default: '' },
  deathDate: { type: String, default: '' },
  photo: { type: String, default: '' },
  earlyYears: { type: String, default: '', maxlength: 8000 },
  importantMoments: { type: String, default: '', maxlength: 8000 },
  specialMemories: { type: String, default: '', maxlength: 8000 },
  whoTheyAre: { type: String, default: '', maxlength: 8000 },
  createdAt: { type: Date, default: Date.now },
});

export const LovedOne = mongoose.model<ILovedOne>('LovedOne', LovedOneSchema);
