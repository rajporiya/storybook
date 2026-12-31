import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IEventWall extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  occasion: string;
  description: string;
  date: string;
  token: string;
  active: boolean;
  moderation: boolean;
  expiresAt: Date | null;
  cover: string;
  createdAt: Date;
}

const EventWallSchema = new Schema<IEventWall>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  occasion: { type: String, default: 'celebration', maxlength: 60 },
  description: { type: String, default: '', maxlength: 600 },
  date: { type: String, default: '' },
  token: { type: String, required: true, unique: true, index: true },
  active: { type: Boolean, default: true },
  moderation: { type: Boolean, default: true },
  expiresAt: { type: Date, default: null },
  cover: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

export const EventWall = mongoose.model<IEventWall>('EventWall', EventWallSchema);
