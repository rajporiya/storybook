import mongoose, { Schema, Document, Types } from 'mongoose';

/** One row per signed-in device; the JWT carries `sid` so a single device can be revoked. */
export interface IUserSession extends Document {
  user: Types.ObjectId;
  sid: string;
  userAgent: string;
  ip: string;
  lastSeenAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

const UserSessionSchema = new Schema<IUserSession>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sid: { type: String, required: true, unique: true, index: true },
  userAgent: { type: String, default: '', maxlength: 300 },
  ip: { type: String, default: '', maxlength: 80 },
  lastSeenAt: { type: Date, default: Date.now },
  revokedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now, index: true },
});

UserSessionSchema.index({ user: 1, revokedAt: 1, lastSeenAt: -1 });

export const UserSession = mongoose.model<IUserSession>('UserSession', UserSessionSchema);
