import mongoose, { Schema, Document } from 'mongoose';

export interface ITranslation extends Document {
  key: string;
  name: string;
  group: string;
  values: Map<string, string>;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const TranslationSchema = new Schema<ITranslation>(
  {
    key: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, default: '', maxlength: 200 },
    group: { type: String, default: 'general', maxlength: 80 },
    values: { type: Map, of: String, default: () => new Map() },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true },
);

export const Translation = mongoose.model<ITranslation>('Translation', TranslationSchema);
