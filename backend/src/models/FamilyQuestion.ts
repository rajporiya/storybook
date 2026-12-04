import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFamilyQuestion extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  prompt: string;
  chapter: string;
  askedTo: string;
  answer: string;
  answeredBy: Types.ObjectId | null;
  answeredByName: string;
  answeredAt: Date | null;
  createdAt: Date;
}

const FamilyQuestionSchema = new Schema<IFamilyQuestion>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  prompt: { type: String, required: true, trim: true, maxlength: 400 },
  chapter: { type: String, default: 'Growing Up' },
  askedTo: { type: String, default: '', maxlength: 120 },
  answer: { type: String, default: '', maxlength: 5000 },
  answeredBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  answeredByName: { type: String, default: '' },
  answeredAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
});

export const FamilyQuestion = mongoose.model<IFamilyQuestion>('FamilyQuestion', FamilyQuestionSchema);
