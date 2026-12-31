import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IDataRequest extends Document {
  type: 'export' | 'erasure';
  family: Types.ObjectId | null;
  familyName: string;
  requesterEmail: string;
  requesterName: string;
  message: string;
  status: 'open' | 'processing' | 'completed' | 'rejected';
  handledBy: string;
  resolution: string;
  resultFile: string;
  resultToken: string;
  createdAt: Date;
  completedAt: Date | null;
}

const DataRequestSchema = new Schema<IDataRequest>({
  type: { type: String, enum: ['export', 'erasure'], required: true },
  family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
  familyName: { type: String, default: '', maxlength: 120 },
  requesterEmail: { type: String, default: '', lowercase: true, maxlength: 160 },
  requesterName: { type: String, default: '', maxlength: 120 },
  message: { type: String, default: '', maxlength: 1000 },
  status: { type: String, enum: ['open', 'processing', 'completed', 'rejected'], default: 'open', index: true },
  handledBy: { type: String, default: '' },
  resolution: { type: String, default: '', maxlength: 500 },
  resultFile: { type: String, default: '' },
  resultToken: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
});

DataRequestSchema.index({ createdAt: -1 });

export const DataRequest = mongoose.model<IDataRequest>('DataRequest', DataRequestSchema);
