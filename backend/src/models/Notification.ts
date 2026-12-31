import mongoose, { Schema, Document, Types } from 'mongoose';

export type NotificationType =
  | 'memory'
  | 'comment'
  | 'heart'
  | 'question'
  | 'capsule_open'
  | 'birthday'
  | 'member'
  | 'book'
  | 'chat'
  | 'guest'
  | 'wall'
  | 'story'
  | 'reminder'
  | 'system'
  | 'subscription'
  | 'milestone';

export interface INotification extends Document {
  family: Types.ObjectId;
  recipient: Types.ObjectId;
  actor?: Types.ObjectId | null;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  read: boolean;
  readAt?: Date | null;
  dedupeKey?: string;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  actorName: { type: String, default: '' },
  type: {
    type: String,
    enum: [
      'memory',
      'comment',
      'heart',
      'question',
      'capsule_open',
      'birthday',
      'member',
      'book',
      'chat',
      'guest',
      'wall',
      'story',
      'reminder',
      'system',
      'subscription',
      'milestone',
    ],
    required: true,
  },
  title: { type: String, required: true, maxlength: 200 },
  body: { type: String, default: '', maxlength: 600 },
  link: { type: String, default: '/dashboard/our-family', maxlength: 300 },
  read: { type: Boolean, default: false, index: true },
  readAt: { type: Date, default: null },
  dedupeKey: { type: String },
  createdAt: { type: Date, default: Date.now, index: true },
});

NotificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ recipient: 1, createdAt: -1 });
NotificationSchema.index(
  { dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } },
);

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
