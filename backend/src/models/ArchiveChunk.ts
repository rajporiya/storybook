import mongoose, { Schema, Document, Types } from 'mongoose';

export type ArchiveSourceType = 'memory' | 'voice' | 'question' | 'lovedOne' | 'capsule' | 'timeline' | 'album';

export interface IArchiveChunk extends Document {
  family: Types.ObjectId;
  sourceType: ArchiveSourceType;
  sourceId: Types.ObjectId;
  title: string;
  text: string;
  embedding: number[];
  embeddingModel: string;
  updatedAt: Date;
  createdAt: Date;
}

const ArchiveChunkSchema = new Schema<IArchiveChunk>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    sourceType: {
      type: String,
      enum: ['memory', 'voice', 'question', 'lovedOne', 'capsule', 'timeline', 'album'],
      required: true,
    },
    sourceId: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, default: '', maxlength: 240 },
    text: { type: String, default: '', maxlength: 8000 },
    embedding: { type: [Number], default: [] },
    embeddingModel: { type: String, default: '' },
  },
  { timestamps: true },
);

ArchiveChunkSchema.index({ family: 1, sourceType: 1, sourceId: 1 }, { unique: true });
ArchiveChunkSchema.index({ family: 1, updatedAt: -1 });

export const ArchiveChunk = mongoose.model<IArchiveChunk>('ArchiveChunk', ArchiveChunkSchema);
