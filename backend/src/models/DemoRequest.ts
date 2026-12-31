import mongoose, { Schema, Document } from 'mongoose';

export interface IDemoRequest extends Document {
  name: string;
  email: string;
  familyName: string;
  phone: string;
  message: string;
  status: 'new' | 'contacted' | 'closed';
  handledBy: string;
  createdAt: Date;
}

const DemoRequestSchema = new Schema<IDemoRequest>({
  name: { type: String, default: '', maxlength: 120 },
  email: { type: String, default: '', lowercase: true, maxlength: 160 },
  familyName: { type: String, default: '', maxlength: 120 },
  phone: { type: String, default: '', maxlength: 40 },
  message: { type: String, default: '', maxlength: 1000 },
  status: { type: String, enum: ['new', 'contacted', 'closed'], default: 'new', index: true },
  handledBy: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now, index: true },
});

export const DemoRequest = mongoose.model<IDemoRequest>('DemoRequest', DemoRequestSchema);
