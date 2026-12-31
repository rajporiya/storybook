import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISupportNote {
  _id?: Types.ObjectId;
  by: string;
  note: string;
  createdAt: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  onboardingCompleted: boolean;
  familyId?: Types.ObjectId | null;
  digestOptIn: boolean;
  lastDigestAt?: Date | null;
  trialEndsAt?: Date | null;
  /** Admin-only override in MB; null/undefined follows the family's plan limit. */
  storageLimitMb?: number | null;
  /** Support tools: suspended accounts cannot sign in and lose active sessions. */
  suspended: boolean;
  suspendedAt?: Date | null;
  /** Bumped to revoke every issued user session (force logout). */
  sessionVersion: number;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  twoFactorSecret: string;
  recoveryCodes: string[];
  googleId: string;
  avatar: string;
  locale: string;
  phone: string;
  supportNotes: ISupportNote[];
  lastActiveAt?: Date | null;
  createdAt: Date;
}

const SupportNoteSchema = new Schema<ISupportNote>(
  {
    by: { type: String, default: 'Support' },
    note: { type: String, required: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const UserSchema = new Schema<IUser>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  onboardingCompleted: { type: Boolean, default: false },
  familyId: { type: Schema.Types.ObjectId, ref: 'Family', default: null },
  digestOptIn: { type: Boolean, default: false },
  lastDigestAt: { type: Date, default: null },
  // Free trial lasts 7 days from account creation; existing accounts fall back to createdAt.
  trialEndsAt: { type: Date, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
  storageLimitMb: { type: Number, default: null, min: 0 },
  suspended: { type: Boolean, default: false },
  suspendedAt: { type: Date, default: null },
  sessionVersion: { type: Number, default: 0 },
  emailVerified: { type: Boolean, default: false },
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorSecret: { type: String, default: '' },
  recoveryCodes: { type: [String], default: [] },
  googleId: { type: String, default: '' },
  avatar: { type: String, default: '' },
  locale: { type: String, default: 'en' },
  phone: { type: String, default: '' },
  supportNotes: { type: [SupportNoteSchema], default: [] },
  lastActiveAt: { type: Date, default: null, index: true },
  createdAt: { type: Date, default: Date.now },
});

export const User = mongoose.model<IUser>('User', UserSchema);
