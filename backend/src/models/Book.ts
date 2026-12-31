import mongoose, { Schema, Document, Types } from 'mongoose';

export type BookStatus = 'compiling' | 'ready' | 'failed';
export type BookGroupBy = 'year' | 'author';

export interface IBookOptions {
  groupBy: BookGroupBy;
  includeQuestions: boolean;
  includeLovedOnes: boolean;
  includeVoice: boolean;
  useAi: boolean;
}

export interface IBookStats {
  memories: number;
  chapters: number;
  questions: number;
  lovedOnes: number;
  photos: number;
}

/**
 * A book keeps its metadata in MongoDB. The full snapshot (including photo
 * data URLs) is written beside the PDF on disk, because it can be far larger
 * than MongoDB's 16 MB document limit.
 */
export interface IBook extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  subtitle: string;
  status: BookStatus;
  error: string;
  options: IBookOptions;
  stats: IBookStats | null;
  shared: boolean;
  shareToken: string;
  pages: number;
  fileSize: number;
  createdAt: Date;
  updatedAt: Date;
}

const BookOptionsSchema = new Schema<IBookOptions>(
  {
    groupBy: { type: String, enum: ['year', 'author'], default: 'year' },
    includeQuestions: { type: Boolean, default: true },
    includeLovedOnes: { type: Boolean, default: true },
    includeVoice: { type: Boolean, default: true },
    useAi: { type: Boolean, default: true },
  },
  { _id: false },
);

const BookSchema = new Schema<IBook>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  subtitle: { type: String, default: '', trim: true, maxlength: 160 },
  status: { type: String, enum: ['compiling', 'ready', 'failed'], default: 'compiling', index: true },
  error: { type: String, default: '', maxlength: 600 },
  options: { type: BookOptionsSchema, default: () => ({}) },
  stats: { type: Schema.Types.Mixed, default: null },
  shared: { type: Boolean, default: true },
  shareToken: { type: String, required: true, unique: true },
  pages: { type: Number, default: 0 },
  fileSize: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

BookSchema.index({ family: 1, createdAt: -1 });

export const Book = mongoose.model<IBook>('Book', BookSchema);
