import mongoose, { Schema, Document } from 'mongoose';

export type AdminRole = 'super' | 'support' | 'moderator' | 'finance';

export interface IAdminUser extends Document {
  email: string;
  name: string;
  passwordHash: string;
  role: AdminRole;
  active: boolean;
  lastLoginAt?: Date | null;
  twoFactorSecret: string;
  twoFactorEnabled: boolean;
  /** Optional per-module permissions ("<module>" -> "view" | "edit"); empty = role defaults. */
  permissions: Map<string, string>;
  recoveryCodes: string[];
  createdAt: Date;
}

const AdminUserSchema = new Schema<IAdminUser>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  name: { type: String, required: true, maxlength: 80 },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['super', 'support', 'moderator', 'finance'], default: 'support' },
  active: { type: Boolean, default: true },
  lastLoginAt: { type: Date, default: null },
  twoFactorSecret: { type: String, default: '' },
  twoFactorEnabled: { type: Boolean, default: false },
  permissions: { type: Map, of: String, default: () => new Map() },
  recoveryCodes: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
});

export const AdminUser = mongoose.model<IAdminUser>('AdminUser', AdminUserSchema);
