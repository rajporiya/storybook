import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IChatMessage extends Document {
  family: Types.ObjectId;
  sender: Types.ObjectId;
  senderName: string;
  /** null means the whole-family group chat. */
  recipient: Types.ObjectId | null;
  body: string;
  media?: string | null;
  readBy: Types.ObjectId[];
  createdAt: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  sender: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  senderName: { type: String, default: '' },
  recipient: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  body: { type: String, default: '', trim: true, maxlength: 4000 },
  media: { type: String, default: null },
  readBy: { type: [Schema.Types.ObjectId], default: [] },
  createdAt: { type: Date, default: Date.now },
});

ChatMessageSchema.index({ family: 1, createdAt: -1 });
ChatMessageSchema.index({ family: 1, sender: 1, recipient: 1, createdAt: -1 });

export const ChatMessage = mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
