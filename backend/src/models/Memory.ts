import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IMemoryComment {
  _id?: Types.ObjectId;
  user: Types.ObjectId;
  name: string;
  body: string;
  createdAt: Date;
}

export interface IMemoryPerspective {
  _id?: Types.ObjectId;
  user: Types.ObjectId;
  name: string;
  body: string;
  createdAt: Date;
}

export interface IMemory extends Document {
  family: Types.ObjectId;
  owner: Types.ObjectId;
  authorName: string;
  title: string;
  body: string;
  photos: string[];
  hearts: Types.ObjectId[];
  comments: IMemoryComment[];
  perspectives: IMemoryPerspective[];
  source: 'memory' | 'question';
  question?: string;
  visibility: 'family' | 'private';
  voiceNoteId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<IMemoryComment>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const PerspectiveSchema = new Schema<IMemoryPerspective>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const MemorySchema = new Schema<IMemory>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorName: { type: String, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    photos: { type: [String], default: [] },
    hearts: { type: [Schema.Types.ObjectId], default: [] },
    comments: { type: [CommentSchema], default: [] },
    perspectives: { type: [PerspectiveSchema], default: [] },
    source: { type: String, enum: ['memory', 'question'], default: 'memory' },
    question: { type: String, default: '' },
    visibility: { type: String, enum: ['family', 'private'], default: 'family' },
    voiceNoteId: { type: Schema.Types.ObjectId, ref: 'VoiceNote', default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

MemorySchema.index({ family: 1, createdAt: -1 });

export const Memory = mongoose.model<IMemory>('Memory', MemorySchema);
